"use client";

import React, { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Search,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import type { HeadingItem } from "@/lib/semantic-tree";
import { cn } from "@/lib/utils";

interface TableOfContentsPanelProps {
  headings: HeadingItem[];
  onHeadingClick?: (heading: HeadingItem) => void;
  className?: string;
}

export function TableOfContentsPanel({
  headings,
  onHeadingClick,
  className,
}: TableOfContentsPanelProps) {
  const [filterQuery, setFilterQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleCollapse = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const matchesFilter = (item: HeadingItem, query: string): boolean => {
    if (!query) return true;
    const q = query.toLowerCase();
    if (item.title.toLowerCase().includes(q)) return true;
    if (item.children && item.children.some((c) => matchesFilter(c, query))) return true;
    return false;
  };

  const renderHeadingItem = (item: HeadingItem, depth = 0) => {
    if (filterQuery && !matchesFilter(item, filterQuery)) return null;

    const hasChildren = item.children && item.children.length > 0;
    const isCollapsed = collapsed[item.id];
    const isH1 = item.level === 1;
    const isH2 = item.level === 2;

    return (
      <div key={item.id} className="group/item flex flex-col select-none">
        <div
          onClick={() => onHeadingClick?.(item)}
          className={cn(
            "flex items-center gap-1.5 py-1.5 px-2 rounded-md cursor-pointer transition text-xs",
            isH1
              ? "font-bold text-slate-900 hover:bg-slate-100"
              : isH2
              ? "font-semibold text-slate-800 hover:bg-slate-100"
              : "font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900",
            depth > 0 && "ml-3.5 border-l border-slate-200 pl-2"
          )}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => toggleCollapse(item.id, e)}
              className="p-0.5 rounded-sm hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition shrink-0"
              aria-label="Thu gọn/Mở rộng"
            >
              {isCollapsed ? (
                <ChevronRight className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          ) : (
            <span className="w-3 text-center text-[10px] text-slate-400 font-mono shrink-0">
              {isH1 ? "H1" : isH2 ? "H2" : "•"}
            </span>
          )}

          <span className="truncate flex-1" title={item.title}>
            {item.title}
          </span>

          <ArrowRight className="h-2.5 w-2.5 opacity-0 group-hover/item:opacity-100 text-slate-900 transition shrink-0" />
        </div>

        {hasChildren && !isCollapsed && (
          <div className="flex flex-col">
            {item.children?.map((child) => renderHeadingItem(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const totalHeadingsCount = (items: HeadingItem[]): number => {
    return items.reduce((acc, curr) => {
      return acc + 1 + (curr.children ? totalHeadingsCount(curr.children) : 0);
    }, 0);
  };

  const count = totalHeadingsCount(headings);

  return (
    <div
      className={cn(
        "flex flex-col h-full overflow-hidden",
        className
      )}
    >
      {/* Filter Input */}
      {count > 3 && (
        <div className="px-2 pt-2 pb-1 shrink-0">
          <div className="relative">
            <Search className="h-3 w-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Lọc tiêu đề..."
              className="w-full pl-7 pr-2.5 py-1 text-xs rounded-md border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900 transition"
            />
          </div>
        </div>
      )}

      {/* Heading List Body */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {headings.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-4 text-center text-muted-foreground">
            <BookOpen className="h-7 w-7 text-slate-300 mb-2 stroke-[1.5]" />
            <p className="text-xs font-semibold text-slate-700">Chưa có đề mục</p>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Thêm các Tiêu đề (H1, H2, H3) trong văn bản hoặc bấm ✨AI để sinh mục lục.
            </p>
          </div>
        ) : (
          headings.map((item) => renderHeadingItem(item, 0))
        )}
      </div>
    </div>
  );
}
