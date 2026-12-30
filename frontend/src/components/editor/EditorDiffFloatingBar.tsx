"use client";

import React from "react";
import { Check, X, GitPullRequest } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EditorDiffFloatingBarProps {
  pendingCount: number;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  className?: string;
}

export function EditorDiffFloatingBar({
  pendingCount,
  onAcceptAll,
  onRejectAll,
  className,
}: EditorDiffFloatingBarProps) {
  if (pendingCount <= 0) return null;

  return (
    <div
      className={cn(
        "sticky bottom-4 z-40 mx-auto flex items-center justify-between gap-3 sm:gap-6 rounded-md bg-white px-4 py-2.5 shadow-md border border-slate-300 text-xs transition-all duration-200 max-w-xl w-[92%]",
        className
      )}
    >
      {/* Left info badge */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white shrink-0">
          <GitPullRequest className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 truncate">
            <span>Duyệt thay đổi (Track Changes)</span>
            <span className="inline-flex items-center justify-center rounded-md bg-slate-100 text-slate-800 text-[11px] px-2 py-0.5 font-semibold">
              {pendingCount}
            </span>
          </div>
          <p className="text-[10.5px] text-slate-500 truncate hidden sm:block">
            Nhấp từng đoạn để duyệt hoặc quyết định toàn bộ bản thảo
          </p>
        </div>
      </div>

      {/* Right Action buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRejectAll}
          className="h-7 px-2.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 rounded-md transition"
          title="Bỏ qua toàn bộ nội dung mới và phục hồi nguyên văn bản gốc"
        >
          <X className="h-3.5 w-3.5 mr-1 text-red-500" />
          <span>Reject All (✖)</span>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={onAcceptAll}
          className="h-7 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md shadow-xs transition"
          title="Chấp nhận toàn bộ nội dung mới vào bản thảo chính thức"
        >
          <Check className="h-3.5 w-3.5 mr-1" />
          <span>Accept All (✔)</span>
        </Button>
      </div>
    </div>
  );
}
