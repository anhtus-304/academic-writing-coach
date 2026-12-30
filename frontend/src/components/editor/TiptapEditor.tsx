"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";

// Tiptap Extensions bổ sung theo yêu cầu học thuật
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { FontFamily } from "@tiptap/extension-font-family";
import { FontSize } from "./extensions/FontSize";

import { Extension, Mark, type JSONContent } from "@tiptap/core";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import "@/styles/editor.css";
import { EditorToolbar } from "./EditorToolbar";
import { AIBubbleMenu } from "./AIBubbleMenu";
import { PaginatedView } from "./PaginatedView";
import { AcademicDocument } from "./extensions/AcademicDocument";
import { NodeId } from "./extensions/NodeId";
import { PageBreak } from "./extensions/PageBreak";
import {
  CitationHighlightExtension,
  citationHighlightPluginKey,
} from "./extensions/CitationHighlightPlugin";
import { createPaginationPlugin } from "./pagination/PaginationPlugin";
import { normalizeDocumentToFlat } from "@/lib/document-model";
import { extractHeadingsFromDoc, type HeadingItem } from "@/lib/semantic-tree";
import { EditorDiffFloatingBar } from "./EditorDiffFloatingBar";

// Marks cho Inline Diff / Track Changes
export const DiffIns = Mark.create({
  name: "diffIns",
  inclusive: false,
  parseHTML() {
    return [
      {
        tag: "ins",
        getAttrs: (element) => {
          if (typeof element === "string") return {};
          return {
            class: element.getAttribute("class") || "diff-ins",
            "data-op-id": element.getAttribute("data-op-id"),
          };
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["ins", HTMLAttributes, 0];
  },
});

export const DiffDel = Mark.create({
  name: "diffDel",
  inclusive: false,
  parseHTML() {
    return [
      {
        tag: "del",
        getAttrs: (element) => {
          if (typeof element === "string") return {};
          return {
            class: element.getAttribute("class") || "diff-del",
            "data-op-id": element.getAttribute("data-op-id"),
          };
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["del", HTMLAttributes, 0];
  },
});

// Whitelist an toàn cho style bảng (giữ tương thích ngược nhưng chặn CSS nguy hiểm/phá layout)
const ALLOWED_TABLE_STYLE_PROPS = new Set([
  "width",
  "min-width",
  "max-width",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-collapse",
  "border-color",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "text-align",
  "vertical-align",
  "background-color",
  "color",
  "font-weight",
  "font-style",
  "font-size",
]);

function sanitizeTableStyle(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const safeParts: string[] = [];
  for (const part of raw.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!ALLOWED_TABLE_STYLE_PROPS.has(prop)) continue;
    if (/url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
    if (val) safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.length > 0 ? safeParts.join("; ") : null;
}

// Mở rộng Table để hỗ trợ class và inline style an toàn cho Mục Lục & Bảng học thuật
const CustomTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      class: {
        default: null,
        parseHTML: (element) => element.getAttribute("class"),
        renderHTML: (attributes) => {
          if (!attributes.class) return {};
          return { class: attributes.class };
        },
      },
      style: {
        default: null,
        parseHTML: (element) => sanitizeTableStyle(element.getAttribute("style")),
        renderHTML: (attributes) => {
          const safe = sanitizeTableStyle(attributes.style);
          if (!safe) return {};
          return { style: safe };
        },
      },
    };
  },
}).configure({
  resizable: true,
});

const CustomTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      style: {
        default: null,
        parseHTML: (element) => sanitizeTableStyle(element.getAttribute("style")),
        renderHTML: (attributes) => {
          const safe = sanitizeTableStyle(attributes.style);
          if (!safe) return {};
          return { style: safe };
        },
      },
    };
  },
});

const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      style: {
        default: null,
        parseHTML: (element) => sanitizeTableStyle(element.getAttribute("style")),
        renderHTML: (attributes) => {
          const safe = sanitizeTableStyle(attributes.style);
          if (!safe) return {};
          return { style: safe };
        },
      },
    };
  },
});

type TiptapEditorProps = {
  value?: string;
  initialDocument?: JSONContent | null;
  onChange?: (content: string) => void;
  onDocumentChange?: (document: JSONContent, html: string) => void;
  placeholder?: string;
  className?: string;
  editable?: boolean;
  onAskAI?: (selectedText: string) => void;
  insertReferenceHtml?: string | null;
  onReferenceInserted?: () => void;
  scrollToHeadingText?: string | null;
  onInsertToc?: () => void;
  highlightedSentences?: string[];
  citationSuggestion?: { originalText: string; suggestedText: string } | null;
  onCitationSuggestionApplied?: () => void;
  documentTitle?: string;
  onHeadingsChange?: (headings: HeadingItem[]) => void;
  onPendingDiffCountChange?: (count: number) => void;
  hideToolbar?: boolean;
  onEditorReady?: (editor: Editor | null) => void;
  onPageInfoChange?: (pageInfo: { current: number; total: number }) => void;
};

// AcademicDocument replaces the old PageDocument schema (flat block+ structure)
// The AcademicDocument extension is imported above and provides header/footer attrs.

export function TiptapEditor({
  value = "",
  initialDocument = null,
  onChange,
  onDocumentChange,
  placeholder = "Bắt đầu viết nội dung nghiên cứu...",
  className,
  editable = true,
  onAskAI,
  insertReferenceHtml,
  onReferenceInserted,
  scrollToHeadingText,
  onInsertToc,
  highlightedSentences = [],
  citationSuggestion,
  onCitationSuggestionApplied,
  documentTitle,
  onHeadingsChange,
  onPendingDiffCountChange,
  hideToolbar = false,
  onEditorReady,
  onPageInfoChange,
}: TiptapEditorProps) {
  const highlightedKey = useRef("");
  const lastEmittedJSONRef = useRef<string | null>(null);
  const lastEmittedHTMLRef = useRef<string | null>(null);
  const lastSyncedDocRef = useRef<JSONContent | null>(null);
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 1 });
  const [pendingDiffCount, setPendingDiffCount] = useState(0);

  const syncHeadingsAndDiffs = useCallback((ed: any) => {
    if (!ed || !ed.state) return;
    try {
      const headings = extractHeadingsFromDoc(ed.state.doc);
      onHeadingsChange?.(headings);

      let diffs = 0;
      let inDiff = false;
      ed.state.doc.descendants((node: any) => {
        if (node.isText) {
          const hasDiff = node.marks?.some(
            (m: any) => m.type.name === "diffIns" || m.type.name === "diffDel"
          );
          if (hasDiff && !inDiff) {
            diffs++;
            inDiff = true;
          } else if (!hasDiff) {
            inDiff = false;
          }
        } else {
          inDiff = false;
        }
      });
      setPendingDiffCount(diffs);
      onPendingDiffCountChange?.(diffs);
    } catch (err) {
      console.warn("Failed to sync headings or diff count:", err);
    }
  }, [onHeadingsChange, onPendingDiffCountChange]);

  const handlePageCountChange = useCallback((current: number, total: number) => {
    setPageInfo((prev) => {
      if (prev.current === current && prev.total === total) return prev;
      return { current, total };
    });
  }, []);

  const initialContent = initialDocument
    ? normalizeDocumentToFlat(initialDocument)
    : value?.trim() ?? "<p></p>";

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      AcademicDocument,
      StarterKit.configure({
        document: false,
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      // PageNode removed (single-instance pagination)
      PageBreak,
      CitationHighlightExtension,
      NodeId,
      CustomTable,
      TableRow,
      CustomTableHeader,
      CustomTableCell,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TextStyle,
      FontFamily,
      FontSize,
      Highlight.configure({ multicolor: true }),
      DiffIns,
      DiffDel,
      Extension.create({
        name: "paginationPluginExtension",
        addProseMirrorPlugins() {
          return [
            createPaginationPlugin(this.editor, {
              onPageCountChange: handlePageCountChange,
            }),
          ];
        },
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: cn(
          "tiptap-editor min-h-[350px] w-full bg-transparent text-sm leading-relaxed text-gray-900 focus:outline-none",
          className
        ),
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      const json = editor.getJSON();
      lastEmittedJSONRef.current = JSON.stringify(normalizeDocumentToFlat(json));
      lastEmittedHTMLRef.current = html;
      onChange?.(html);
      onDocumentChange?.(json, html);
      syncHeadingsAndDiffs(editor);
    },
  });

  useEffect(() => {
    onEditorReady?.(editor ?? null);
  }, [editor, onEditorReady]);

  useEffect(() => {
    onPageInfoChange?.(pageInfo);
  }, [pageInfo, onPageInfoChange]);

  const handleAcceptAllDiffs = useCallback(() => {
    if (!editor) return;
    const { state, view } = editor;
    let tr = state.tr;
    const delRanges: { from: number; to: number }[] = [];

    state.doc.descendants((node, pos) => {
      if (node.isText && node.marks.some((m) => m.type.name === "diffDel")) {
        delRanges.push({ from: pos, to: pos + node.nodeSize });
      }
    });

    for (let i = delRanges.length - 1; i >= 0; i--) {
      tr = tr.delete(delRanges[i].from, delRanges[i].to);
    }

    const diffInsType = state.schema.marks.diffIns;
    if (diffInsType) {
      tr = tr.removeMark(0, tr.doc.content.size, diffInsType);
    }

    view.dispatch(tr);
    setPendingDiffCount(0);
    onPendingDiffCountChange?.(0);
  }, [editor, onPendingDiffCountChange]);

  const handleRejectAllDiffs = useCallback(() => {
    if (!editor) return;
    const { state, view } = editor;
    let tr = state.tr;
    const insRanges: { from: number; to: number }[] = [];

    state.doc.descendants((node, pos) => {
      if (node.isText && node.marks.some((m) => m.type.name === "diffIns")) {
        insRanges.push({ from: pos, to: pos + node.nodeSize });
      }
    });

    for (let i = insRanges.length - 1; i >= 0; i--) {
      tr = tr.delete(insRanges[i].from, insRanges[i].to);
    }

    const diffDelType = state.schema.marks.diffDel;
    if (diffDelType) {
      tr = tr.removeMark(0, tr.doc.content.size, diffDelType);
    }

    view.dispatch(tr);
    setPendingDiffCount(0);
    onPendingDiffCountChange?.(0);
  }, [editor, onPendingDiffCountChange]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    if (initialDocument) {
      if (lastSyncedDocRef.current === initialDocument) {
        return;
      }
      lastSyncedDocRef.current = initialDocument;

      const normalized = normalizeDocumentToFlat(initialDocument);
      const normalizedStr = JSON.stringify(normalized);
      if (lastEmittedJSONRef.current === normalizedStr) {
        return;
      }
      const currentJSON = editor.getJSON();
      if (normalizedStr !== JSON.stringify(currentJSON)) {
        queueMicrotask(() => {
          if (!editor.isDestroyed) {
            editor.commands.setContent(normalized, { emitUpdate: false });
            syncHeadingsAndDiffs(editor);
          }
        });
      } else {
        queueMicrotask(() => {
          if (!editor.isDestroyed) {
            syncHeadingsAndDiffs(editor);
          }
        });
      }
      return;
    }

    if (value && lastEmittedHTMLRef.current === value) {
      return;
    }
    const currentHtml = editor.getHTML();
    if (value && value !== currentHtml) {
      queueMicrotask(() => {
        if (!editor.isDestroyed) {
          editor.commands.setContent(value, { emitUpdate: false });
          syncHeadingsAndDiffs(editor);
        }
      });
    } else {
      queueMicrotask(() => {
        if (!editor.isDestroyed) {
          syncHeadingsAndDiffs(editor);
        }
      });
    }
  }, [editor, value, initialDocument, syncHeadingsAndDiffs]);

  useEffect(() => {
    if (!editor || !insertReferenceHtml) {
      return;
    }

    editor.chain().focus().insertContent(insertReferenceHtml).run();
    onReferenceInserted?.();
  }, [editor, insertReferenceHtml, onReferenceInserted]);

  // Cuộn đến tiêu đề tương ứng khi người dùng click vào một mục trong Dàn ý (tìm đúng heading node qua doc state)
  useEffect(() => {
    if (!editor || !scrollToHeadingText) return;

    const normalizedTarget = scrollToHeadingText.toLowerCase().trim();
    if (!normalizedTarget) return;

    let targetPos: number | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (targetPos !== null) return false;
      if (node.type.name === "heading") {
        const text = node.textContent.toLowerCase().trim();
        if (text && (text.includes(normalizedTarget) || normalizedTarget.includes(text))) {
          targetPos = pos;
          return false;
        }
      }
      return true;
    });

    if (targetPos === null) return;
    const domNode = editor.view.nodeDOM(targetPos);
    const el = domNode instanceof HTMLElement ? domNode : null;
    if (!el) return;

    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("bg-slate-200", "transition-colors", "duration-300");
    const timer = setTimeout(() => {
      el.classList.remove("bg-slate-200");
    }, 1800);
    return () => clearTimeout(timer);
  }, [editor, scrollToHeadingText]);

  // FE 2: Tô màu tạm các đoạn văn được Citation Agent cảnh báo "Thiếu nguồn" bằng Inline Decoration (không sửa doc, không cướp selection)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;

    const sentences = highlightedSentences.filter(Boolean);
    const key = sentences.join("\u0000");
    if (key === highlightedKey.current) {
      return;
    }
    highlightedKey.current = key;

    const tr = editor.state.tr
      .setMeta(citationHighlightPluginKey, { sentences })
      .setMeta("addToHistory", false);
    editor.view.dispatch(tr);
  }, [editor, highlightedSentences]);

  // FE 2: Nút "Chấp nhận gợi ý AI" tự động thay thế văn bản trong Tiptap (tìm range trước, mutate sau)
  useEffect(() => {
    if (!editor || !citationSuggestion?.originalText || !citationSuggestion.suggestedText) {
      return;
    }

    let matchRange: { from: number; to: number } | null = null;
    editor.state.doc.descendants((node, position) => {
      if (matchRange) return false;
      if (!node.isText || !node.text) return true;
      const start = node.text.indexOf(citationSuggestion.originalText);
      if (start < 0) return true;
      matchRange = {
        from: position + start,
        to: position + start + citationSuggestion.originalText.length,
      };
      return false;
    });

    if (matchRange) {
      editor.commands.insertContentAt(matchRange, citationSuggestion.suggestedText);
    }
    onCitationSuggestionApplied?.();
  }, [editor, citationSuggestion, onCitationSuggestionApplied]);

  return (
    <div className="relative flex flex-col flex-1 min-h-0 h-full w-full bg-slate-100/70 overflow-hidden">
      {editor ? (
        <BubbleMenu
          editor={editor}
          shouldShow={({ editor }) => editor.state.selection.from !== editor.state.selection.to}
          className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-xl z-30"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("h-7 px-2 text-xs rounded-md", editor.isActive("bold") ? "bg-slate-900 text-white font-semibold" : "text-slate-700 hover:bg-slate-100")}
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Bold"
          >
            Bold
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("h-7 px-2 text-xs rounded-md", editor.isActive("italic") ? "bg-slate-900 text-white font-semibold" : "text-slate-700 hover:bg-slate-100")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Italic"
          >
            Italic
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("h-7 px-2 text-xs rounded-md", editor.isActive("underline") ? "bg-slate-900 text-white font-semibold" : "text-slate-700 hover:bg-slate-100")}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            aria-label="Underline"
          >
            Underline
          </Button>

          {(editor.isActive("diffIns") || editor.isActive("diffDel")) && (
            <div className="flex items-center gap-1 border-l border-gray-200 pl-1 ml-1">
              <Button
                type="button"
                size="sm"
                className="h-6 px-2 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-md gap-1"
                onClick={() => {
                  if (editor.isActive("diffIns")) {
                    editor.chain().focus().extendMarkRange("diffIns").unsetMark("diffIns").run();
                  } else if (editor.isActive("diffDel")) {
                    editor.chain().focus().extendMarkRange("diffDel").deleteSelection().run();
                  }
                }}
                title="Chấp nhận thay đổi này vào bài viết"
              >
                <Check className="h-3 w-3" />
                <span>Giữ lại</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700 rounded-md gap-1"
                onClick={() => {
                  if (editor.isActive("diffIns")) {
                    editor.chain().focus().extendMarkRange("diffIns").deleteSelection().run();
                  } else if (editor.isActive("diffDel")) {
                    editor.chain().focus().extendMarkRange("diffDel").unsetMark("diffDel").run();
                  }
                }}
                title="Bỏ qua thay đổi này"
              >
                <X className="h-3 w-3" />
                <span>Bỏ qua</span>
              </Button>
            </div>
          )}

          <AIBubbleMenu
            onAskAI={() => {
              const text = editor.state.doc.textBetween(
                editor.state.selection.from,
                editor.state.selection.to
              );
              onAskAI?.(text.trim());
            }}
          />
        </BubbleMenu>
      ) : null}

      {/* Row 2: Sticky Google Docs-style Formatting Toolbar */}
      {!hideToolbar && (
        <div className="sticky top-0 z-20 w-full border-b border-gray-200 bg-white shadow-2xs shrink-0">
          <EditorToolbar
            editor={editor}
            onInsertToc={onInsertToc}
            pageInfo={pageInfo}
          />
        </div>
      )}

      {/* Scrollable Canvas for A4 Page (Google Docs-Style Paginated View) */}
      <PaginatedView
        documentTitle={documentTitle}
        editor={editor}
        pageInfo={pageInfo}
        onPageCountChange={handlePageCountChange}
      >
        <EditorContent editor={editor} className="prose prose-neutral max-w-none" />
      </PaginatedView>

      {/* Floating Diff Review Bar fixed at bottom of Editor */}
      <EditorDiffFloatingBar
        pendingCount={pendingDiffCount}
        onAcceptAll={handleAcceptAllDiffs}
        onRejectAll={handleRejectAllDiffs}
      />
    </div>
  );
}

export default TiptapEditor;
