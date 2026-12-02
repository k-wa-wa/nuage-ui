"use client";

import type { HTMLAttributes, MouseEvent, MouseEventHandler, ReactNode } from "react";
import { NuageLink } from "../provider/NuageProvider.js";

interface CardProps extends HTMLAttributes<HTMLElement> {
  href?: string;
  /** react-router 互換の移り先エイリアス */
  to?: string;
  interactive?: boolean;
  padding?: "none" | "sm" | "md";
  onClick?: MouseEventHandler<HTMLElement>;
  children: ReactNode;
}

/** カードである (状態とアクションの最小単位)。href / to または onClick を渡すと押下・遷移対応カードになる。 */
export function Card({
  href,
  to,
  interactive,
  padding = "md",
  className,
  onClick,
  children,
  ...rest
}: CardProps) {
  const dest = href ?? to;
  const isInteractive = interactive ?? Boolean(dest || onClick);
  const cls = `nui-card ${isInteractive ? "nui-pressable" : ""} ${className ?? ""}`.trim();

  if (dest) {
    return (
      <NuageLink
        href={dest}
        className={cls}
        data-interactive={isInteractive ? "true" : "false"}
        data-padding={padding}
        onClick={onClick as MouseEventHandler<HTMLAnchorElement> | undefined}
        {...(rest as HTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </NuageLink>
    );
  }

  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        className={cls}
        data-interactive="true"
        data-padding={padding}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick(e as unknown as MouseEvent<HTMLElement>);
          }
        }}
        {...rest}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={cls}
      data-interactive={isInteractive ? "true" : "false"}
      data-padding={padding}
      {...rest}
    >
      {children}
    </div>
  );
}
