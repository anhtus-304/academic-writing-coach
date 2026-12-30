"use client";

import { Check, ExternalLink, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatAuthors, type LiteraturePaper } from "./types";

type PaperCardProps = {
  paper: LiteraturePaper;
  selected?: boolean;
  isSelecting?: boolean;
  onSelect: (paper: LiteraturePaper) => void;
};

export function PaperCard({ paper, selected = false, isSelecting = false, onSelect }: PaperCardProps) {
  return (
    <article className={cn("rounded-lg border bg-white p-3 shadow-none transition", selected ? "border-slate-900 bg-slate-50/50" : "border-slate-200")}>
      <div className="flex items-start gap-2">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
          <FileText className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold leading-5 text-slate-900">{paper.title}</h3>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">{formatAuthors(paper.authors)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
        {paper.year ? <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-700">{paper.year}</span> : null}
        {paper.source ? <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-700">{paper.source}</span> : null}
        {paper.publicationType ? <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-700">{paper.publicationType}</span> : null}
      </div>

      {paper.abstract ? <p className="mt-3 line-clamp-3 text-xs leading-5 text-slate-600">{paper.abstract}</p> : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        {paper.doi || paper.url ? (
          <a
            href={paper.url || `https://doi.org/${paper.doi}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] text-slate-600 hover:text-slate-900 hover:underline"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            {paper.doi || "Nguồn tài liệu"}
          </a>
        ) : <span />}
        <Button
          type="button"
          size="sm"
          disabled={isSelecting}
          variant={selected ? "secondary" : "outline"}
          onClick={() => onSelect(paper)}
          className={cn("rounded-md text-xs", selected ? "bg-slate-900 text-white hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100")}
        >
          {isSelecting ? (
            <div className="h-3.5 w-3.5 mr-1 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
          ) : selected ? (
            <Check className="h-3.5 w-3.5 mr-1" />
          ) : null}
          {selected ? "Đã lưu" : "Lưu vào bài"}
        </Button>
      </div>
    </article>
  );
}
