"use client";

import { useCallback, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { NuageProvider, type NuageLinkProps } from "../provider/NuageProvider.js";

function RouterLink({ href, ...rest }: NuageLinkProps) {
  return <Link to={href} {...rest} />;
}

export interface NuageRouterProviderProps {
  children: ReactNode;
  /** StackView 外の BackButton で戻る操作を有効にするか（既定 false） */
  canGoBack?: boolean;
  /** 戻る操作を上書きするハンドラ（未指定時は navigate(-1)） */
  onBack?: () => void;
}

/**
 * react-router-dom の Link・現在パス・navigate(-1) を NuageProvider へ接続するラッパーである。
 * BrowserRouter / MemoryRouter の内側で使う。
 */
export function NuageRouterProvider({
  children,
  canGoBack = false,
  onBack,
}: NuageRouterProviderProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(-1);
  }, [navigate, onBack]);

  const handleNavigate = useCallback(
    (href: string) => {
      navigate(href);
    },
    [navigate],
  );

  return (
    <NuageProvider
      Link={RouterLink}
      pathname={location.pathname}
      canGoBack={canGoBack}
      onBack={handleBack}
      onNavigate={handleNavigate}
    >
      {children}
    </NuageProvider>
  );
}
