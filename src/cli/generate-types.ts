import fs from "node:fs";
import path from "node:path";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { DEFAULT_HEADER_COMMENT, DEFAULT_TYPE_NAME, type ResolvedI18nConfig } from "./config.js";

const IDENTIFIER_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

export type ExtractedArgType =
  | { kind: "string" }
  | { kind: "number" }
  | { kind: "date" }
  | { kind: "select"; literals: string[]; hasOther: boolean };

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function formatSingleQuoted(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
  return `'${escaped}'`;
}

function formatPropName(name: string): string {
  return IDENTIFIER_RE.test(name) ? name : formatSingleQuoted(name);
}

function mergeArgTypes(
  id: string,
  argName: string,
  existing: ExtractedArgType | undefined,
  incoming: ExtractedArgType,
): ExtractedArgType {
  if (!existing) return incoming;

  if (existing.kind === incoming.kind) {
    if (existing.kind !== "select" || incoming.kind !== "select") {
      return existing;
    }
    if (existing.hasOther && incoming.hasOther) {
      const literals = [...new Set([...existing.literals, ...incoming.literals])].sort(
        compareStrings,
      );
      return { kind: "select", literals, hasOther: true };
    }
    if (existing.hasOther) {
      return incoming;
    }
    if (incoming.hasOther) {
      return existing;
    }
    const incomingSet = new Set(incoming.literals);
    const intersection = existing.literals.filter((lit) => incomingSet.has(lit));
    if (intersection.length === 0) {
      throw new Error(`Incompatible select options for argument "${argName}" in message "${id}"`);
    }
    return { kind: "select", literals: intersection, hasOther: false };
  }

  // {x, date}/{x, time} (Date | number) と {x, number}/{x, plural} (number) は number に絞る
  if (
    (existing.kind === "date" && incoming.kind === "number") ||
    (existing.kind === "number" && incoming.kind === "date")
  ) {
    return { kind: "number" };
  }

  // {x} (無指定の string) は他の具体的な引数型と矛盾しないため、より強い型に絞る
  if (
    existing.kind === "string" &&
    (incoming.kind === "select" || incoming.kind === "number" || incoming.kind === "date")
  ) {
    return incoming;
  }
  if (
    (existing.kind === "select" || existing.kind === "number" || existing.kind === "date") &&
    incoming.kind === "string"
  ) {
    return existing;
  }

  throw new Error(
    `Incompatible ICU argument types for "${argName}" in message "${id}": ${existing.kind} vs ${incoming.kind}`,
  );
}

function addArgType(
  id: string,
  argsMap: Map<string, ExtractedArgType>,
  argName: string,
  argType: ExtractedArgType,
): void {
  const merged = mergeArgTypes(id, argName, argsMap.get(argName), argType);
  argsMap.set(argName, merged);
}

function collectAstArgs(
  id: string,
  elements: readonly MessageFormatElement[],
  argsMap: Map<string, ExtractedArgType>,
): void {
  for (const el of elements) {
    switch (el.type) {
      case TYPE.literal:
      case TYPE.pound:
        break;
      case TYPE.tag:
        throw new Error(`Rich text tag "<${el.value}>" is not supported in message "${id}"`);
      case TYPE.argument:
        addArgType(id, argsMap, el.value, { kind: "string" });
        break;
      case TYPE.number:
        addArgType(id, argsMap, el.value, { kind: "number" });
        break;
      case TYPE.date:
      case TYPE.time:
        addArgType(id, argsMap, el.value, { kind: "date" });
        break;
      case TYPE.plural:
        addArgType(id, argsMap, el.value, { kind: "number" });
        for (const option of Object.values(el.options)) {
          collectAstArgs(id, option.value, argsMap);
        }
        break;
      case TYPE.select: {
        const optionKeys = Object.keys(el.options);
        const hasOther = optionKeys.includes("other");
        const literals = optionKeys.filter((k) => k !== "other").sort(compareStrings);
        addArgType(id, argsMap, el.value, { kind: "select", literals, hasOther });
        for (const option of Object.values(el.options)) {
          collectAstArgs(id, option.value, argsMap);
        }
        break;
      }
      default: {
        const exhaustive: never = el;
        throw new Error(
          `Unsupported ICU AST element type "${String((exhaustive as { type: unknown }).type)}" in message "${id}"`,
        );
      }
    }
  }
}

function formatArgType(argType: ExtractedArgType): string {
  switch (argType.kind) {
    case "number":
      return "number";
    case "date":
      return "Date | number";
    case "string":
      return "string";
    case "select": {
      const parts = argType.literals.map(formatSingleQuoted);
      if (argType.hasOther) {
        parts.push("string");
      }
      return parts.length > 0 ? parts.join(" | ") : "string";
    }
  }
}

/**
 * 1 件の ICU メッセージから引数名と推定型のマップを抽出する。
 */
export function extractMessageArgs(id: string, message: string): Map<string, ExtractedArgType> {
  const ast = parse(message);
  const argsMap = new Map<string, ExtractedArgType>();
  collectAstArgs(id, ast, argsMap);
  return argsMap;
}

/**
 * 翻訳カタログオブジェクトから TypeScript の `MessageArgs` 型定義ソース文字列を生成する。
 */
export function generateMessageArgsSource(options: {
  catalog: Record<string, unknown>;
  typeName?: string;
  headerComment?: string;
}): string {
  const {
    catalog,
    typeName = DEFAULT_TYPE_NAME,
    headerComment = DEFAULT_HEADER_COMMENT,
  } = options;

  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
    throw new Error("Translation catalog must be a JSON object");
  }

  const keys = Object.keys(catalog).sort(compareStrings);
  const lines = [headerComment, "", `export type ${typeName} = {`];

  for (const id of keys) {
    const message = catalog[id];
    if (typeof message !== "string") {
      throw new Error(`Expected string message for key "${id}"`);
    }
    const argsMap = extractMessageArgs(id, message);
    const argNames = [...argsMap.keys()].sort(compareStrings);
    if (argNames.length === 0) {
      lines.push(`\t${formatSingleQuoted(id)}: {}`);
    } else {
      const fields = argNames.map((name) => {
        const argType = argsMap.get(name)!;
        return `${formatPropName(name)}: ${formatArgType(argType)}`;
      });
      lines.push(`\t${formatSingleQuoted(id)}: { ${fields.join("; ")} }`);
    }
  }

  lines.push("}", "");
  return lines.join("\n");
}

/**
 * カタログ JSON ファイルを読み込み、TypeScript の型定義ファイルを書き出す。
 */
export function generateMessageArgsFile(options: {
  catalogFile: string;
  outFile: string;
  typeName?: string;
  headerComment?: string;
}): { count: number; outFile: string } {
  const catalog = JSON.parse(fs.readFileSync(options.catalogFile, "utf8")) as Record<
    string,
    unknown
  >;
  const source = generateMessageArgsSource({
    catalog,
    typeName: options.typeName,
    headerComment: options.headerComment,
  });
  fs.mkdirSync(path.dirname(options.outFile), { recursive: true });
  fs.writeFileSync(options.outFile, source, "utf8");
  return { count: Object.keys(catalog).length, outFile: options.outFile };
}

/**
 * 解決済み設定に従って基準ロケールカタログから型定義ファイルを生成する。
 */
export function runGenerateTypes(config: ResolvedI18nConfig): { count: number; outFile: string } {
  if (!fs.existsSync(config.sourceCatalogFile)) {
    throw new Error(
      `Missing source locale catalog "${config.sourceLocale}": ${config.sourceCatalogFile}`,
    );
  }
  return generateMessageArgsFile({
    catalogFile: config.sourceCatalogFile,
    outFile: config.generatedTypesFile,
    typeName: config.typeName,
    headerComment: config.headerComment,
  });
}
