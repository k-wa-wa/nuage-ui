"use client";

import type { ReactNode } from "react";
import { DEFAULT_NUAGE_UI_LABELS, useNuageUILabels } from "../shell/labels.js";
import { Button } from "./Button.js";

interface PaginationProps {
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
  pageLabel?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** ページ送りコントロールである。 */
export function Pagination({
  page,
  totalPages,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  pageLabel,
  disabled = false,
  className,
}: PaginationProps) {
  const labels = useNuageUILabels();
  const resolvedPrev = prevLabel ?? labels.prevPage ?? DEFAULT_NUAGE_UI_LABELS.prevPage;
  const resolvedNext = nextLabel ?? labels.nextPage ?? DEFAULT_NUAGE_UI_LABELS.nextPage;
  const resolvedPage = pageLabel ?? labels.page ?? DEFAULT_NUAGE_UI_LABELS.page;

  return (
    <div className={`nui-pagination ${className ?? ""}`.trim()}>
      <Button variant="secondary" size="sm" disabled={disabled || !hasPrev} onClick={onPrev}>
        {resolvedPrev}
      </Button>
      <span className="nui-pagination-label">
        {resolvedPage} {page} / {totalPages}
      </span>
      <Button variant="secondary" size="sm" disabled={disabled || !hasNext} onClick={onNext}>
        {resolvedNext}
      </Button>
    </div>
  );
}
