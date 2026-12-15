"use client";

import type { HardcodedTextRules } from "./hardcodedText.js";
import type { KeyNamingRules } from "./naming.js";

/**
 * `nuage-i18n.config.mjs` でアプリ側が定義する設定オブジェクトの型。
 */
export interface NuageI18nConfig {
  /** 翻訳カタログ（`<locale>.json`）を格納するディレクトリパス。 */
  localesDir: string;
  /** 対応するロケールコード一覧（例: `['ja', 'en']`）。 */
  supportedLocales: readonly string[];
  /** 型生成と検証の基準となるソースロケールコード（`supportedLocales` に含める）。 */
  sourceLocale: string;
  /** 生成する TypeScript 型定義ファイルの出力先パス。 */
  generatedTypesFile: string;
  /** 未使用キーおよび禁止 API 検査の対象ソースディレクトリ（単一または配列）。 */
  srcDir: string | readonly string[];
  /** 禁止 API 検査から除外する i18n 基盤ディレクトリ（`checkForbiddenApis: false` 時は省略可）。 */
  i18nDir?: string | readonly string[];
  /** キー命名規則。省略時は `DEFAULT_KEY_NAMING_RULES`、`null` で命名規則検査を無効化する。 */
  keyNamingRules?: KeyNamingRules | null;
  /** 生成する型名。既定値は `'MessageArgs'`。 */
  typeName?: string;
  /** 生成ファイルの先頭コメント。既定値は `'// このファイルは nuage-i18n-types で自動生成される。手編集しないこと。'`。 */
  headerComment?: string;
  /** `i18nDir` 外での直接 `react-intl` API 呼び出しを禁止するか。既定値は `true`。 */
  checkForbiddenApis?: boolean;
  /** `i18nDir` 外で禁止する識別子名一覧。既定値は `['formatMessage', 'defineMessages', 'defineMessage', 'FormattedMessage']`。 */
  forbiddenIdentifiers?: readonly string[];
  /** ソース走査から追加で除外するディレクトリパス一覧。 */
  excludeDirs?: readonly string[];
  /** 画面表示文言の直書き検査ルール。省略時は既定ルールで有効、`null` で無効化する。 */
  hardcodedText?: HardcodedTextRules | null;
}
