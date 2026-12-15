"use client";

/**
 * 画面表示文言の直書き検査で設定できるルール。
 * 未指定の項目は `DEFAULT_HARDCODED_TEXT_RULES` の既定値（`allow` は空配列、`enabled` は `true`）を使う。
 */
export interface HardcodedTextRules {
  /** 検査を有効にするか。既定値は `true`。 */
  enabled?: boolean;
  /** 検査から除外する完全一致の許可文字列一覧（ブランド名等）。既定値は `[]`。 */
  allow?: readonly string[];
  /** 文字列・テンプレートリテラルを検査する JSX 属性名一覧。 */
  jsxAttributes?: readonly string[];
  /** 文字列・テンプレートリテラルを検査するオブジェクトプロパティキー一覧。 */
  objectProperties?: readonly string[];
  /** 文字列・テンプレートリテラル引数を検査する関数・メソッド名一覧。 */
  callNames?: readonly string[];
}

/**
 * `DEFAULT_HARDCODED_TEXT_RULES` の型（スプレッドで拡張しやすいよう全配列を必須にする）。
 */
export interface DefaultHardcodedTextRules {
  readonly jsxAttributes: readonly string[];
  readonly objectProperties: readonly string[];
  readonly callNames: readonly string[];
}

/**
 * 画面に出る文言の直書き検査で用いる既定の JSX 属性・オブジェクトキー・関数名一覧。
 */
export const DEFAULT_HARDCODED_TEXT_RULES: DefaultHardcodedTextRules = {
  jsxAttributes: [
    "aria-label",
    "aria-description",
    "aria-placeholder",
    "aria-roledescription",
    "aria-valuetext",
    "title",
    "subtitle",
    "htmlTitle",
    "placeholder",
    "alt",
    "label",
    "description",
    "hint",
    "helperText",
    "errorText",
    "message",
    "emptyMessage",
    "loadingMessage",
    "closeLabel",
    "clearLabel",
    "prevLabel",
    "nextLabel",
    "pageLabel",
    "navLabel",
    "resizerLabel",
  ],
  objectProperties: [
    "label",
    "title",
    "subtitle",
    "body",
    "description",
    "placeholder",
    "alt",
    "ariaLabel",
    "aria-label",
    "hint",
    "helperText",
    "emptyMessage",
    "loadingMessage",
    "closeLabel",
    "clearLabel",
    "prevLabel",
    "nextLabel",
    "pageLabel",
    "navLabel",
    "resizerLabel",
  ],
  callNames: ["showNotification", "alert", "confirm", "prompt"],
};
