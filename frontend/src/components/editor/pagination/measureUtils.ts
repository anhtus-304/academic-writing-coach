/**
 * Utilities for calculating page dimensions and layout measurements
 * conforming to A4 specifications and Decree 30/2020/NĐ-CP.
 * Single source of truth shared between Fixed Page Backdrop Layer & PaginationPlugin.
 */

export interface PageSetupConfig {
  size?: string;
  marginTop?: number; // mm
  marginBottom?: number; // mm
  marginLeft?: number; // mm
  marginRight?: number; // mm
}

export const DEFAULT_PAGE_SETUP: Required<PageSetupConfig> = {
  size: "A4",
  marginTop: 20,
  marginBottom: 20,
  marginLeft: 30,
  marginRight: 20,
};

export const MM_TO_PX_RATIO = 96 / 25.4; // ~3.7795 px per mm at 96 DPI

export const HEADER_RESERVED_MM = 12;
export const FOOTER_RESERVED_MM = 12;

export function mmToPx(mm: number): number {
  return mm * MM_TO_PX_RATIO;
}

export function pxToMm(px: number): number {
  return px / MM_TO_PX_RATIO;
}

/**
 * Standard A4 dimensions in pixels at 96 DPI.
 * Width: 210mm (~794px), Height: 297mm (~1123px)
 */
export const A4_WIDTH_PX = Math.round(mmToPx(210));
export const A4_HEIGHT_PX = Math.round(mmToPx(297)); // 1123px

/**
 * Visual gap between two consecutive A4 sheets.
 */
export const PAGE_GAP_PX = 28;

/**
 * Vertical stride from the top of sheet k to the top of sheet k+1.
 */
export const PAGE_STRIDE_PX = A4_HEIGHT_PX + PAGE_GAP_PX; // 1151px

/**
 * Fixed header and footer band heights inside each A4 sheet.
 */
export const HEADER_HEIGHT_PX = Math.round(mmToPx(HEADER_RESERVED_MM)); // 45px
export const FOOTER_HEIGHT_PX = Math.round(mmToPx(FOOTER_RESERVED_MM)); // 45px

/**
 * Resolves a partial PageSetupConfig with A4 Decree 30/2020 defaults.
 */
export function resolvePageSetup(config?: PageSetupConfig | null): Required<PageSetupConfig> {
  return {
    size: config?.size ?? DEFAULT_PAGE_SETUP.size,
    marginTop: config?.marginTop ?? DEFAULT_PAGE_SETUP.marginTop,
    marginBottom: config?.marginBottom ?? DEFAULT_PAGE_SETUP.marginBottom,
    marginLeft: config?.marginLeft ?? DEFAULT_PAGE_SETUP.marginLeft,
    marginRight: config?.marginRight ?? DEFAULT_PAGE_SETUP.marginRight,
  };
}

/**
 * Returns page padding values in pixels from a PageSetupConfig.
 */
export function getPagePaddingPx(config?: PageSetupConfig | null): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  const resolved = resolvePageSetup(config);
  return {
    top: Math.round(mmToPx(resolved.marginTop)),
    bottom: Math.round(mmToPx(resolved.marginBottom)),
    left: Math.round(mmToPx(resolved.marginLeft)),
    right: Math.round(mmToPx(resolved.marginRight)),
  };
}

/**
 * Top offset of sheet `pageIndex` (0-indexed) inside the pages stack.
 */
export function getPageTopOffsetPx(pageIndex: number): number {
  return pageIndex * PAGE_STRIDE_PX;
}

/**
 * Vertical offset from the top of an A4 sheet to the start of its editable content area.
 */
export function getContentTopInsetPx(config?: PageSetupConfig | null): number {
  const pad = getPagePaddingPx(config);
  return pad.top + HEADER_HEIGHT_PX;
}

/**
 * Vertical jump required to skip from the end of page k's printable area
 * over Footer + MarginBottom + Gap + MarginTop + Header to page k+1's printable area.
 */
export function getCrossPageJumpPx(config?: PageSetupConfig | null): number {
  const pad = getPagePaddingPx(config);
  return FOOTER_HEIGHT_PX + pad.bottom + PAGE_GAP_PX + pad.top + HEADER_HEIGHT_PX;
}

/**
 * Computes usable printable content height for an A4 page,
 * exactly matching the space between Layer 1's Header and Footer bands.
 */
export function getPrintableHeightPx(config: PageSetupConfig = DEFAULT_PAGE_SETUP): number {
  const pad = getPagePaddingPx(config);
  const usableHeight = A4_HEIGHT_PX - (pad.top + HEADER_HEIGHT_PX + FOOTER_HEIGHT_PX + pad.bottom);
  return Math.max(usableHeight, 400);
}

/**
 * Measures a block element's outer height including vertical margins.
 * Completely independent of any virtual page-break spacers elsewhere in the DOM.
 */
export function getBlockOuterHeightPx(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  if (rect.height === 0) return 0;

  if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") {
    return rect.height;
  }

  const style = window.getComputedStyle(el);
  const marginTop = parseFloat(style.marginTop) || 0;
  const marginBottom = parseFloat(style.marginBottom) || 0;
  return rect.height + marginTop + marginBottom;
}
