"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

export interface NuageUILabels {
  /** 戻るボタンの読み上げラベル */
  back: string;
  /** モーダルを閉じるボタンの読み上げラベル */
  close: string;
  /** スピナー・読み込み表示の既定の読み上げラベル */
  loading: string;
  /** 検索欄の既定プレースホルダー・読み上げラベル */
  search: string;
  /** 検索欄のクリアボタンの読み上げラベル */
  clear: string;
  /** タブバーのナビゲーションラベル */
  tabs: string;
  /** SplitView の右ペイン幅調整セパレーターの読み上げラベル */
  resizeAside: string;
  /** 件数バッジの読み上げラベル生成関数 */
  badgeCount: (count: number) => string;
  /** タブの新着の点の読み上げラベル */
  unread?: string;
  /** ページ送りの「前へ」ボタンラベル */
  prevPage?: string;
  /** ページ送りの「次へ」ボタンラベル */
  nextPage?: string;
  /** ページ送りの「ページ」見出しラベル */
  page?: string;
}

export const DEFAULT_NUAGE_UI_LABELS: NuageUILabels = {
  back: "戻る",
  close: "閉じる",
  loading: "読み込み中",
  search: "検索",
  clear: "消す",
  tabs: "タブ",
  resizeAside: "ペインの幅を調整",
  badgeCount: (count) => `${count} 件`,
  unread: "新着あり",
  prevPage: "前へ",
  nextPage: "次へ",
  page: "ページ",
};

const NuageUILabelsContext = createContext<NuageUILabels>(DEFAULT_NUAGE_UI_LABELS);

export interface NuageUIProviderProps {
  labels?: Partial<NuageUILabels>;
  children: ReactNode;
}

function mergeLabels(parent: NuageUILabels, override: Partial<NuageUILabels>): NuageUILabels {
  const next: NuageUILabels = { ...parent };
  (Object.keys(override) as Array<keyof NuageUILabels>).forEach((key) => {
    const val = override[key];
    if (val !== undefined) {
      (next as unknown as Record<string, unknown>)[key] = val;
    }
  });
  return next;
}

/** 共通 UI の既定ラベルを上書きして子孫に提供する。未指定の項目は親または日本語の既定値を使う。 */
export function NuageUIProvider({ labels, children }: NuageUIProviderProps) {
  const parent = useContext(NuageUILabelsContext);
  const value = useMemo<NuageUILabels>(
    () => (labels ? mergeLabels(parent, labels) : parent),
    [parent, labels],
  );
  return <NuageUILabelsContext.Provider value={value}>{children}</NuageUILabelsContext.Provider>;
}

/** 現在の共通 UI ラベルセットを取得する。 */
export function useNuageUILabels(): NuageUILabels {
  return useContext(NuageUILabelsContext);
}
