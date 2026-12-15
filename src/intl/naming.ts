"use client";

/** キー命名規則の定義。 */
export interface KeyNamingRules {
  /** 各階層が満たすべき正規表現。 */
  segmentPattern: RegExp;
  /** 最小階層数。 */
  minDepth: number;
  /** 最大階層数。 */
  maxDepth: number;
  /** 末尾の項目語彙検査を免除する先頭スコープ（例: `common`, `error`, `ui`, `locale`）。 */
  exemptScopes: ReadonlySet<string> | readonly string[];
  /** 末尾の階層に要求する役割語彙一覧。 */
  itemRoles: readonly string[];
}

/**
 * Nuage アプリ標準の i18n キー命名規則（lowerCamel・2〜4 階層・横断スコープ免除・11 種役割語彙）。
 */
export const DEFAULT_KEY_NAMING_RULES: KeyNamingRules = {
  segmentPattern: /^[a-z][a-zA-Z0-9]*$/,
  minDepth: 2,
  maxDepth: 4,
  exemptScopes: new Set(["common", "error", "ui", "locale"]),
  itemRoles: [
    "title",
    "subtitle",
    "label",
    "ariaLabel",
    "placeholder",
    "description",
    "note",
    "empty",
    "toast",
    "alt",
    "text",
  ],
};
