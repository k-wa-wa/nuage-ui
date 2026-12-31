"use client";

import type { ReactNode, Ref } from "react";

/** 会話の並びである。中に ChatRow と ChatDay を置く。 */
export function Chat({
  children,
  className,
  ref,
}: {
  children: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div className={`nui-chat ${className ?? ""}`.trim()} ref={ref}>
      {children}
    </div>
  );
}

/** 会話の 1 発言である。自分は右 (end)、他の人は左 (start) に置く。 */
export function ChatRow({
  side,
  name,
  avatar,
  time,
  tone,
  plain = false,
  children,
}: {
  side: "start" | "end";
  name?: ReactNode;
  avatar?: ReactNode;
  time?: ReactNode;
  tone?: "warn";
  /** 画像だけの発言など、吹き出しの枠を付けないとき */
  plain?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="nui-chat-row" data-side={side}>
      {avatar}
      <div className="nui-chat-column">
        {name && <div className="nui-chat-name">{name}</div>}
        <div className="nui-chat-line">
          <div className="nui-chat-bubble nui-selectable" data-tone={tone} data-plain={plain}>
            {children}
          </div>
          {time && <span className="nui-chat-time">{time}</span>}
        </div>
      </div>
    </div>
  );
}

/** 日付の区切りである。 */
export function ChatDay({ children }: { children: ReactNode }) {
  return <div className="nui-chat-day">{children}</div>;
}
