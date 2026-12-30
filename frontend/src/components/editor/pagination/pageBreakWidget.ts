/**
 * Creates a lightweight transparent spacer widget (Decoration.widget) used in Layer 2
 * to push overflowing content across the fixed physical Footer + Gap + Header zone of Layer 1.
 *
 * - Block-boundary breaks render a `<div>` (`page-break-spacer-only`).
 * - Line-level breaks inside a tall `<p>` / `<h1>-<h3>` render a `<span>`
 *   (`page-break-inline-spacer`) with `display: block` so the DOM stays valid HTML.
 * - Row-level breaks inside a tall `<table>` render a `<tr>` (`page-break-row-spacer`)
 *   with a borderless transparent `<td colspan="999">` so browsers never foster-parent it.
 */

export interface PageBreakWidgetOptions {
  pageNumber: number; // Previous page number (1-indexed)
  spacerHeight: number; // Remaining height on previous page + cross-page jump height
  isInline?: boolean; // True when placed inside a textblock (<p>, heading)
  isTableRow?: boolean; // True when placed between <tr> elements inside a <table>
}

export function createPageBreakWidget(options: PageBreakWidgetOptions): HTMLElement {
  const { pageNumber, spacerHeight, isInline = false, isTableRow = false } = options;
  const heightPx = `${Math.max(0, Math.round(spacerHeight))}px`;

  if (isTableRow) {
    const tr = document.createElement("tr");
    tr.className = "page-break-widget page-break-row-spacer";
    tr.setAttribute("contenteditable", "false");
    tr.setAttribute("data-page-break", "true");
    tr.setAttribute("data-page-number", String(pageNumber));
    tr.style.height = heightPx;
    tr.style.border = "none";
    tr.style.background = "transparent";
    tr.style.pointerEvents = "none";
    tr.style.userSelect = "none";

    const td = document.createElement("td");
    td.setAttribute("colspan", "999");
    td.style.height = heightPx;
    td.style.padding = "0";
    td.style.margin = "0";
    td.style.border = "none";
    td.style.background = "transparent";
    td.style.lineHeight = "0";
    td.style.fontSize = "0";
    td.style.pointerEvents = "none";

    tr.appendChild(td);
    return tr;
  }

  const spacer = document.createElement(isInline ? "span" : "div");
  spacer.className = isInline
    ? "page-break-widget page-break-inline-spacer"
    : "page-break-widget page-break-spacer-only";
  spacer.setAttribute("contenteditable", "false");
  spacer.setAttribute("data-page-break", "true");
  spacer.setAttribute("data-page-number", String(pageNumber));
  spacer.style.height = heightPx;

  return spacer;
}
