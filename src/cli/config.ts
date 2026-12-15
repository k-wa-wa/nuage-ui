import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { NuageI18nConfig } from "../intl/configTypes.js";
import { DEFAULT_HARDCODED_TEXT_RULES, type HardcodedTextRules } from "../intl/hardcodedText.js";
import { DEFAULT_KEY_NAMING_RULES, type KeyNamingRules } from "../intl/naming.js";

export const DEFAULT_CONFIG_FILENAMES = ["nuage-i18n.config.mjs", "nuage-i18n.config.js"] as const;
export const DEFAULT_TYPE_NAME = "MessageArgs";
export const DEFAULT_HEADER_COMMENT =
  "// このファイルは nuage-i18n-types で自動生成される。手編集しないこと。";
export const DEFAULT_FORBIDDEN_IDENTIFIERS = [
  "formatMessage",
  "defineMessages",
  "defineMessage",
  "FormattedMessage",
] as const;

const KNOWN_CONFIG_KEYS = new Set<string>([
  "localesDir",
  "supportedLocales",
  "sourceLocale",
  "generatedTypesFile",
  "srcDir",
  "i18nDir",
  "keyNamingRules",
  "typeName",
  "headerComment",
  "checkForbiddenApis",
  "forbiddenIdentifiers",
  "excludeDirs",
  "hardcodedText",
]);

const KNOWN_HARDCODED_TEXT_KEYS = new Set<string>([
  "enabled",
  "allow",
  "jsxAttributes",
  "objectProperties",
  "callNames",
]);

const KNOWN_KEY_NAMING_RULE_KEYS = new Set<string>([
  "segmentPattern",
  "minDepth",
  "maxDepth",
  "exemptScopes",
  "itemRoles",
  "itemRoleDescriptions",
]);

export interface NormalizedKeyNamingRules {
  segmentPattern: RegExp;
  minDepth: number;
  maxDepth: number;
  exemptScopes: ReadonlySet<string>;
  itemRoles: readonly string[];
  itemRoleDescriptions: Readonly<Record<string, string>>;
}

export interface NormalizedHardcodedTextRules {
  enabled: boolean;
  allow: ReadonlySet<string>;
  jsxAttributes: ReadonlySet<string>;
  objectProperties: ReadonlySet<string>;
  callNames: ReadonlySet<string>;
}

export interface ResolvedI18nConfig {
  baseDir: string;
  localesDir: string;
  supportedLocales: readonly string[];
  sourceLocale: string;
  sourceCatalogFile: string;
  generatedTypesFile: string;
  srcDirs: readonly string[];
  i18nDirs: readonly string[];
  keyNamingRules: NormalizedKeyNamingRules | null;
  typeName: string;
  headerComment: string;
  checkForbiddenApis: boolean;
  forbiddenIdentifiers: ReadonlySet<string>;
  excludeDirs: readonly string[];
  hardcodedText: NormalizedHardcodedTextRules | null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireNonEmptyString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Invalid i18n config: "${key}" must be a non-empty string`);
  }
  return value;
}

function resolvePathList(
  obj: Record<string, unknown>,
  key: string,
  baseDir: string,
  required: boolean,
): string[] {
  const raw = obj[key];
  if (raw === undefined) {
    if (required) {
      throw new Error(`Invalid i18n config: "${key}" is required`);
    }
    return [];
  }
  const items = typeof raw === "string" ? [raw] : Array.isArray(raw) ? raw : null;
  if (!items || items.length === 0) {
    throw new Error(`Invalid i18n config: "${key}" must be a non-empty string or string[]`);
  }
  const resolved: string[] = [];
  for (const item of items) {
    if (typeof item !== "string" || item.trim() === "") {
      throw new Error(`Invalid i18n config: "${key}" entries must be non-empty strings`);
    }
    resolved.push(path.resolve(baseDir, item));
  }
  return resolved;
}

function parseUniqueStringArray(value: unknown, key: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Invalid i18n config: "${key}" must be a non-empty string[]`);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.trim() === "") {
      throw new Error(`Invalid i18n config: "${key}" entries must be non-empty strings`);
    }
    if (seen.has(item)) {
      throw new Error(`Invalid i18n config: "${key}" contains duplicate entry "${item}"`);
    }
    seen.add(item);
    out.push(item);
  }
  return out;
}

function parseStringSet(value: unknown, key: string): Set<string> {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid i18n config: "${key}" must be an array of strings`);
  }
  const out = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || item.trim() === "") {
      throw new Error(`Invalid i18n config: "${key}" entries must be non-empty strings`);
    }
    out.add(item);
  }
  return out;
}

function normalizeHardcodedTextRules(raw: unknown): NormalizedHardcodedTextRules | null {
  if (raw === undefined) {
    return {
      enabled: true,
      allow: new Set(),
      jsxAttributes: new Set(DEFAULT_HARDCODED_TEXT_RULES.jsxAttributes),
      objectProperties: new Set(DEFAULT_HARDCODED_TEXT_RULES.objectProperties),
      callNames: new Set(DEFAULT_HARDCODED_TEXT_RULES.callNames),
    };
  }
  if (raw === null) {
    return null;
  }
  if (!isPlainObject(raw)) {
    throw new Error('Invalid i18n config: "hardcodedText" must be an object, null, or undefined');
  }
  const unknownKeys = Object.keys(raw).filter((k) => !KNOWN_HARDCODED_TEXT_KEYS.has(k));
  if (unknownKeys.length > 0) {
    throw new Error(
      `Invalid i18n config: unknown hardcodedText key(s): ${unknownKeys.join(", ")}`,
    );
  }
  const rules = raw as HardcodedTextRules;
  let enabled = true;
  if (rules.enabled !== undefined) {
    if (typeof rules.enabled !== "boolean") {
      throw new Error('Invalid i18n config: "hardcodedText.enabled" must be a boolean');
    }
    enabled = rules.enabled;
  }

  return {
    enabled,
    allow: rules.allow !== undefined ? parseStringSet(rules.allow, "hardcodedText.allow") : new Set(),
    jsxAttributes:
      rules.jsxAttributes !== undefined
        ? parseStringSet(rules.jsxAttributes, "hardcodedText.jsxAttributes")
        : new Set(DEFAULT_HARDCODED_TEXT_RULES.jsxAttributes),
    objectProperties:
      rules.objectProperties !== undefined
        ? parseStringSet(rules.objectProperties, "hardcodedText.objectProperties")
        : new Set(DEFAULT_HARDCODED_TEXT_RULES.objectProperties),
    callNames:
      rules.callNames !== undefined
        ? parseStringSet(rules.callNames, "hardcodedText.callNames")
        : new Set(DEFAULT_HARDCODED_TEXT_RULES.callNames),
  };
}

function normalizeKeyNamingRules(raw: unknown): NormalizedKeyNamingRules | null {
  if (raw === undefined) {
    const exemptScopes =
      DEFAULT_KEY_NAMING_RULES.exemptScopes instanceof Set
        ? DEFAULT_KEY_NAMING_RULES.exemptScopes
        : new Set(DEFAULT_KEY_NAMING_RULES.exemptScopes);
    return {
      segmentPattern: DEFAULT_KEY_NAMING_RULES.segmentPattern,
      minDepth: DEFAULT_KEY_NAMING_RULES.minDepth,
      maxDepth: DEFAULT_KEY_NAMING_RULES.maxDepth,
      exemptScopes,
      itemRoles: [...DEFAULT_KEY_NAMING_RULES.itemRoles],
      itemRoleDescriptions: { ...(DEFAULT_KEY_NAMING_RULES.itemRoleDescriptions ?? {}) },
    };
  }
  if (raw === null) {
    return null;
  }
  if (!isPlainObject(raw)) {
    throw new Error('Invalid i18n config: "keyNamingRules" must be an object, null, or undefined');
  }
  const unknownRuleKeys = Object.keys(raw).filter((k) => !KNOWN_KEY_NAMING_RULE_KEYS.has(k));
  if (unknownRuleKeys.length > 0) {
    throw new Error(
      `Invalid i18n config: unknown keyNamingRules key(s): ${unknownRuleKeys.join(", ")}`,
    );
  }
  const rules = raw as Partial<KeyNamingRules>;
  if (!(rules.segmentPattern instanceof RegExp)) {
    throw new Error('Invalid i18n config: "keyNamingRules.segmentPattern" must be a RegExp');
  }
  if (typeof rules.minDepth !== "number" || !Number.isInteger(rules.minDepth) || rules.minDepth < 1) {
    throw new Error('Invalid i18n config: "keyNamingRules.minDepth" must be a positive integer');
  }
  if (
    typeof rules.maxDepth !== "number" ||
    !Number.isInteger(rules.maxDepth) ||
    rules.maxDepth < rules.minDepth
  ) {
    throw new Error(
      'Invalid i18n config: "keyNamingRules.maxDepth" must be an integer >= minDepth',
    );
  }
  const rawScopes = rules.exemptScopes;
  let exemptScopes: Set<string>;
  if (rawScopes instanceof Set) {
    exemptScopes = new Set<string>();
    for (const scope of rawScopes) {
      if (typeof scope !== "string" || scope.trim() === "") {
        throw new Error(
          'Invalid i18n config: "keyNamingRules.exemptScopes" entries must be non-empty strings',
        );
      }
      exemptScopes.add(scope);
    }
  } else if (Array.isArray(rawScopes)) {
    exemptScopes = new Set<string>();
    for (const scope of rawScopes) {
      if (typeof scope !== "string" || scope.trim() === "") {
        throw new Error(
          'Invalid i18n config: "keyNamingRules.exemptScopes" entries must be non-empty strings',
        );
      }
      exemptScopes.add(scope);
    }
  } else {
    throw new Error(
      'Invalid i18n config: "keyNamingRules.exemptScopes" must be a Set<string> or string[]',
    );
  }
  const itemRoles = parseUniqueStringArray(rules.itemRoles, "keyNamingRules.itemRoles");
  let itemRoleDescriptions: Record<string, string> = {};
  if (rules.itemRoleDescriptions !== undefined) {
    if (!isPlainObject(rules.itemRoleDescriptions)) {
      throw new Error(
        'Invalid i18n config: "keyNamingRules.itemRoleDescriptions" must be a plain object',
      );
    }
    const itemRoleSet = new Set(itemRoles);
    const unknownDescRoles = Object.keys(rules.itemRoleDescriptions).filter(
      (role) => !itemRoleSet.has(role),
    );
    if (unknownDescRoles.length > 0) {
      throw new Error(
        `Invalid i18n config: "keyNamingRules.itemRoleDescriptions" has unknown role(s): ${unknownDescRoles.join(", ")}`,
      );
    }
    const normalizedDescriptions: Record<string, string> = {};
    for (const [role, desc] of Object.entries(rules.itemRoleDescriptions)) {
      if (typeof desc !== "string" || desc.trim() === "") {
        throw new Error(
          `Invalid i18n config: "keyNamingRules.itemRoleDescriptions.${role}" must be a non-empty string`,
        );
      }
      normalizedDescriptions[role] = desc;
    }
    itemRoleDescriptions = normalizedDescriptions;
  }
  return {
    segmentPattern: rules.segmentPattern,
    minDepth: rules.minDepth,
    maxDepth: rules.maxDepth,
    exemptScopes,
    itemRoles,
    itemRoleDescriptions,
  };
}

/**
 * 設定オブジェクトを厳密に検証し、基準ディレクトリからの絶対パスへ解決する。
 * 必須項目が欠落・不正な場合は既定値へフォールバックせず例外を送出する。
 */
export function resolveI18nConfig(
  rawConfig: NuageI18nConfig | unknown,
  baseDir: string,
): ResolvedI18nConfig {
  if (!isPlainObject(rawConfig)) {
    throw new Error("Invalid i18n config: config must be a plain object");
  }

  const unknownConfigKeys = Object.keys(rawConfig).filter((k) => !KNOWN_CONFIG_KEYS.has(k));
  if (unknownConfigKeys.length > 0) {
    throw new Error(
      `Invalid i18n config: unknown config key(s): ${unknownConfigKeys.join(", ")}`,
    );
  }

  const localesDir = path.resolve(baseDir, requireNonEmptyString(rawConfig, "localesDir"));
  const supportedLocales = parseUniqueStringArray(rawConfig.supportedLocales, "supportedLocales");
  const sourceLocale = requireNonEmptyString(rawConfig, "sourceLocale");
  if (!supportedLocales.includes(sourceLocale)) {
    throw new Error(
      `Invalid i18n config: "sourceLocale" ("${sourceLocale}") must be included in "supportedLocales"`,
    );
  }
  const generatedTypesFile = path.resolve(
    baseDir,
    requireNonEmptyString(rawConfig, "generatedTypesFile"),
  );
  const srcDirs = resolvePathList(rawConfig, "srcDir", baseDir, true);

  let checkForbiddenApis = true;
  if (rawConfig.checkForbiddenApis !== undefined) {
    if (typeof rawConfig.checkForbiddenApis !== "boolean") {
      throw new Error('Invalid i18n config: "checkForbiddenApis" must be a boolean');
    }
    checkForbiddenApis = rawConfig.checkForbiddenApis;
  }

  const i18nDirs = resolvePathList(rawConfig, "i18nDir", baseDir, checkForbiddenApis);
  const keyNamingRules = normalizeKeyNamingRules(rawConfig.keyNamingRules);
  const hardcodedText = normalizeHardcodedTextRules(rawConfig.hardcodedText);

  const typeName =
    rawConfig.typeName !== undefined
      ? requireNonEmptyString(rawConfig, "typeName")
      : DEFAULT_TYPE_NAME;
  const headerComment =
    rawConfig.headerComment !== undefined
      ? requireNonEmptyString(rawConfig, "headerComment")
      : DEFAULT_HEADER_COMMENT;

  const forbiddenIdentifiers = new Set(
    rawConfig.forbiddenIdentifiers !== undefined
      ? parseUniqueStringArray(rawConfig.forbiddenIdentifiers, "forbiddenIdentifiers")
      : DEFAULT_FORBIDDEN_IDENTIFIERS,
  );

  let excludeDirs: string[] = [];
  if (rawConfig.excludeDirs !== undefined) {
    if (!Array.isArray(rawConfig.excludeDirs)) {
      throw new Error('Invalid i18n config: "excludeDirs" must be an array of strings');
    }
    excludeDirs = rawConfig.excludeDirs.map((entry, idx) => {
      if (typeof entry !== "string" || entry.trim() === "") {
        throw new Error(`Invalid i18n config: "excludeDirs[${idx}]" must be a non-empty string`);
      }
      return path.resolve(baseDir, entry);
    });
  }

  return {
    baseDir,
    localesDir,
    supportedLocales,
    sourceLocale,
    sourceCatalogFile: path.join(localesDir, `${sourceLocale}.json`),
    generatedTypesFile,
    srcDirs,
    i18nDirs,
    keyNamingRules,
    typeName,
    headerComment,
    checkForbiddenApis,
    forbiddenIdentifiers,
    excludeDirs,
    hardcodedText,
  };
}

function assertExistingDirectory(dirPath: string, label: string): void {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`Invalid i18n config: "${label}" directory does not exist: ${dirPath}`);
  }
  if (!fs.statSync(dirPath).isDirectory()) {
    throw new Error(`Invalid i18n config: "${label}" path is not a directory: ${dirPath}`);
  }
}

/**
 * 設定で指定されたディレクトリ（`localesDir`, `srcDir`, `i18nDir`）が実在するディレクトリであることを検証する。
 */
export function validateConfigDirectories(config: ResolvedI18nConfig): void {
  assertExistingDirectory(config.localesDir, "localesDir");
  for (const dir of config.srcDirs) {
    assertExistingDirectory(dir, "srcDir");
  }
  for (const dir of config.i18nDirs) {
    assertExistingDirectory(dir, "i18nDir");
  }
}

/**
 * 指定パスまたは作業ディレクトリ直下の設定ファイル（`nuage-i18n.config.mjs` 等）を読み込む。
 */
export async function loadI18nConfig(options: {
  configPath?: string;
  cwd?: string;
} = {}): Promise<{ configPath: string; config: ResolvedI18nConfig }> {
  const cwd = options.cwd ?? process.cwd();
  let absConfigPath: string | undefined;

  if (options.configPath) {
    absConfigPath = path.resolve(cwd, options.configPath);
    if (!fs.existsSync(absConfigPath)) {
      throw new Error(`Config file not found: ${absConfigPath}`);
    }
  } else {
    for (const candidate of DEFAULT_CONFIG_FILENAMES) {
      const candidatePath = path.resolve(cwd, candidate);
      if (fs.existsSync(candidatePath)) {
        absConfigPath = candidatePath;
        break;
      }
    }
    if (!absConfigPath) {
      throw new Error(
        `Missing i18n config file in ${cwd}. Create nuage-i18n.config.mjs or pass --config <path>.`,
      );
    }
  }

  const loaded = (await import(/* @vite-ignore */ pathToFileURL(absConfigPath).href)) as {
    default?: unknown;
  };
  if (!loaded || typeof loaded !== "object" || loaded.default === undefined) {
    throw new Error(`Config file ${absConfigPath} must export default config object.`);
  }

  const config = resolveI18nConfig(loaded.default, path.dirname(absConfigPath));
  validateConfigDirectories(config);
  return { configPath: absConfigPath, config };
}
