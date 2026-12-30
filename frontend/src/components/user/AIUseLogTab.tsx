"use client";

import React, { useState, useEffect, useCallback } from "react";
import { creditApi, AIUseLogItem } from "@/lib/api";
import {
  Activity,
  Bot,
  Zap,
  ChevronLeft,
  ChevronRight,
  Filter,
  RefreshCw,
  Search,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const AGENT_BADGES: Record<string, { label: string; color: string; border: string }> = {
  OutlineAgent: { label: "Dàn Ý (Outline)", color: "bg-blue-50 text-blue-700", border: "border-blue-200" },
  LiteratureAgent: { label: "Tài Liệu (Literature)", color: "bg-emerald-50 text-emerald-700", border: "border-emerald-200" },
  CitationAgent: { label: "Trích Dẫn (Citation)", color: "bg-amber-50 text-amber-700", border: "border-amber-200" },
  WritingAssistant: { label: "Soạn Thảo (Writing)", color: "bg-slate-100 text-slate-800", border: "border-slate-200" },
};

function formatSummaryText(val: unknown, fallback = ""): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    try {
      return JSON.stringify(val, null, 2);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

function formatSummaryPreview(val: unknown, fallback: string): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    try {
      const entries = Object.entries(val as Record<string, unknown>);
      if (entries.length > 0) {
        return entries
          .map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
          .join(" • ");
      }
      return JSON.stringify(val);
    } catch {
      return fallback;
    }
  }
  return String(val);
}

export function AIUseLogTab() {
  const [logs, setLogs] = useState<AIUseLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedAgent, setSelectedAgent] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const agentFilter = selectedAgent !== "all" ? selectedAgent : undefined;
      const res = await creditApi.getPaginatedLogs(page, 15, agentFilter);
      if (res && res.items) {
        setLogs(res.items || []);
        setTotalPages(res.total_pages || 1);
        setTotalCount(res.total || 0);
      } else {
        setLogs([]);
      }
    } catch {
      // Fallback
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [page, selectedAgent]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totalTokens = logs.reduce((sum, item) => sum + (item.tokens_used || 0), 0);

  const filteredLogs = logs.filter((log) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const inputStr = formatSummaryText(log.input_summary).toLowerCase();
    const outputStr = formatSummaryText(log.output_summary).toLowerCase();
    return (
      log.agent_name.toLowerCase().includes(term) ||
      inputStr.includes(term) ||
      outputStr.includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-md border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-md bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Tổng lượt gọi AI
            </div>
            <div className="text-2xl font-bold text-gray-900 mt-0.5">
              {totalCount.toLocaleString()}
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">Yêu cầu đã thực thi</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Tokens trang này
            </div>
            <div className="text-2xl font-bold text-gray-900 mt-0.5">
              {totalTokens.toLocaleString()}
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">Prompt & Completion</div>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        {/* Filter and Search Bar */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-gray-50/50">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-xs font-semibold text-gray-600">Bộ lọc Agent:</span>
            <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 shadow-2xs">
              {[
                { id: "all", label: "Tất cả" },
                { id: "OutlineAgent", label: "Dàn ý" },
                { id: "LiteratureAgent", label: "Tài liệu" },
                { id: "CitationAgent", label: "Trích dẫn" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => {
                    setSelectedAgent(opt.id);
                    setPage(1);
                  }}
                  className={cn(
                    "text-xs px-2.5 py-1 rounded-md font-medium transition cursor-pointer",
                    selectedAgent === opt.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm nội dung tóm tắt..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 bg-white"
              />
            </div>
            <button
              onClick={fetchLogs}
              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
              title="Tải lại nhật ký"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin text-slate-900")} />
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-gray-500">Đang tải nhật ký sử dụng AI...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-16 text-center">
              <Bot className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-gray-700">Chưa có nhật ký AI</h4>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Khi bạn sử dụng các tác nhân (Dàn ý, Tìm tài liệu, Trích dẫn), toàn bộ chi tiết minh bạch về token sẽ xuất hiện ở đây.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70 text-gray-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Tác nhân (Agent)</th>
                  <th className="py-3 px-4">Tóm tắt tác vụ</th>
                  <th className="py-3 px-4 text-right">Tokens</th>
                  <th className="py-3 px-4 text-center">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredLogs.map((log) => {
                  const badge = AGENT_BADGES[log.agent_name] || {
                    label: log.agent_name,
                    color: "bg-gray-100 text-gray-700",
                    border: "border-gray-200",
                  };
                  const isExpanded = expandedLogId === log.id;
                  const dateStr = log.created_at
                    ? new Date(log.created_at).toLocaleString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })
                    : "—";

                  return (
                    <React.Fragment key={log.id}>
                      <tr
                        className={cn(
                          "hover:bg-slate-50 transition cursor-pointer",
                          isExpanded && "bg-slate-50"
                        )}
                        onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      >
                        <td className="py-3 px-4 text-gray-500 whitespace-nowrap font-mono text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-gray-400" />
                            <span>{dateStr}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border",
                              badge.color,
                              badge.border
                            )}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-700 max-w-xs truncate">
                          {formatSummaryPreview(log.input_summary || log.output_summary, "Thực thi tác vụ")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-gray-700">
                          {log.tokens_used ? log.tokens_used.toLocaleString() : "0"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            className="p-1 rounded-md text-gray-400 hover:text-gray-700"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Row Details */}
                      {isExpanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={6} className="py-3 px-6 text-xs text-gray-600">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-md border border-slate-200">
                              <div>
                                <span className="font-semibold text-gray-800 block mb-1">
                                  📥 Input / Yêu cầu gửi tới Agent:
                                </span>
                                <p className="text-gray-600 bg-gray-50 p-2.5 rounded-md font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                                  {formatSummaryText(log.input_summary, "Không có tóm tắt đầu vào.")}
                                </p>
                              </div>
                              <div>
                                <span className="font-semibold text-gray-800 block mb-1">
                                  📤 Output / Kết quả Agent trả về:
                                </span>
                                <p className="text-gray-600 bg-gray-50 p-2.5 rounded-md font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                                  {formatSummaryText(log.output_summary, "Hoàn thành tác vụ thành công.")}
                                </p>
                              </div>
                              <div className="col-span-1 md:col-span-2 flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                                <span>Mã phiên: {log.id}</span>
                                {log.duration_ms && (
                                  <span>Thời gian phản hồi: {log.duration_ms} ms</span>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
            <span className="text-xs text-gray-500">
              Trang <span className="font-bold text-gray-800">{page}</span> / {totalPages} (Tổng{" "}
              {totalCount} bản ghi)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 text-xs font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 shadow-2xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Trước</span>
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 text-xs font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 shadow-2xs"
              >
                <span>Tiếp</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
