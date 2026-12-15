"use client";

export {
  createT,
  type IntlFormatter,
  type MessageArgsMap,
  type MessageIdOf,
  type TranslateArgs,
  type TranslateFn,
} from "./intl/core.js";
export { useT } from "./intl/useT.js";
export { DEFAULT_KEY_NAMING_RULES, type KeyNamingRules } from "./intl/naming.js";
export {
  DEFAULT_HARDCODED_TEXT_RULES,
  type DefaultHardcodedTextRules,
  type HardcodedTextRules,
} from "./intl/hardcodedText.js";
export type { NuageI18nConfig } from "./intl/configTypes.js";
