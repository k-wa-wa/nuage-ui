import fs from "node:fs";
import path from "node:path";
import {
  isStructurallySame,
  parse,
  type MessageFormatElement,
} from "@formatjs/icu-messageformat-parser";
import ts from "typescript";
import {
  validateConfigDirectories,
  type NormalizedKeyNamingRules,
  type ResolvedI18nConfig,
} from "./config.js";
import { generateMessageArgsSource } from "./generate-types.js";

const IGNORED_DIRECTORY_NAMES = new Set(["node_modules", ".git", ".next", "dist"]);

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parseAndValidateIcuCatalog(
  label: string,
  rawCatalog: unknown,
): { catalog: Record<string, string>; asts: Map<string, MessageFormatElement[]> } {
  if (!rawCatalog || typeof rawCatalog !== "object" || Array.isArray(rawCatalog)) {
    throw new Error(`[${label}] Translation catalog must be a JSON object`);
  }
  const catalog: Record<string, string> = {};
  const asts = new Map<string, MessageFormatElement[]>();

  for (const [id, msg] of Object.entries(rawCatalog)) {
    if (typeof msg !== "string" || msg.trim() === "") {
      throw new Error(`[${label}] Empty or non-string message for key "${id}"`);
    }
    try {
      const ast = parse(msg, { shouldParseSkeletons: true, requiresOtherClause: true });
      catalog[id] = msg;
      asts.set(id, ast);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`[${label}] Invalid ICU syntax for key "${id}": ${detail}`);
    }
  }

  return { catalog, asts };
}

function hasValidRoleSuffix(segment: string, itemRoles: readonly string[]): boolean {
  return itemRoles.some((role) => {
    if (segment === role) return true;
    const capitalized = role[0].toUpperCase() + role.slice(1);
    return segment.length > capitalized.length && segment.endsWith(capitalized);
  });
}

function validateKeyNames(
  label: string,
  catalog: Record<string, string>,
  keyNamingRules: NormalizedKeyNamingRules | null,
): void {
  if (!keyNamingRules) return;
  const { segmentPattern, minDepth, maxDepth, exemptScopes, itemRoles } = keyNamingRules;
  const invalid: string[] = [];

  for (const id of Object.keys(catalog)) {
    const segments = id.split(".");
    const validDepth = segments.length >= minDepth && segments.length <= maxDepth;
    const validCamel = segments.every((seg) => segmentPattern.test(seg));
    const validRole =
      exemptScopes.has(segments[0]) ||
      hasValidRoleSuffix(segments[segments.length - 1], itemRoles);
    if (!validDepth || !validCamel || !validRole) {
      invalid.push(id);
    }
  }

  if (invalid.length > 0) {
    throw new Error(`[${label}] Invalid i18n key name(s): ${invalid.join(", ")}`);
  }
}

function validateKeyOrder(label: string, catalog: Record<string, string>): void {
  const keys = Object.keys(catalog);
  const sorted = [...keys].sort(compareStrings);
  for (let i = 0; i < keys.length; i++) {
    if (keys[i] !== sorted[i]) {
      throw new Error(
        `[${label}] Keys must be sorted in lexicographical order (found "${keys[i]}" before "${sorted[i]}")`,
      );
    }
  }
}

function validateLocaleConsistency(options: {
  sourceLocale: string;
  sourceAsts: Map<string, MessageFormatElement[]>;
  parsedCatalogs: Map<
    string,
    { locale: string; label: string; catalog: Record<string, string>; asts: Map<string, MessageFormatElement[]> }
  >;
}): void {
  const { sourceLocale, sourceAsts, parsedCatalogs } = options;
  const sourceKeys = [...sourceAsts.keys()];
  const sourceKeySet = new Set(sourceKeys);

  for (const entry of parsedCatalogs.values()) {
    if (entry.locale === sourceLocale) continue;

    const targetKeys = Object.keys(entry.catalog);
    const targetKeySet = new Set(targetKeys);

    const missingKeys = sourceKeys.filter((k) => !targetKeySet.has(k)).sort(compareStrings);
    if (missingKeys.length > 0) {
      throw new Error(
        `[${entry.label}] Missing translation keys for locale ${entry.locale}: ${missingKeys.join(", ")}`,
      );
    }

    const extraKeys = targetKeys.filter((k) => !sourceKeySet.has(k)).sort(compareStrings);
    if (extraKeys.length > 0) {
      throw new Error(
        `[${entry.label}] Extra translation keys for locale ${entry.locale}: ${extraKeys.join(", ")}`,
      );
    }

    const structuralErrors: string[] = [];
    for (const key of sourceKeys) {
      const sourceAst = sourceAsts.get(key)!;
      const targetAst = entry.asts.get(key)!;
      const result = isStructurallySame(sourceAst, targetAst);
      if (!result.success) {
        structuralErrors.push(`${key}: ${result.error?.message ?? "structurally different"}`);
      }
    }

    if (structuralErrors.length > 0) {
      throw new Error(
        `[${entry.label}] Translation keys for locale ${entry.locale} are structurally different from ${sourceLocale}: ${structuralErrors.join("; ")}`,
      );
    }
  }
}

function isSubPath(targetPath: string, parentPath: string): boolean {
  const rel = path.relative(parentPath, targetPath);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function collectSourceFilesFromDir(
  dir: string,
  excludedPaths: readonly string[],
  seen: Set<string>,
): void {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new Error(`Source directory does not exist (or is not a directory): ${dir}`);
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRECTORY_NAMES.has(entry.name)) continue;
      if (excludedPaths.some((ex) => isSubPath(fullPath, ex))) continue;
      collectSourceFilesFromDir(fullPath, excludedPaths, seen);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      if (excludedPaths.some((ex) => isSubPath(fullPath, ex))) continue;
      seen.add(path.resolve(fullPath));
    }
  }
}

function collectSourceFiles(
  srcDirs: readonly string[],
  excludedPaths: readonly string[],
): string[] {
  const seen = new Set<string>();
  for (const dir of srcDirs) {
    collectSourceFilesFromDir(dir, excludedPaths, seen);
  }
  return [...seen].sort(compareStrings);
}

function parseSourceFile(filePath: string): ts.SourceFile {
  const code = fs.readFileSync(filePath, "utf8");
  const scriptKind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(filePath, code, ts.ScriptTarget.Latest, true, scriptKind);
}

/**
 * ソースファイル内の文字列リテラル（テンプレートリテラル埋め込みなしを含む）を収集する。
 */
export function collectUsedStringLiterals(options: {
  srcDirs: readonly string[];
  excludedPaths?: readonly string[];
}): Set<string> {
  const literals = new Set<string>();
  const files = collectSourceFiles(options.srcDirs, options.excludedPaths ?? []);
  for (const file of files) {
    const sf = parseSourceFile(file);
    const visit = (node: ts.Node): void => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        literals.add(node.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return literals;
}

/**
 * `i18nDir` 外で禁止された `react-intl` メッセージ API 識別子の利用箇所を検出する。
 */
export function findForbiddenI18nUsages(options: {
  srcDirs: readonly string[];
  i18nDirs: readonly string[];
  baseDir?: string;
  excludedPaths?: readonly string[];
  forbiddenIdentifiers: ReadonlySet<string>;
}): string[] {
  const violations: string[] = [];
  const excluded = [...options.i18nDirs, ...(options.excludedPaths ?? [])];
  const files = collectSourceFiles(options.srcDirs, excluded);
  const displayRoot = options.baseDir ?? options.srcDirs[0] ?? process.cwd();

  for (const file of files) {
    const sf = parseSourceFile(file);
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node) && options.forbiddenIdentifiers.has(node.text)) {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        const relPath = path.relative(displayRoot, file).replace(/\\/g, "/");
        violations.push(`${relPath}:${line + 1}:${character + 1} (${node.text})`);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return violations;
}

function verifyGeneratedTypesFreshness(options: {
  sourceCatalog: Record<string, string>;
  generatedTypesFile: string;
  typeName: string;
  headerComment: string;
}): void {
  const expected = generateMessageArgsSource({
    catalog: options.sourceCatalog,
    typeName: options.typeName,
    headerComment: options.headerComment,
  });
  if (!fs.existsSync(options.generatedTypesFile)) {
    throw new Error(
      `Generated i18n types file is missing: ${options.generatedTypesFile}. Run "nuage-i18n-types".`,
    );
  }
  const actual = fs.readFileSync(options.generatedTypesFile, "utf8");
  if (actual !== expected) {
    throw new Error(
      `Generated i18n types are out of date (${path.basename(options.generatedTypesFile)}). Run "nuage-i18n-types".`,
    );
  }
}

/**
 * 翻訳カタログの整合性・命名規則・辞書順・未使用キー・生成物の鮮度・禁止 API 利用を一括検証する。
 */
export function verifyTranslations(
  config: ResolvedI18nConfig,
  overrides: {
    usedStringLiterals?: ReadonlySet<string>;
    skipGeneratedTypesCheck?: boolean;
  } = {},
): { count: number; catalogs: number } {
  validateConfigDirectories(config);

  const catalogFiles = fs
    .readdirSync(config.localesDir)
    .filter((name) => name.endsWith(".json"))
    .sort(compareStrings)
    .map((name) => path.join(config.localesDir, name));

  const catalogByLocale = new Map<string, string>();
  for (const file of catalogFiles) {
    const localeCode = path.basename(file, ".json");
    if (catalogByLocale.has(localeCode)) {
      throw new Error(`Duplicate translation catalog for locale "${localeCode}": ${file}`);
    }
    catalogByLocale.set(localeCode, file);
  }

  for (const code of config.supportedLocales) {
    if (!catalogByLocale.has(code)) {
      const expectedPath = path.join(config.localesDir, `${code}.json`);
      throw new Error(`Missing translation catalog for supported locale "${code}": ${expectedPath}`);
    }
  }

  if (!catalogByLocale.has(config.sourceLocale)) {
    const expectedPath = path.join(config.localesDir, `${config.sourceLocale}.json`);
    throw new Error(`Missing source locale catalog "${config.sourceLocale}": ${expectedPath}`);
  }

  const parsedCatalogs = new Map<
    string,
    {
      locale: string;
      label: string;
      catalog: Record<string, string>;
      asts: Map<string, MessageFormatElement[]>;
    }
  >();

  for (const file of catalogFiles) {
    const label = path.basename(file);
    const locale = path.basename(file, ".json");
    const rawCatalog = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const parsed = parseAndValidateIcuCatalog(label, rawCatalog);
    parsedCatalogs.set(file, { locale, label, ...parsed });
  }

  const sourceFile = catalogByLocale.get(config.sourceLocale)!;
  const sourceEntry = parsedCatalogs.get(sourceFile)!;

  const excludedFromLiterals = [
    config.localesDir,
    config.generatedTypesFile,
    ...config.excludeDirs,
  ];
  const usedLiterals =
    overrides.usedStringLiterals ??
    collectUsedStringLiterals({
      srcDirs: config.srcDirs,
      excludedPaths: excludedFromLiterals,
    });

  const unusedKeys = Object.keys(sourceEntry.catalog)
    .filter((id) => !usedLiterals.has(id))
    .sort(compareStrings);
  if (unusedKeys.length > 0) {
    throw new Error(
      `Unused keys in ${sourceEntry.label} (not found in code): ${unusedKeys.join(", ")}`,
    );
  }

  validateLocaleConsistency({
    sourceLocale: config.sourceLocale,
    sourceAsts: sourceEntry.asts,
    parsedCatalogs,
  });

  const orderedEntries = [
    sourceEntry,
    ...[...parsedCatalogs.values()].filter((entry) => entry.locale !== config.sourceLocale),
  ];
  for (const entry of orderedEntries) {
    validateKeyOrder(entry.label, entry.catalog);
    validateKeyNames(entry.label, entry.catalog, config.keyNamingRules);
  }

  if (!overrides.skipGeneratedTypesCheck) {
    verifyGeneratedTypesFreshness({
      sourceCatalog: sourceEntry.catalog,
      generatedTypesFile: config.generatedTypesFile,
      typeName: config.typeName,
      headerComment: config.headerComment,
    });
  }

  if (config.checkForbiddenApis) {
    const forbidden = findForbiddenI18nUsages({
      srcDirs: config.srcDirs,
      i18nDirs: config.i18nDirs,
      baseDir: config.baseDir,
      excludedPaths: config.excludeDirs,
      forbiddenIdentifiers: config.forbiddenIdentifiers,
    });
    if (forbidden.length > 0) {
      throw new Error(
        `Forbidden direct react-intl message API usage outside i18nDir (use t() instead): ${forbidden.join(", ")}`,
      );
    }
  }

  return {
    count: Object.keys(sourceEntry.catalog).length,
    catalogs: catalogFiles.length,
  };
}
