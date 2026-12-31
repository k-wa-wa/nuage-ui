"use client";

import type { ReactNode } from "react";
import { Badge } from "../components/Badge.js";
import { useNuageUILabels } from "../shell/labels.js";
import { useOptionalScrollChrome } from "./ScrollChrome.js";

export interface TabBarItem {
  key: string;
  label: string;
  icon: ReactNode;
  badge?: number;
  /** 数を示さず、新しいものがあることだけを点で知らせる */
  dot?: boolean;
  active: boolean;
  onSelect: () => void;
}

export interface TabBarProps {
  items: TabBarItem[];
  className?: string;
  /** floating はガラスで浮かせる。docked は画面の下端に固定し、入力欄のある画面で使う */
  variant?: "floating" | "docked";
  /** ScrollChromeProvider と連動してスクロール時に下へ隠すか */
  autoHide?: boolean;
  /** 表示/非表示を明示的に上書きする */
  hidden?: boolean;
  /** タブバーのナビゲーションラベル */
  navLabel?: string;
}

/** 画面下のタブバーである。 */
export function TabBar({
  items,
  className,
  variant = "floating",
  autoHide = false,
  hidden,
  navLabel,
}: TabBarProps) {
  const labels = useNuageUILabels();
  const scrollChrome = useOptionalScrollChrome();
  const isHidden = hidden ?? (autoHide ? (scrollChrome?.barsHidden ?? false) : false);

  return (
    <nav
      className={`nui-tabbar ${className ?? ""}`.trim()}
      data-variant={variant}
      data-auto-hide={autoHide ? "true" : undefined}
      data-hidden={isHidden ? "true" : "false"}
      onFocus={() => {
        if (autoHide && isHidden) {
          scrollChrome?.setBarsHidden(false);
        }
      }}
      aria-label={navLabel ?? labels.tabs}
    >
      <div className="nui-tabbar-inner">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className="nui-tabbar-item nui-pressable"
            data-active={item.active ? "true" : "false"}
            aria-current={item.active ? "page" : undefined}
            aria-label={item.dot && !item.badge ? `${item.label} ${labels.unread}` : undefined}
            data-tab={item.key}
            onClick={item.onSelect}
          >
            <span className="nui-tabbar-icon" aria-hidden="true">
              {item.icon}
              {item.badge ? <Badge count={item.badge} className="nui-tabbar-badge" /> : null}
              {item.dot && !item.badge ? <span className="nui-tabbar-dot" /> : null}
            </span>
            <span className="nui-tabbar-label">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
