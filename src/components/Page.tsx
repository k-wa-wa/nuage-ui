"use client";

import {
  type ReactNode,
  type Ref,
  type UIEvent,
  type UIEventHandler,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type AutoHideScrollState,
  evaluateAutoHideScroll,
  INITIAL_AUTO_HIDE_SCROLL_STATE,
  useOptionalScrollChrome,
} from "../navigation/ScrollChrome.js";
import { LoadingState } from "./Spinner.js";
import { Toolbar } from "./Toolbar.js";

interface PageProps {
  title?: ReactNode;
  titleAs?: "div" | "h1" | "h2";
  subtitle?: ReactNode;
  /** ツールバーの左 (戻るボタンなど) */
  start?: ReactNode;
  /** ツールバーの右 */
  end?: ReactNode;
  /** ツールバーの下に固定して出すもの (絞り込み・検索など) */
  headerExtra?: ReactNode;
  /** 画面の下に固定して出すもの (送信欄など)。キーボードが開いている間はセーフエリアの余白を外す */
  footer?: ReactNode;
  /** 読み込み中のとき本文の代わりに中央スピナーを出す */
  loading?: boolean;
  loadingMessage?: ReactNode;
  /** スクロール方向に応じて Toolbar（および ScrollChromeProvider 配下の TabBar）を上下に収納する */
  autoHideBars?: boolean;
  children: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
  onScroll?: UIEventHandler<HTMLDivElement>;
  className?: string;
}

/**
 * 1 画面の骨組みである。ガラスのツールバーは本文の上に重ね、本文はその下をくぐってスクロールする。
 * スクロールは本文の中だけで起こり、外 (画面全体) へ伝わらない。
 */
export function Page({
  title,
  titleAs = "div",
  subtitle,
  start,
  end,
  headerExtra,
  footer,
  loading = false,
  loadingMessage,
  autoHideBars = false,
  children,
  scrollRef,
  onScroll,
  className,
}: PageProps) {
  const scrollChrome = useOptionalScrollChrome();
  const scrollChromeRef = useRef(scrollChrome);
  scrollChromeRef.current = scrollChrome;
  const [localBarsHidden, setLocalBarsHidden] = useState(false);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLElement | null>(null);
  const scrollStateRef = useRef<AutoHideScrollState>(INITIAL_AUTO_HIDE_SCROLL_STATE);
  const hidBySelfRef = useRef(false);

  const barsHidden = autoHideBars
    ? scrollChrome
      ? scrollChrome.barsHidden
      : localBarsHidden
    : false;

  const setBarsHidden = useCallback(
    (nextHidden: boolean) => {
      if (!autoHideBars) return;
      hidBySelfRef.current = nextHidden;
      if (scrollChrome) {
        scrollChrome.setBarsHidden(nextHidden);
      } else {
        setLocalBarsHidden(nextHidden);
      }
    },
    [autoHideBars, scrollChrome],
  );

  // 自分がバーを隠した状態でアンマウントされたときは Provider 側の表示状態を戻す
  useEffect(() => {
    return () => {
      if (hidBySelfRef.current) {
        hidBySelfRef.current = false;
        scrollChromeRef.current?.setBarsHidden(false);
      }
    };
  }, []);

  // 外部（ルート遷移等）でバーが再表示された際や autoHideBars 無効化時はスクロール追跡状態を同期する
  useEffect(() => {
    if (!autoHideBars) {
      scrollStateRef.current = INITIAL_AUTO_HIDE_SCROLL_STATE;
      setLocalBarsHidden(false);
      if (hidBySelfRef.current) {
        hidBySelfRef.current = false;
        scrollChromeRef.current?.setBarsHidden(false);
      }
      return;
    }
    if (!barsHidden) {
      hidBySelfRef.current = false;
      if (scrollStateRef.current.hidden) {
        scrollStateRef.current = {
          ...scrollStateRef.current,
          anchorTop: scrollStateRef.current.lastScrollTop,
          direction: null,
          hidden: false,
        };
      }
    }
  }, [autoHideBars, barsHidden]);

  // ツールバーが本文スクロール領域の外にあるため、実測高さを --nui-toolbar-height へ反映して先頭余白を保つ
  useLayoutEffect(() => {
    const pageEl = pageRef.current;
    const toolbarEl = toolbarRef.current;
    if (!pageEl || !toolbarEl) return;

    const syncToolbarHeight = () => {
      const measured = toolbarEl.getBoundingClientRect().height || toolbarEl.offsetHeight;
      const height = Math.ceil(measured);
      if (height > 0) {
        pageEl.style.setProperty("--nui-toolbar-height", `${height}px`);
      }
    };

    syncToolbarHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncToolbarHeight);
    observer.observe(toolbarEl);
    return () => observer.disconnect();
  }, []);

  const handleScroll: UIEventHandler<HTMLDivElement> = useCallback(
    (e: UIEvent<HTMLDivElement>) => {
      onScroll?.(e);
      if (!autoHideBars) return;

      const el = e.currentTarget;
      const toolbarHeight = toolbarRef.current?.offsetHeight ?? 0;
      const next = evaluateAutoHideScroll(scrollStateRef.current, {
        scrollTop: el.scrollTop,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        minHideScrollTop: toolbarHeight,
      });
      scrollStateRef.current = next;
      if (next.hidden !== barsHidden) {
        setBarsHidden(next.hidden);
      }
    },
    [autoHideBars, barsHidden, onScroll, setBarsHidden],
  );

  const handleToolbarFocus = useCallback(() => {
    if (autoHideBars && barsHidden) {
      setBarsHidden(false);
    }
  }, [autoHideBars, barsHidden, setBarsHidden]);

  return (
    <div ref={pageRef} className={`nui-page ${className ?? ""}`.trim()}>
      <Toolbar
        toolbarRef={toolbarRef}
        title={title}
        titleAs={titleAs}
        subtitle={subtitle}
        start={start}
        end={end}
        extra={headerExtra}
        autoHide={autoHideBars}
        hidden={barsHidden}
        onFocus={handleToolbarFocus}
      />
      <div ref={scrollRef} className="nui-page-body nui-scroll" onScroll={handleScroll}>
        <div className="nui-page-content">
          {loading ? <LoadingState message={loadingMessage} fill /> : children}
        </div>
      </div>
      {footer ? <div className="nui-page-footer">{footer}</div> : null}
    </div>
  );
}
