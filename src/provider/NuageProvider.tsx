"use client";

import {
  createContext,
  type AnchorHTMLAttributes,
  type ComponentType,
  type ReactNode,
  useContext,
  useMemo,
} from "react";
import { NuageUIProvider, type NuageUILabels } from "../shell/labels.js";

export interface NuageLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
}

export type NuageLinkComponent = ComponentType<NuageLinkProps>;
export type NuageLinkRenderer = (props: NuageLinkProps) => ReactNode;

export interface NuageProviderProps {
  children: ReactNode;
  /** ルーターの Link コンポーネント（例: Next.js の next/link） */
  Link?: NuageLinkComponent;
  /** カスタムリンク描画関数（Link より優先） */
  renderLink?: NuageLinkRenderer;
  /** 現在のパス名（ScrollChromeProvider のルート遷移リセット等に使用） */
  pathname?: string;
  /** 前の画面に戻れるか（既定 false。BackButton を有効にする場合に指定する） */
  canGoBack?: boolean;
  /** 戻る操作のハンドラ（未指定時は window.history.back() にフォールバック） */
  onBack?: () => void;
  /** fallbackHref での遷移ハンドラ（未指定時は window.location.assign() にフォールバック） */
  onNavigate?: (href: string) => void;
  /** 共通 UI の読み上げラベル等の上書き（NuageUIProvider と組み合わせて利用可能） */
  labels?: Partial<NuageUILabels>;
}

export interface NuageContextValue {
  Link?: NuageLinkComponent;
  renderLink?: NuageLinkRenderer;
  pathname?: string;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (href: string) => void;
}

const NuageContext = createContext<NuageContextValue | null>(null);

/**
 * ルーター依存のリンク描画・戻る操作・現在パスをアプリ入口で 1 回注入するプロバイダ。
 * 未指定時は素の <a href> と window.history.back() にフォールバックする。
 */
export function NuageProvider({
  children,
  Link,
  renderLink,
  pathname,
  canGoBack,
  onBack,
  onNavigate,
  labels,
}: NuageProviderProps) {
  const value = useMemo<NuageContextValue>(() => {
    const resolvedCanGoBack = canGoBack ?? false;
    const resolvedOnBack =
      onBack ??
      (() => {
        if (typeof window !== "undefined") {
          window.history.back();
        }
      });
    const resolvedOnNavigate =
      onNavigate ??
      ((href: string) => {
        if (typeof window !== "undefined") {
          window.location.assign(href);
        }
      });
    return {
      Link,
      renderLink,
      pathname,
      canGoBack: resolvedCanGoBack,
      onBack: resolvedOnBack,
      onNavigate: resolvedOnNavigate,
    };
  }, [Link, renderLink, pathname, canGoBack, onBack, onNavigate]);

  const content = <NuageContext.Provider value={value}>{children}</NuageContext.Provider>;
  return labels ? <NuageUIProvider labels={labels}>{content}</NuageUIProvider> : content;
}

/** NuageProvider が存在する場合はコンテキストを返し、存在しない場合は null を返す。 */
export function useOptionalNuage(): NuageContextValue | null {
  return useContext(NuageContext);
}

/** 現在の Nuage コンテキストを取得する（Provider 外ではブラウザ標準のフォールバックを返す）。 */
export function useNuage(): NuageContextValue {
  const ctx = useContext(NuageContext);
  if (ctx) return ctx;
  return {
    canGoBack: false,
    onBack: () => {
      if (typeof window !== "undefined") {
        window.history.back();
      }
    },
    onNavigate: (href: string) => {
      if (typeof window !== "undefined") {
        window.location.assign(href);
      }
    },
  };
}

/** NuageProvider 経由でリンクを描画する内部コンポーネント。未指定時は <a href> にフォールバックする。 */
export function NuageLink({ href, children, ...rest }: NuageLinkProps) {
  const nuage = useOptionalNuage();
  if (nuage?.renderLink) {
    return <>{nuage.renderLink({ href, children, ...rest })}</>;
  }
  if (nuage?.Link) {
    const LinkComponent = nuage.Link;
    return (
      <LinkComponent href={href} {...rest}>
        {children}
      </LinkComponent>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
