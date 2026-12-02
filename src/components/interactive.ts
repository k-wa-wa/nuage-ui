"use client";

const INTERACTIVE_DESCENDANT_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [role="link"]';

/**
 * イベント発生元がコンテナ自身より内側のインタラクティブ要素かを判定する。
 * クリック可能カードやクリック可能テーブル行での二重発火・キー操作抑止に使う。
 */
export function isFromNestedInteractive(
  target: EventTarget | null,
  currentTarget: EventTarget,
): boolean {
  if (!(target instanceof Element)) return false;
  const interactive = target.closest(INTERACTIVE_DESCENDANT_SELECTOR);
  return interactive !== null && interactive !== currentTarget;
}
