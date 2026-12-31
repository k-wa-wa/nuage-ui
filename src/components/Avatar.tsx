"use client";

import { Bot } from "lucide-react";

const TONES = 6;

/** 同じ名前がいつも同じ色になるよう、名前から色を決める。others にあれば、その並び順で色を分ける。 */
function toneOf(name: string, others?: string[]): number {
  const at = others?.indexOf(name) ?? -1;
  if (at >= 0) return (at % TONES) + 1;
  return ([...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % TONES) + 1;
}

/** 名前の頭文字の丸いアイコンである。bot を付けるとロボットの絵になる。名前は隣に文字で出す前提で、読み上げない。 */
export function Avatar({
  name,
  others,
  bot = false,
  className,
}: {
  name: string;
  /** 一緒に並ぶ人の名前。渡すと、並び順で色を分ける */
  others?: string[];
  bot?: boolean;
  className?: string;
}) {
  const initial = [...new Intl.Segmenter("ja").segment(name.trim())][0]?.segment.toUpperCase();
  return (
    <span
      className={`nui-avatar ${className ?? ""}`.trim()}
      aria-hidden="true"
      data-bot={bot}
      data-tone={bot ? undefined : toneOf(name, others)}
    >
      {bot ? <Bot size={16} /> : initial}
    </span>
  );
}
