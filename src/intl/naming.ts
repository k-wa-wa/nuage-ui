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
  /** 役割語彙ごとの一行説明（エラー表示用）。 */
  itemRoleDescriptions?: Readonly<Record<string, string>>;
}

const DEFAULT_ITEM_ROLE_DESCRIPTIONS: Readonly<Record<string, string>> = {
  title: "Heading for a screen, section, modal, or list group",
  subtitle: "Subtitle or secondary heading",
  label: "Visible label of an interactive element (button, link, toggle, radio option, etc.)",
  ariaLabel: "Non-visible accessible name (aria-label, IconButton label, title attribute, etc.)",
  placeholder: "Input placeholder text",
  description: "Supplementary description of a setting option or feature",
  note: "Note, footer, or cautionary remark",
  empty: "Message shown when a list or search result is empty",
  toast: "Toast notification message",
  alt: "Image alternative text",
  text: "Other body copy (intro text, status text, error prefix, elapsed time, etc.)",
};

/**
 * Nuage アプリ標準の i18n キー命名規則（lowerCamel・2〜4 階層・横断スコープ免除・11 種役割語彙）。
 */
export const DEFAULT_KEY_NAMING_RULES: KeyNamingRules = {
  segmentPattern: /^[a-z][a-zA-Z0-9]*$/,
  minDepth: 2,
  maxDepth: 4,
  exemptScopes: new Set(["common", "error", "ui", "locale"]),
  itemRoles: Object.keys(DEFAULT_ITEM_ROLE_DESCRIPTIONS),
  itemRoleDescriptions: DEFAULT_ITEM_ROLE_DESCRIPTIONS,
};
