import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/core";
import {
  getBlockOuterHeightPx,
  getCrossPageJumpPx,
  getPrintableHeightPx,
  resolvePageSetup,
  type PageSetupConfig,
} from "./measureUtils";
import { createPageBreakWidget } from "./pageBreakWidget";

export interface PaginationPluginState {
  decorations: DecorationSet;
  totalPages: number;
  currentPage: number;
}

export interface PaginationPluginOptions {
  onPageCountChange?: (current: number, total: number) => void;
}

interface PageBreakEntry {
  pos: number;
  spacerHeight: number;
  isManual: boolean;
  isInline: boolean;
  isTableRow?: boolean;
}

interface VisualLine {
  rawTop: number;
  rawBottom: number;
  pureTop: number;
  pureBottom: number;
}

export const paginationPluginKey = new PluginKey<PaginationPluginState>("paginationPlugin");

function syncPageSetupCssVars(editorDom: HTMLElement, pageSetup?: PageSetupConfig | null) {
  const resolved = resolvePageSetup(pageSetup);
  const stack = editorDom.closest(".a4-pages-stack") as HTMLElement | null;
  const target = stack || editorDom;
  target.style.setProperty("--a4-margin-top", `${resolved.marginTop}mm`);
  target.style.setProperty("--a4-margin-bottom", `${resolved.marginBottom}mm`);
  target.style.setProperty("--a4-margin-left", `${resolved.marginLeft}mm`);
  target.style.setProperty("--a4-margin-right", `${resolved.marginRight}mm`);
}

/**
 * Extracts pure visual line positions inside a textblock (<p>, heading),
 * subtracting any existing inline page-break spacer heights above each line.
 */
function measurePureVisualLines(el: HTMLElement): VisualLine[] {
  if (typeof document === "undefined" || typeof document.createRange !== "function") {
    return [];
  }

  const elRect = el.getBoundingClientRect();
  const existingSpacers = Array.from(
    el.querySelectorAll<HTMLElement>(".page-break-inline-spacer")
  ).map((s) => {
    const r = s.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });

  const spacerOffsetAbove = (rawTop: number): number => {
    let offset = 0;
    for (const s of existingSpacers) {
      if (s.top < rawTop - 1) {
        offset += s.height;
      }
    }
    return offset;
  };

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const rawRects: DOMRect[] = [];
  let current = walker.nextNode();
  while (current) {
    if (current.textContent && current.textContent.length > 0) {
      const range = document.createRange();
      range.selectNodeContents(current);
      const rects = range.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.height > 0 && r.width > 0) {
          rawRects.push(r);
        }
      }
    }
    current = walker.nextNode();
  }

  if (rawRects.length === 0) return [];

  // Sort top-to-bottom and merge rects that belong to the same visual line
  rawRects.sort((a, b) => a.top - b.top || a.left - b.left);
  const lines: VisualLine[] = [];

  for (const r of rawRects) {
    const prev = lines[lines.length - 1];
    if (prev && Math.abs(r.top - prev.rawTop) < 4) {
      prev.rawTop = Math.min(prev.rawTop, r.top);
      prev.rawBottom = Math.max(prev.rawBottom, r.bottom);
      const offset = spacerOffsetAbove(prev.rawTop);
      prev.pureTop = prev.rawTop - elRect.top - offset;
      prev.pureBottom = prev.rawBottom - elRect.top - offset;
    } else {
      const offset = spacerOffsetAbove(r.top);
      lines.push({
        rawTop: r.top,
        rawBottom: r.bottom,
        pureTop: r.top - elRect.top - offset,
        pureBottom: r.bottom - elRect.top - offset,
      });
    }
  }

  return lines;
}

/**
 * Computes pure outer height of a block by subtracting any existing virtual page-break
 * spacer heights inside it (inline spacers, block spacers, or table-row spacers).
 */
function getPureBlockHeightPx(el: HTMLElement): {
  outerHeight: number;
  marginTop: number;
  marginBottom: number;
} {
  const rect = el.getBoundingClientRect();
  if (rect.height === 0) {
    return { outerHeight: 0, marginTop: 0, marginBottom: 0 };
  }

  let spacersHeight = 0;
  el.querySelectorAll<HTMLElement>(".page-break-widget").forEach((s) => {
    spacersHeight += s.getBoundingClientRect().height;
  });

  let marginTop = 0;
  let marginBottom = 0;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const style = window.getComputedStyle(el);
    marginTop = parseFloat(style.marginTop) || 0;
    marginBottom = parseFloat(style.marginBottom) || 0;
  }

  const pureContentHeight = Math.max(0, rect.height - spacersHeight);
  return {
    outerHeight: pureContentHeight + marginTop + marginBottom,
    marginTop,
    marginBottom,
  };
}

function getVerticalBoxInsetsPx(el: HTMLElement): {
  top: number;
  bottom: number;
} {
  if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") {
    return { top: 0, bottom: 0 };
  }
  const style = window.getComputedStyle(el);
  const top =
    (parseFloat(style.marginTop) || 0) +
    (parseFloat(style.borderTopWidth) || 0) +
    (parseFloat(style.paddingTop) || 0);
  const bottom =
    (parseFloat(style.paddingBottom) || 0) +
    (parseFloat(style.borderBottomWidth) || 0) +
    (parseFloat(style.marginBottom) || 0);
  return { top, bottom };
}

export function createPaginationPlugin(
  _editor: Editor,
  options: PaginationPluginOptions = {}
): Plugin {
  let isMeasuring = false;
  let rafId: number | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let lastSignature = "";
  let fontsReadyCancelled = false;

  return new Plugin<PaginationPluginState>({
    key: paginationPluginKey,

    state: {
      init(): PaginationPluginState {
        return {
          decorations: DecorationSet.empty,
          totalPages: 1,
          currentPage: 1,
        };
      },

      apply(tr, pluginState): PaginationPluginState {
        const meta = tr.getMeta(paginationPluginKey);
        if (meta) {
          return {
            ...pluginState,
            ...meta,
          };
        }

        // Phase 1 (Sync): Map old decorations against changes in the document
        if (tr.docChanged && pluginState.decorations !== DecorationSet.empty) {
          const mappedDecorations = pluginState.decorations.map(tr.mapping, tr.doc);
          return {
            ...pluginState,
            decorations: mappedDecorations,
          };
        }

        return pluginState;
      },
    },

    props: {
      decorations(state: EditorState) {
        return paginationPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
      },
    },

    view(editorView: EditorView) {
      // Single-frame rAF scheduling (no 80ms debounce lag!)
      const scheduleRepaginate = () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        rafId = requestAnimationFrame(() => {
          rafId = null;
          recalculatePagination(editorView);
        });
      };

      const handleMediaLoad = () => {
        scheduleRepaginate();
      };

      const recalculatePagination = (view: EditorView) => {
        if (!view || !view.dom || isMeasuring) return;
        const dom = view.dom;
        if (!dom.isConnected) return;

        isMeasuring = true;

        try {
          const doc = view.state.doc;
          const docAttrs = doc.attrs as {
            pageSetup?: PageSetupConfig;
          };

          syncPageSetupCssVars(dom, docAttrs?.pageSetup);

          const printableHeight = getPrintableHeightPx(docAttrs?.pageSetup);
          const crossPageJump = getCrossPageJumpPx(docAttrs?.pageSetup);

          const editorBox = dom.getBoundingClientRect();
          if (editorBox.height === 0 || editorBox.width === 0) {
            return;
          }

          const breaks: PageBreakEntry[] = [];
          let usedHeight = 0;

          const getElementAtPos = (pos: number): HTMLElement | null => {
            const domNode = view.nodeDOM(pos);
            if (!domNode) return null;
            return (
              domNode instanceof HTMLElement ? domNode : (domNode as Node).parentElement
            ) as HTMLElement | null;
          };

          const paginateTextBlock = (
            node: Parameters<Parameters<typeof doc.forEach>[0]>[0],
            nodePos: number,
            el: HTMLElement
          ) => {
            const { outerHeight, marginTop, marginBottom } = getPureBlockHeightPx(el);
            if (outerHeight === 0) return;

            // Fast path: whole textblock fits on the current page
            if (usedHeight + outerHeight <= printableHeight) {
              usedHeight += outerHeight;
              return;
            }

            // If the block itself fits cleanly on a single page, push the whole block
            if (outerHeight <= printableHeight && nodePos > 0) {
              const remainingInPage = Math.max(0, printableHeight - usedHeight);
              breaks.push({
                pos: nodePos,
                spacerHeight: remainingInPage + crossPageJump,
                isManual: false,
                isInline: false,
              });
              usedHeight = outerHeight;
              return;
            }

            // Line-level splitting inside a tall paragraph/heading using pure visual lines
            const lines = measurePureVisualLines(el);
            if (lines.length === 0) {
              if (usedHeight > 0 && nodePos > 0) {
                breaks.push({
                  pos: nodePos,
                  spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                  isManual: false,
                  isInline: false,
                });
                usedHeight = outerHeight;
              } else {
                usedHeight += outerHeight;
              }
              return;
            }

            const elRect = el.getBoundingClientRect();
            let pageStartLineBoxTop = 0;
            let pageStartLineIdx = 0;
            let lastSplitPos = nodePos;
            let blockUsed = usedHeight + marginTop;

            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              const prevLine = i > 0 ? lines[i - 1] : null;
              const nextLine = i + 1 < lines.length ? lines[i + 1] : null;
              // Compute true CSS line-box bottom via midpoints between glyph boxes
              // (range.getClientRects() returns glyph boxes, excluding half-leading).
              const lineBoxBottom = nextLine
                ? (line.pureBottom + nextLine.pureTop) / 2
                : line.pureBottom +
                  (prevLine ? Math.max(0, (line.pureTop - prevLine.pureBottom) / 2) : 0);
              const bottomOnPage = blockUsed + (lineBoxBottom - pageStartLineBoxTop);

              if (bottomOnPage > printableHeight) {
                if (i === pageStartLineIdx && blockUsed > 0 && nodePos > 0) {
                  // First line of this block doesn't fit on current page -> break before block
                  breaks.push({
                    pos: nodePos,
                    spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                    isManual: false,
                    isInline: false,
                  });
                  blockUsed = marginTop;
                  usedHeight = 0;
                  continue;
                }

                if (i > pageStartLineIdx && prevLine) {
                  // CSS line-box boundary between prevLine and line lies at the midpoint
                  // between prevLine's glyph bottom and line's glyph top.
                  const lineBoundaryPureY = (prevLine.pureBottom + line.pureTop) / 2;
                  const usedBeforeBreak = blockUsed + (lineBoundaryPureY - pageStartLineBoxTop);
                  const splitResult = view.posAtCoords({
                    left: elRect.left + 4,
                    top: line.rawTop + 2,
                  });

                  if (
                    splitResult &&
                    splitResult.pos > lastSplitPos &&
                    splitResult.pos < nodePos + node.nodeSize - 1
                  ) {
                    const remainingInPage = Math.max(0, printableHeight - usedBeforeBreak);
                    breaks.push({
                      pos: splitResult.pos,
                      spacerHeight: Math.ceil(Math.max(0, remainingInPage + crossPageJump)),
                      isManual: false,
                      isInline: true,
                    });
                    lastSplitPos = splitResult.pos;
                    pageStartLineBoxTop = lineBoundaryPureY;
                    pageStartLineIdx = i;
                    blockUsed = 0;
                    usedHeight = 0;
                  }
                }
              }
            }

            const lastLine = lines[lines.length - 1];
            const lastHalfLeading =
              lines.length > 1
                ? Math.max(0, (lastLine.pureTop - lines[lines.length - 2].pureBottom) / 2)
                : Math.max(0, lastLine.pureTop);
            usedHeight =
              blockUsed +
              Math.max(0, lastLine.pureBottom + lastHalfLeading - pageStartLineBoxTop) +
              marginBottom;
          };

          const paginateNode = (
            node: Parameters<Parameters<typeof doc.forEach>[0]>[0],
            nodePos: number
          ) => {
            // Manual page break node forces a new page immediately
            if (node.type.name === "pageBreak") {
              if (nodePos > 0) {
                const remainingInPage = Math.max(0, printableHeight - usedHeight);
                breaks.push({
                  pos: nodePos,
                  spacerHeight: remainingInPage + crossPageJump,
                  isManual: true,
                  isInline: false,
                });
              }
              usedHeight = 0;
              return;
            }

            const el = getElementAtPos(nodePos);
            if (!el) return;

            const typeName = node.type.name;

            if (typeName === "paragraph" || typeName === "heading") {
              paginateTextBlock(node, nodePos, el);
              return;
            }

            // Tables: break before whole table if it fits on a single page;
            // otherwise paginate row-by-row with transparent <tr class="page-break-row-spacer">.
            if (typeName === "table") {
              const { outerHeight: tableHeight, marginTop, marginBottom } = getPureBlockHeightPx(el);
              if (tableHeight === 0) return;

              if (usedHeight + tableHeight <= printableHeight) {
                usedHeight += tableHeight;
                return;
              }

              if (tableHeight <= printableHeight && usedHeight > 0 && nodePos > 0) {
                breaks.push({
                  pos: nodePos,
                  spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                  isManual: false,
                  isInline: false,
                });
                usedHeight = tableHeight;
                return;
              }

              usedHeight += marginTop;
              let rowIndex = 0;
              node.forEach((rowNode, rowOffset) => {
                const rowPos = nodePos + 1 + rowOffset;
                const rowEl = getElementAtPos(rowPos);
                const rowHeight = rowEl ? rowEl.getBoundingClientRect().height : 0;
                if (rowHeight === 0) {
                  rowIndex++;
                  return;
                }

                if (usedHeight > 0 && usedHeight + rowHeight > printableHeight) {
                  if (rowIndex === 0 && nodePos > 0) {
                    breaks.push({
                      pos: nodePos,
                      spacerHeight: Math.max(0, printableHeight - usedHeight + marginTop) + crossPageJump,
                      isManual: false,
                      isInline: false,
                    });
                    usedHeight = marginTop + rowHeight;
                  } else {
                    breaks.push({
                      pos: rowPos,
                      spacerHeight: Math.ceil(Math.max(0, printableHeight - usedHeight) + crossPageJump),
                      isManual: false,
                      isInline: false,
                      isTableRow: true,
                    });
                    usedHeight = rowHeight;
                  }
                } else {
                  usedHeight += rowHeight;
                }
                rowIndex++;
              });
              usedHeight += marginBottom;
              return;
            }

            // Lists (bulletList / orderedList): split at <li> boundaries and recurse into tall <li>s
            if (typeName === "bulletList" || typeName === "orderedList") {
              const { outerHeight: listHeight } = getPureBlockHeightPx(el);
              if (listHeight === 0) return;

              if (usedHeight + listHeight <= printableHeight) {
                usedHeight += listHeight;
                return;
              }

              const insets = getVerticalBoxInsetsPx(el);
              usedHeight += insets.top;

              node.forEach((liNode, liOffset) => {
                const liPos = nodePos + 1 + liOffset;
                const liEl = getElementAtPos(liPos);
                if (!liEl) return;
                const { outerHeight: liHeight } = getPureBlockHeightPx(liEl);
                if (liHeight === 0) return;

                if (usedHeight + liHeight <= printableHeight) {
                  usedHeight += liHeight;
                } else if (liHeight <= printableHeight && usedHeight > 0 && liPos > 0) {
                  breaks.push({
                    pos: liPos,
                    spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                    isManual: false,
                    isInline: false,
                  });
                  usedHeight = liHeight;
                } else {
                  const liInsets = getVerticalBoxInsetsPx(liEl);
                  usedHeight += liInsets.top;
                  liNode.forEach((innerNode, innerOffset) => {
                    paginateNode(innerNode, liPos + 1 + innerOffset);
                  });
                  usedHeight += liInsets.bottom;
                }
              });

              usedHeight += insets.bottom;
              return;
            }

            // Blockquote: keep intact if it fits on one page; otherwise recurse into inner blocks
            if (typeName === "blockquote") {
              const { outerHeight: bqHeight } = getPureBlockHeightPx(el);
              if (bqHeight === 0) return;

              if (usedHeight + bqHeight <= printableHeight) {
                usedHeight += bqHeight;
                return;
              }

              if (bqHeight <= printableHeight && usedHeight > 0 && nodePos > 0) {
                breaks.push({
                  pos: nodePos,
                  spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                  isManual: false,
                  isInline: false,
                });
                usedHeight = bqHeight;
                return;
              }

              const insets = getVerticalBoxInsetsPx(el);
              usedHeight += insets.top;
              node.forEach((innerNode, innerOffset) => {
                paginateNode(innerNode, nodePos + 1 + innerOffset);
              });
              usedHeight += insets.bottom;
              return;
            }

            // Other atomic blocks
            const blockHeight = getBlockOuterHeightPx(el);
            if (blockHeight === 0) return;

            if (usedHeight > 0 && usedHeight + blockHeight > printableHeight && nodePos > 0) {
              breaks.push({
                pos: nodePos,
                spacerHeight: Math.max(0, printableHeight - usedHeight) + crossPageJump,
                isManual: false,
                isInline: false,
              });
              usedHeight = blockHeight;
            } else {
              usedHeight += blockHeight;
            }
          };

          doc.forEach((childNode, offset) => {
            paginateNode(childNode, offset);
          });

          const extraPagesForTallBlock =
            usedHeight > printableHeight
              ? Math.ceil(usedHeight / printableHeight) - 1
              : 0;
          const totalPages = Math.max(1, breaks.length + 1 + extraPagesForTallBlock);

          const resolvedSetup = resolvePageSetup(docAttrs?.pageSetup);
          const signature = JSON.stringify({
            breaks: breaks.map((b) => [
              b.pos,
              Math.round(b.spacerHeight),
              b.isManual ? 1 : 0,
              b.isInline ? 1 : 0,
              b.isTableRow ? 1 : 0,
            ]),
            totalPages,
            setup: resolvedSetup,
          });

          // Guard against redundant dispatches / ResizeObserver feedback loops
          if (signature === lastSignature) {
            return;
          }
          lastSignature = signature;

          // Update heights in-place on existing spacer DOM nodes when possible
          // so ProseMirror reuses them smoothly without destroying/remounting.
          const widgets: Decoration[] = breaks.map((brk, index) => {
            const pageNumber = index + 1;
            const spacer = Math.max(0, Math.round(brk.spacerHeight));
            const existingEl = dom.querySelector<HTMLElement>(
              `.page-break-widget[data-page-number="${pageNumber}"]`
            );
            if (existingEl) {
              existingEl.style.height = `${spacer}px`;
              if (brk.isTableRow && existingEl.firstElementChild instanceof HTMLElement) {
                existingEl.firstElementChild.style.height = `${spacer}px`;
              }
            }

            return Decoration.widget(
              brk.pos,
              () =>
                createPageBreakWidget({
                  pageNumber,
                  spacerHeight: spacer,
                  isInline: brk.isInline,
                  isTableRow: brk.isTableRow,
                }),
              {
                side: -1,
                key: `page-break-${pageNumber}-${
                  brk.isTableRow ? "row" : brk.isInline ? "inline" : "block"
                }`,
              }
            );
          });

          const newDecoSet = DecorationSet.create(doc, widgets);

          // Phase 2 Dispatch: send metadata transaction with addToHistory: false
          const currentState = paginationPluginKey.getState(view.state);
          const nextCurrentPage = Math.min(currentState?.currentPage ?? 1, totalPages);

          const tr = view.state.tr.setMeta(paginationPluginKey, {
            decorations: newDecoSet,
            totalPages,
            currentPage: nextCurrentPage,
          });
          tr.setMeta("addToHistory", false);
          view.dispatch(tr);

          options.onPageCountChange?.(nextCurrentPage, totalPages);
        } catch (err) {
          console.warn("Pagination computation error:", err);
        } finally {
          isMeasuring = false;
        }
      };

      // Initial measurement after mount
      scheduleRepaginate();

      // Re-measure once web fonts finish loading so line heights are accurate
      if (typeof document !== "undefined" && document.fonts?.ready) {
        document.fonts.ready
          .then(() => {
            if (!fontsReadyCancelled && editorView.dom?.isConnected) {
              scheduleRepaginate();
            }
          })
          .catch(() => {
            // Ignore font loading errors
          });
      }

      // Listen for image load events inside the editor (capture phase)
      editorView.dom.addEventListener("load", handleMediaLoad, true);

      // Observe width/container resize on the editor wrapper
      if (typeof ResizeObserver !== "undefined" && editorView.dom) {
        resizeObserver = new ResizeObserver(() => {
          scheduleRepaginate();
        });
        resizeObserver.observe(editorView.dom);
      }

      return {
        update(view, prevState) {
          const docChanged = !prevState.doc.eq(view.state.doc);
          const attrsChanged =
            JSON.stringify(prevState.doc.attrs) !== JSON.stringify(view.state.doc.attrs);
          if (docChanged || attrsChanged) {
            scheduleRepaginate();
          }
        },

        destroy() {
          fontsReadyCancelled = true;
          editorView.dom?.removeEventListener("load", handleMediaLoad, true);
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
          }
        },
      };
    },
  });
}
