"use client";

import { useMemo } from "react";
import { useIntl } from "react-intl";
import { createT, type MessageArgsMap, type TranslateFn } from "./core.js";

/**
 * `react-intl` の `useIntl()` から型付き翻訳関数 `t()` を返す React フック。
 * アプリ側の `t.ts` で `MessageArgs` に束縛したラッパーを定義するか、型引数を渡して利用する。
 */
export function useT<TArgs extends MessageArgsMap>(): TranslateFn<TArgs> {
  const intl = useIntl();
  return useMemo(() => createT<TArgs>(intl), [intl]);
}
