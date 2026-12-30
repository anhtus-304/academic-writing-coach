"use client";

import React, { useEffect, useRef, useState } from "react";
import { type Editor } from "@tiptap/react";
import {
  A4_HEIGHT_PX,
  FOOTER_HEIGHT_PX,
  HEADER_HEIGHT_PX,
  PAGE_GAP_PX,
  PAGE_STRIDE_PX,
  getContentTopInsetPx,
  getPagePaddingPx,
  getPageTopOffsetPx,
  resolvePageSetup,
  type PageSetupConfig,
} from "./pagination/measureUtils";

interface PaginatedViewProps {
  children: React.ReactNode;
  documentTitle?: string;
  editor?: Editor | null;
  pageInfo?: { current: number; total: number };
  onPageCountChange?: (current: number, total: number) => void;
}

interface DocLayoutAttrs {
  headerLeft: string;
  headerRight: string;
  footerLeft: string;
  footerRight: string;
  pageSetup: Required<PageSetupConfig>;
}

const DEFAULT_LAYOUT_ATTRS: DocLayoutAttrs = {
  headerLeft: "",
  headerRight: "Academic Writing Coach",
  footerLeft: "Bản thảo nghiên cứu",
  footerRight: "",
  pageSetup: resolvePageSetup(null),
};

/**
 * Google Docs-style A4 Paginated View:
 * - Layer 1 (Fixed Physical Backdrop): Renders exact 297mm (1123px) A4 sheets, gaps,
 *   headers, and footers at absolute physical coordinates `k * (A4_HEIGHT_PX + PAGE_GAP_PX)`.
 *   Typing on Page 1 NEVER shifts Page 1's footer or Page 2's header by even 1px.
 * - Layer 2 (Editor Flow): Transparent ProseMirror editor positioned over the printable
 *   area, using lightweight transparent spacer decorations to jump across page gaps.
 */
export function PaginatedView({
  children,
  editor,
  pageInfo,
  onPageCountChange,
}: PaginatedViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [layoutAttrs, setLayoutAttrs] = useState<DocLayoutAttrs>(DEFAULT_LAYOUT_ATTRS);
  const onPageCountChangeRef = useRef(onPageCountChange);

  useEffect(() => {
    onPageCountChangeRef.current = onPageCountChange;
  }, [onPageCountChange]);

  const totalPages = Math.max(1, pageInfo?.total || 1);

  // Keep headers, footers, and margins synced with doc.attrs
  useEffect(() => {
    if (!editor) return;

    const syncAttrs = () => {
      if (editor.isDestroyed) return;
      const attrs = (editor.state.doc.attrs || {}) as {
        headerLeft?: string;
        headerRight?: string;
        footerLeft?: string;
        footerRight?: string;
        pageSetup?: PageSetupConfig;
      };
      setLayoutAttrs({
        headerLeft: attrs.headerLeft ?? "",
        headerRight: attrs.headerRight ?? "Academic Writing Coach",
        footerLeft: attrs.footerLeft ?? "Bản thảo nghiên cứu",
        footerRight: attrs.footerRight ?? "",
        pageSetup: resolvePageSetup(attrs.pageSetup),
      });
    };

    syncAttrs();
    editor.on("transaction", syncAttrs);
    return () => {
      editor.off("transaction", syncAttrs);
    };
  }, [editor]);

  // Track scroll position to update current page indicator based on fixed sheet positions
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const containerRect = container.getBoundingClientRect();
      const sheets = container.querySelectorAll<HTMLElement>(".a4-page-sheet");

      let currentScrolledPage = 1;
      for (const sheet of Array.from(sheets)) {
        const rect = sheet.getBoundingClientRect();
        if (rect.top <= containerRect.top + containerRect.height / 3) {
          const pageNum = parseInt(sheet.getAttribute("data-page-number") || "1", 10);
          currentScrolledPage = pageNum;
        }
      }

      currentScrolledPage = Math.min(Math.max(1, currentScrolledPage), totalPages);
      if (currentScrolledPage !== currentPage) {
        setCurrentPage(currentScrolledPage);
        onPageCountChangeRef.current?.(currentScrolledPage, totalPages);
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [totalPages, currentPage]);

  const padPx = getPagePaddingPx(layoutAttrs.pageSetup);
  const contentTopInsetPx = getContentTopInsetPx(layoutAttrs.pageSetup);
  const totalStackHeightPx =
    totalPages * A4_HEIGHT_PX + Math.max(0, totalPages - 1) * PAGE_GAP_PX;

  const stackStyle = {
    "--a4-margin-top": `${layoutAttrs.pageSetup.marginTop}mm`,
    "--a4-margin-bottom": `${layoutAttrs.pageSetup.marginBottom}mm`,
    "--a4-margin-left": `${layoutAttrs.pageSetup.marginLeft}mm`,
    "--a4-margin-right": `${layoutAttrs.pageSetup.marginRight}mm`,
    height: `${totalStackHeightPx}px`,
    minHeight: `${totalStackHeightPx}px`,
  } as React.CSSProperties;

  const editorFlowStyle: React.CSSProperties = {
    paddingTop: `${contentTopInsetPx}px`,
    paddingRight: `${padPx.right}px`,
    paddingBottom: `${padPx.bottom + FOOTER_HEIGHT_PX}px`,
    paddingLeft: `${padPx.left}px`,
  };

  return (
    <div
      ref={containerRef}
      className="a4-canvas-container flex-1 overflow-y-auto flex flex-col items-center py-6 px-4 bg-slate-100/60"
    >
      <div
        className="a4-document-canvas w-full flex flex-col items-center"
        onClick={(e) => {
          if (e.target === e.currentTarget && editor) {
            editor.commands.focus();
          }
        }}
      >
        <div className="a4-page-card a4-pages-stack" style={stackStyle}>
          {/* Layer 1: Fixed Physical A4 Sheets, Gaps, Headers & Footers (0px jitter) */}
          <div className="a4-page-backdrop-layer" aria-hidden="true">
            {Array.from({ length: totalPages }, (_, index) => {
              const pageNumber = index + 1;
              const sheetTop = getPageTopOffsetPx(index);
              const isLast = pageNumber === totalPages;

              return (
                <React.Fragment key={`sheet-${pageNumber}`}>
                  <div
                    className="a4-page-sheet"
                    data-page-number={pageNumber}
                    style={{
                      top: `${sheetTop}px`,
                      height: `${A4_HEIGHT_PX}px`,
                    }}
                  >
                    <div
                      className="page-break-header a4-sheet-header"
                      style={{
                        top: `${padPx.top}px`,
                        height: `${HEADER_HEIGHT_PX}px`,
                        paddingLeft: `${padPx.left}px`,
                        paddingRight: `${padPx.right}px`,
                      }}
                    >
                      <span className="page-break-header-left">{layoutAttrs.headerLeft}</span>
                      <span className="page-break-header-right">{layoutAttrs.headerRight}</span>
                    </div>

                    <div
                      className="page-break-footer a4-sheet-footer"
                      style={{
                        bottom: `${padPx.bottom}px`,
                        height: `${FOOTER_HEIGHT_PX}px`,
                        paddingLeft: `${padPx.left}px`,
                        paddingRight: `${padPx.right}px`,
                      }}
                    >
                      <span className="page-break-footer-left">{layoutAttrs.footerLeft}</span>
                      <span className="page-break-footer-right">
                        {layoutAttrs.footerRight || `Trang ${pageNumber} / ${totalPages}`}
                      </span>
                    </div>
                  </div>

                  {!isLast && (
                    <div
                      className="page-break-gap a4-sheet-gap"
                      style={{
                        top: `${sheetTop + A4_HEIGHT_PX}px`,
                        height: `${PAGE_GAP_PX}px`,
                        /* Keep gap aligned strictly between two A4 sheets */
                      }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Layer 2: Transparent ProseMirror Flow Layer */}
          <div className="a4-editor-flow-layer" style={editorFlowStyle} data-page-stride={PAGE_STRIDE_PX}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
