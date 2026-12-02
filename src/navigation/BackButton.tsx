"use client";

import { ChevronLeft } from "lucide-react";
import { useOptionalNuage } from "../provider/NuageProvider.js";
import { useStack } from "./stackContext.js";

export interface BackButtonProps {
  label?: string;
  /** アプリ内履歴やスタックが無い場合（直接 URL を開いた等）に戻る先 */
  fallbackHref?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * 積まれた画面や下層画面の左上に置く「戻る」。
 * StackView 内では useStack() を優先し、無い場合は NuageProvider の戻る操作・fallbackHref にフォールバックする。
 * 戻れない状態（最下層・PC の横並びなど）では何も描画しない。
 */
export function BackButton({ label = "戻る", fallbackHref, onClick, className }: BackButtonProps) {
  const stack = useStack();
  const nuage = useOptionalNuage();

  const navigateFallback = (href: string) => {
    if (nuage) {
      nuage.onNavigate(href);
    } else if (typeof window !== "undefined") {
      window.location.assign(href);
    }
  };

  if (onClick) {
    return (
      <button
        type="button"
        className={`nui-icon-button nui-back-button nui-pressable ${className ?? ""}`.trim()}
        aria-label={label}
        title={label}
        onClick={onClick}
      >
        <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
      </button>
    );
  }

  if (stack) {
    if (!stack.canGoBack && !fallbackHref) {
      return null;
    }
    const handleClick = () => {
      if (stack.canGoBack) {
        stack.back();
        return;
      }
      if (fallbackHref) {
        navigateFallback(fallbackHref);
      }
    };
    return (
      <button
        type="button"
        className={`nui-icon-button nui-back-button nui-pressable ${className ?? ""}`.trim()}
        aria-label={label}
        title={label}
        onClick={handleClick}
      >
        <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
      </button>
    );
  }

  const canGoBack = nuage?.canGoBack ?? false;
  if (!canGoBack && !fallbackHref) {
    return null;
  }

  const handleClick = () => {
    if (canGoBack && nuage) {
      nuage.onBack();
      return;
    }
    if (fallbackHref) {
      navigateFallback(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      className={`nui-icon-button nui-back-button nui-pressable ${className ?? ""}`.trim()}
      aria-label={label}
      title={label}
      onClick={handleClick}
    >
      <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
