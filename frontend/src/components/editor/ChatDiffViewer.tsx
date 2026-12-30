"use client";

import React, { useState } from "react";
import {
  Check,
  X,
  Send,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ChatDiffViewerProps {
  originalText?: string;
  proposedText: string;
  trackedHtml?: string | null;
  targetSectionTitle?: string;
  onReplace: () => void;
  onReject: () => void;
  onRefinePrompt?: (prompt: string) => void;
  isRefining?: boolean;
  className?: string;
}

export function ChatDiffViewer({
  originalText = "",
  proposedText,
  trackedHtml,
  targetSectionTitle,
  onReplace,
  onReject,
  onRefinePrompt,
  isRefining = false,
  className,
}: ChatDiffViewerProps) {
  const [viewMode, setViewMode] = useState<"diff" | "preview" | "split">("diff");
  const [refineInput, setRefineInput] = useState("");

  const handleRefineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineInput.trim() || isRefining) return;
    onRefinePrompt?.(refineInput.trim());
    setRefineInput("");
  };

  return (
    <div
      className={cn(
        "rounded-md border border-slate-200 bg-white overflow-hidden flex flex-col my-2.5",
        className
      )}
    >
      {/* Header Bar */}
      <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900">
                Đề xuất viết mới từ AI
              </span>
              {targetSectionTitle && (
                <span className="text-[10px] bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded font-medium truncate max-w-[140px] border border-slate-200">
                  {targetSectionTitle}
                </span>
              )}
            </div>
            <span className="text-[10px] text-muted-foreground">
              Bước 1: Xem & đánh giá ở khung chat trước khi đưa ra editor
            </span>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center bg-slate-100 rounded-md p-0.5 text-[10.5px]">
          <button
            type="button"
            onClick={() => setViewMode("diff")}
            className={cn(
              "px-2 py-0.5 rounded-md transition font-medium",
              viewMode === "diff"
                ? "bg-white text-slate-900 border border-slate-200 font-semibold"
                : "text-slate-500 hover:text-slate-900"
            )}
            title="Xem so sánh gạch đỏ / xanh"
          >
            Diff
          </button>
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={cn(
              "px-2 py-0.5 rounded-md transition font-medium",
              viewMode === "preview"
                ? "bg-white text-slate-900 border border-slate-200 font-semibold"
                : "text-slate-500 hover:text-slate-900"
            )}
            title="Chỉ xem văn bản mới"
          >
            Mới
          </button>
          {originalText && (
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={cn(
                "px-2 py-0.5 rounded-md transition font-medium",
                viewMode === "split"
                  ? "bg-white text-slate-900 border border-slate-200 font-semibold"
                  : "text-slate-500 hover:text-slate-900"
              )}
              title="Chia 2 cột so sánh"
            >
              2 Cột
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="p-3 text-xs leading-relaxed max-h-64 overflow-y-auto bg-gray-50/40">
        {viewMode === "diff" && (
          <div>
            {trackedHtml ? (
              <div
                className="prose prose-sm max-w-none text-xs leading-relaxed [&_ins]:bg-emerald-100 [&_ins]:text-emerald-950 [&_ins]:no-underline [&_ins]:border-b-2 [&_ins]:border-emerald-500 [&_ins]:px-1 [&_ins]:rounded-xs [&_del]:bg-red-100 [&_del]:text-red-900 [&_del]:line-through [&_del]:px-1 [&_del]:rounded-xs [&_del]:opacity-75"
                dangerouslySetInnerHTML={{ __html: trackedHtml }}
              />
            ) : originalText ? (
              <div className="space-y-2">
                <div className="p-2 rounded-lg bg-red-50/80 border border-red-200 text-red-900 text-[11px] line-through">
                  <span className="font-semibold block text-[10px] text-red-600 uppercase mb-0.5 no-underline">
                    Đoạn gốc ban đầu:
                  </span>
                  {originalText}
                </div>
                <div className="p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 text-emerald-950 text-xs font-normal">
                  <span className="font-semibold block text-[10px] text-emerald-600 uppercase mb-0.5">
                    Đề xuất mới từ AI:
                  </span>
                  {proposedText}
                </div>
              </div>
            ) : (
              <div
                className="prose prose-sm max-w-none text-xs"
                dangerouslySetInnerHTML={{ __html: proposedText }}
              />
            )}
          </div>
        )}

        {viewMode === "preview" && (
          <div
            className="prose prose-sm max-w-none text-xs text-gray-900"
            dangerouslySetInnerHTML={{ __html: proposedText }}
          />
        )}

        {viewMode === "split" && originalText && (
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 rounded-lg bg-red-50/70 border border-red-200/80">
              <span className="text-[10px] font-bold text-red-700 uppercase block mb-1">
                Bản gốc
              </span>
              <p className="text-gray-800 leading-relaxed">{originalText}</p>
            </div>
            <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
              <span className="text-[10px] font-bold text-emerald-700 uppercase block mb-1">
                AI đề xuất
              </span>
              <p className="text-gray-900 leading-relaxed font-medium">{proposedText}</p>
            </div>
          </div>
        )}
      </div>

      {/* Decision Action Buttons */}
      <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReject}
          className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 h-8 gap-1 rounded-md"
        >
          <X className="h-3.5 w-3.5" />
          <span>Reject All (✖)</span>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={onReplace}
          className="text-xs bg-slate-900 hover:bg-slate-800 text-white font-medium h-8 gap-1.5 rounded-md"
          title="Đẩy văn bản ra trang giấy Editor dưới dạng Inline Diff"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Replace (✔) Thay thế ra Editor</span>
        </Button>
      </div>

      {/* Refine prompt input inside chat */}
      {onRefinePrompt && (
        <form
          onSubmit={handleRefineSubmit}
          className="p-2 bg-slate-50 border-t border-slate-200 flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            value={refineInput}
            onChange={(e) => setRefineInput(e.target.value)}
            disabled={isRefining}
            placeholder="Chưa ưng? Nhập yêu cầu sửa tiếp tại đây (ví dụ: Viết ngắn hơn)..."
            className="flex-1 bg-white border border-slate-300 rounded-md px-2.5 py-1 text-[11px] placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:opacity-50"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isRefining || !refineInput.trim()}
            className="h-7 w-7 p-0 bg-slate-900 hover:bg-slate-800 text-white rounded-md shrink-0"
            title="Gửi lệnh chỉnh sửa tiếp"
          >
            {isRefining ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Send className="h-3 w-3" />
            )}
          </Button>
        </form>
      )}
    </div>
  );
}
