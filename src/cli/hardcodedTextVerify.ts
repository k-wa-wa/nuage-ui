import ts from "typescript";
import type { NormalizedHardcodedTextRules } from "./config.js";

export type HardcodedTextViolationKind =
  | "jsx-text"
  | "jsx-attribute"
  | "object-property"
  | "call-argument"
  | "ignore-directive";

export interface HardcodedTextViolation {
  file: string;
  line: number;
  column: number;
  kind: HardcodedTextViolationKind;
  target?: string;
  text: string;
  reason: string;
}

const NON_LETTER_HTML_ENTITIES: Readonly<Record<string, string>> = {
  nbsp: "\u00a0",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  times: "×",
  divide: "÷",
  minus: "−",
  plusmn: "±",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  thinsp: "\u2009",
  ensp: "\u2002",
  emsp: "\u2003",
  zwj: "\u200d",
  zwnj: "\u200c",
};

const UNICODE_LETTER_RE = /\p{L}/u;
const IGNORE_DIRECTIVE_RE = /^nuage-i18n-ignore(?=$|[\s:])(?:\s*:\s*([\s\S]*))?$/;

function decodeNonLetterHtmlEntities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|([a-zA-Z]+));/g, (full, dec, hex, named) => {
    if (dec !== undefined) {
      const code = Number.parseInt(dec, 10);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    if (hex !== undefined) {
      const code = Number.parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    if (named !== undefined && Object.hasOwn(NON_LETTER_HTML_ENTITIES, named)) {
      return NON_LETTER_HTML_ENTITIES[named];
    }
    return full;
  });
}

function hasUnicodeLetter(text: string): boolean {
  return UNICODE_LETTER_RE.test(text);
}

function unwrapExpression(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function isConsoleCall(expr: ts.Expression): boolean {
  const target = unwrapExpression(expr);
  return (
    ts.isPropertyAccessExpression(target) &&
    ts.isIdentifier(target.expression) &&
    target.expression.text === "console"
  );
}

function getJsxAttributeName(attr: ts.JsxAttribute, sf: ts.SourceFile): string {
  return ts.isIdentifier(attr.name) ? attr.name.text : attr.name.getText(sf);
}

function getObjectPropertyName(name: ts.PropertyName): string | null {
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text;
  }
  if (
    ts.isComputedPropertyName(name) &&
    (ts.isStringLiteral(name.expression) || ts.isNoSubstitutionTemplateLiteral(name.expression))
  ) {
    return name.expression.text;
  }
  return null;
}

function getCallTargetName(expr: ts.Expression): string | null {
  const target = unwrapExpression(expr);
  if (ts.isIdentifier(target)) {
    return target.text;
  }
  if (ts.isPropertyAccessExpression(target)) {
    return target.name.text;
  }
  if (
    ts.isElementAccessExpression(target) &&
    (ts.isStringLiteral(target.argumentExpression) ||
      ts.isNoSubstitutionTemplateLiteral(target.argumentExpression))
  ) {
    return target.argumentExpression.text;
  }
  return null;
}

function stripCommentDelimiters(raw: string, kind: ts.CommentKind): string {
  if (kind === ts.SyntaxKind.SingleLineCommentTrivia) {
    return raw.slice(2).trim();
  }
  return raw.slice(2, -2).trim();
}

function getLineRemainderAfter(sourceText: string, pos: number): string {
  let end = pos;
  while (end < sourceText.length && sourceText[end] !== "\n" && sourceText[end] !== "\r") {
    end += 1;
  }
  return sourceText.slice(pos, end);
}

function isStandaloneIgnoreComment(
  sf: ts.SourceFile,
  range: ts.CommentRange,
  startLine: number,
): boolean {
  const lineStart = sf.getPositionOfLineAndCharacter(startLine, 0);
  const beforeComment = sf.text.slice(lineStart, range.pos);
  const afterComment = getLineRemainderAfter(sf.text, range.end);

  if (/^\s*$/.test(beforeComment) && /^\s*$/.test(afterComment)) {
    return true;
  }
  return (
    range.kind === ts.SyntaxKind.MultiLineCommentTrivia &&
    /^\s*\{\s*$/.test(beforeComment) &&
    /^\s*\}\s*$/.test(afterComment)
  );
}

function collectIgnoreDirectives(
  sf: ts.SourceFile,
  displayPath: string,
): { ignoredLines: Set<number>; directiveViolations: HardcodedTextViolation[] } {
  const sourceText = sf.text;
  const seen = new Set<string>();
  const ignoredLines = new Set<number>();
  const directiveViolations: HardcodedTextViolation[] = [];

  const handleRange = (range: ts.CommentRange): void => {
    const key = `${range.pos}:${range.end}`;
    if (seen.has(key)) return;
    seen.add(key);

    const raw = sourceText.slice(range.pos, range.end);
    const body = stripCommentDelimiters(raw, range.kind);
    const match = IGNORE_DIRECTIVE_RE.exec(body);
    if (!match) return;

    const startLC = sf.getLineAndCharacterOfPosition(range.pos);
    const reason = (match[1] ?? "").trim();
    if (reason === "") {
      directiveViolations.push({
        file: displayPath,
        line: startLC.line + 1,
        column: startLC.character + 1,
        kind: "ignore-directive",
        text: raw.trim(),
        reason: "ignore comment requires a non-empty reason",
      });
      return;
    }

    const endLine = sf.getLineAndCharacterOfPosition(range.end).line + 1;
    for (let lineNum = startLC.line + 1; lineNum <= endLine; lineNum += 1) {
      ignoredLines.add(lineNum);
    }
    // 行末・同行コード付きのコメントはその行だけを抑止し、コメント単独行のときだけ次行も抑止する。
    if (isStandaloneIgnoreComment(sf, range, startLC.line)) {
      ignoredLines.add(endLine + 1);
    }
  };

  // JSX の {/* ... */} はトークン間のトリビアとして付くため getChildren() で全トークンを辿る。
  const walkTokens = (node: ts.Node): void => {
    for (const range of ts.getLeadingCommentRanges(sourceText, node.pos) ?? []) {
      handleRange(range);
    }
    for (const range of ts.getTrailingCommentRanges(sourceText, node.end) ?? []) {
      handleRange(range);
    }
    for (const child of node.getChildren(sf)) {
      walkTokens(child);
    }
  };
  walkTokens(sf);

  return { ignoredLines, directiveViolations };
}

interface ExpressionContext {
  kind: "jsx-text" | "jsx-attribute" | "object-property" | "call-argument";
  target?: string;
}

function reasonForContext(ctx: ExpressionContext): string {
  switch (ctx.kind) {
    case "jsx-text":
      return "JSX text renders directly to the user";
    case "jsx-attribute":
      return `JSX attribute "${ctx.target}" renders user-visible text`;
    case "object-property":
      return `object property "${ctx.target}" is treated as user-visible text`;
    case "call-argument":
      return `argument to "${ctx.target}" renders user-visible text`;
  }
}

/**
 * 単一の TypeScript / TSX ソースファイルから画面表示文言の直書き違反を収集する。
 */
export function collectHardcodedTextViolationsFromSourceFile(
  sf: ts.SourceFile,
  displayPath: string,
  rules: NormalizedHardcodedTextRules,
): HardcodedTextViolation[] {
  const { ignoredLines, directiveViolations } = collectIgnoreDirectives(sf, displayPath);
  const violations: HardcodedTextViolation[] = [...directiveViolations];

  const recordViolation = (
    pos: number,
    ctx: ExpressionContext,
    text: string,
  ): void => {
    const { line, character } = sf.getLineAndCharacterOfPosition(pos);
    const lineNum = line + 1;
    if (ignoredLines.has(lineNum)) {
      return;
    }
    violations.push({
      file: displayPath,
      line: lineNum,
      column: character + 1,
      kind: ctx.kind,
      target: ctx.target,
      text,
      reason: reasonForContext(ctx),
    });
  };

  const inspectValueExpression = (expr: ts.Expression, ctx: ExpressionContext): void => {
    const current = unwrapExpression(expr);

    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
      if (!rules.allow.has(current.text) && hasUnicodeLetter(current.text)) {
        recordViolation(current.getStart(sf), ctx, current.text);
      }
      return;
    }

    if (ts.isTemplateExpression(current)) {
      const staticParts = [
        current.head.text,
        ...current.templateSpans.map((span) => span.literal.text),
      ];
      if (staticParts.some((part) => hasUnicodeLetter(part))) {
        recordViolation(current.getStart(sf), ctx, current.getText(sf));
        return;
      }
      for (const span of current.templateSpans) {
        inspectValueExpression(span.expression, ctx);
      }
      return;
    }

    if (ts.isConditionalExpression(current)) {
      inspectValueExpression(current.whenTrue, ctx);
      inspectValueExpression(current.whenFalse, ctx);
      return;
    }

    if (ts.isBinaryExpression(current)) {
      const op = current.operatorToken.kind;
      if (
        op === ts.SyntaxKind.PlusToken ||
        op === ts.SyntaxKind.BarBarToken ||
        op === ts.SyntaxKind.QuestionQuestionToken
      ) {
        inspectValueExpression(current.left, ctx);
        inspectValueExpression(current.right, ctx);
      } else if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        inspectValueExpression(current.right, ctx);
      }
    }
  };

  const visit = (node: ts.Node): void => {
    // console.* は開発者向けログのため、引数内の文字列やオブジェクトを検査対象にしない。
    if (ts.isCallExpression(node) && isConsoleCall(node.expression)) {
      return;
    }

    if (ts.isJsxText(node)) {
      if (!node.containsOnlyTriviaWhiteSpaces) {
        const trimmed = node.text.trim();
        if (
          trimmed !== "" &&
          !rules.allow.has(trimmed) &&
          hasUnicodeLetter(decodeNonLetterHtmlEntities(trimmed))
        ) {
          recordViolation(node.getStart(sf), { kind: "jsx-text" }, trimmed);
        }
      }
      return;
    }

    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      node.parent &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      inspectValueExpression(node.expression, { kind: "jsx-text" });
    } else if (ts.isJsxAttribute(node)) {
      const attrName = getJsxAttributeName(node, sf);
      if (rules.jsxAttributes.has(attrName) && node.initializer) {
        if (ts.isStringLiteral(node.initializer)) {
          if (
            !rules.allow.has(node.initializer.text) &&
            hasUnicodeLetter(node.initializer.text)
          ) {
            recordViolation(
              node.initializer.getStart(sf),
              { kind: "jsx-attribute", target: attrName },
              node.initializer.text,
            );
          }
        } else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
          inspectValueExpression(node.initializer.expression, {
            kind: "jsx-attribute",
            target: attrName,
          });
        }
      }
    } else if (ts.isPropertyAssignment(node)) {
      const propName = getObjectPropertyName(node.name);
      if (propName !== null && rules.objectProperties.has(propName)) {
        inspectValueExpression(node.initializer, {
          kind: "object-property",
          target: propName,
        });
      }
    } else if (ts.isCallExpression(node)) {
      const calleeName = getCallTargetName(node.expression);
      if (calleeName !== null && rules.callNames.has(calleeName)) {
        for (const arg of node.arguments) {
          inspectValueExpression(arg, { kind: "call-argument", target: calleeName });
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
}

function formatViolationLabel(v: HardcodedTextViolation): string {
  switch (v.kind) {
    case "jsx-text":
      return "[JSX text]";
    case "jsx-attribute":
      return `[JSX attribute "${v.target}"]`;
    case "object-property":
      return `[object property "${v.target}"]`;
    case "call-argument":
      return `[call "${v.target}"]`;
    case "ignore-directive":
      return "[ignore directive]";
  }
}

function formatSnippet(text: string): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  const clipped = singleLine.length > 60 ? `${singleLine.slice(0, 57)}...` : singleLine;
  return JSON.stringify(clipped);
}

/**
 * 画面表示文言の直書き違反一覧を、場所・理由・直し方付きのエラーメッセージへ整形する。
 */
export function formatHardcodedTextError(
  violations: readonly HardcodedTextViolation[],
  localesDirDisplay: string,
): string {
  const lines = violations.map(
    (v) =>
      `  - ${v.file}:${v.line}:${v.column} ${formatViolationLabel(v)} ${formatSnippet(v.text)} (${v.reason})`,
  );

  return [
    "Hardcoded UI text detected (user-visible strings must use i18n catalogs via t()):",
    ...lines,
    "",
    "Hint:",
    `  - Move user-visible text into the locale JSON files in ${localesDirDisplay} and reference it with t().`,
    '  - Add brand names or intentional fixed strings to "hardcodedText.allow" in your i18n config.',
    '  - When an exception is unavoidable, add "// nuage-i18n-ignore: <reason>" (or "{/* nuage-i18n-ignore: <reason> */}" in JSX) on the same line or the line immediately above.',
  ].join("\n");
}
