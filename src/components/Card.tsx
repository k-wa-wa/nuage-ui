"use client";

import type {
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  MouseEventHandler,
  ReactNode,
} from "react";
import { NuageLink } from "../provider/NuageProvider.js";
import { isFromNestedInteractive } from "./interactive.js";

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
  onKeyDown,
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
        onKeyDown={onKeyDown as ((e: KeyboardEvent<HTMLAnchorElement>) => void) | undefined}
        {...(rest as HTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </NuageLink>
    );
  }

  if (onClick) {
    const handleClick: MouseEventHandler<HTMLDivElement> = (e) => {
      if (isFromNestedInteractive(e.target, e.currentTarget)) return;
      onClick(e);
    };
    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      if (isFromNestedInteractive(e.target, e.currentTarget)) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick(e as unknown as MouseEvent<HTMLElement>);
      }
    };
    return (
      <div
        role="button"
        tabIndex={0}
        className={cls}
        data-interactive="true"
        data-padding={padding}
        {...rest}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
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
      onKeyDown={onKeyDown}
      {...rest}
    >
      {children}
    </div>
  );
}
