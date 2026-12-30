"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Loader2,
  Sparkles,
  X,
  Send,
  BookOpen,
  FileText,
  GraduationCap,
  Lightbulb,
  AlertCircle,
  Zap,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Layers,
  RotateCcw,
  Quote,
  Plus,
  History,
  SquarePen,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  agentApi,
  type SuggestionItem,
  type ProposalData,
  type ApplyProposalResponse,
  type UndoResponse,
} from "@/lib/api";
import type { OutlineNode } from "@/components/outline/OutlineEditor";
import { useAgentJob } from "@/hooks/useAgentJob";
import { JobProgress } from "@/components/agents/JobProgress";
import { ChatDiffViewer } from "@/components/editor/ChatDiffViewer";
import { ChatMessage, type ChatMessageProps } from "@/components/agents/ChatMessage";

export type AIResponsePanelProps = {
  isLoading?: boolean;
  error?: string | null;
  title?: string;
  description?: string;
  prompt?: string;
  onPromptChange?: (value: string) => void;
  onGenerate?: () => void;
  onApply?: () => void;
  result?: OutlineNode[] | null;
  defaultActionLabel?: string;
  selectedText?: string;
  onClearSelectedText?: () => void;
  projectId?: string;
  onClose?: () => void;
  onCreditDeducted?: () => void;
  onApplySuggestion?: (suggestion: SuggestionItem) => void;
  onApplyProposal?: (proposal: ProposalData, result: ApplyProposalResponse) => void;
  onUndoProposal?: (proposal: ProposalData, result: UndoResponse) => void;
  onInsertAtCursor?: (text: string) => void;
  onReplaceSelection?: (text: string) => void;
  onProposalReady?: (proposal: ProposalData) => void;
};

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessageProps[];
}

type PendingAction =
  | { mode: "ask"; action: string; label: string }
  | { mode: "auto"; label: string }
  | null;

const ASK_QUICK_ACTIONS = [
  {
    action: "explain",
    slash: "/giaithich",
    label: "Giải thích thuật ngữ",
    icon: BookOpen,
  },
  {
    action: "summarize",
    slash: "/tomtat",
    label: "Tóm tắt ý chính",
    icon: FileText,
  },
  {
    action: "academic_rewrite",
    slash: "/vietlai",
    label: "Viết lại học thuật",
    icon: GraduationCap,
  },
  {
    action: "critique",
    slash: "/phanbien",
    label: "Phản biện luận cứ",
    icon: Lightbulb,
  },
];

const AUTO_GOAL_TEMPLATES = [
  {
    slash: "/tongquan",
    title: "Soạn thảo Tổng quan nghiên cứu",
    prompt:
      "Soạn thảo mục Tổng quan nghiên cứu (Literature Review) tích hợp các nguồn bài báo đã chọn trong thư viện theo chuẩn APA 7.",
    icon: BookOpen,
  },
  {
    slash: "/trichdan",
    title: "Thẩm định & Bổ sung trích dẫn",
    prompt:
      "Quét toàn bộ bản thảo, phát hiện các luận điểm thiếu trích dẫn và đề xuất bổ sung trích dẫn học thuật thích hợp.",
    icon: ShieldCheck,
  },
  {
    slash: "/nangcap",
    title: "Mở rộng & Nâng cấp học thuật",
    prompt:
      "Nâng cấp phong cách diễn đạt cho đoạn văn bản đã chọn theo văn phong bài báo khoa học quốc tế, làm rõ luận cứ.",
    icon: GraduationCap,
  },
  {
    slash: "/dany",
    title: "Hoàn thiện Dàn ý & Đề mục",
    prompt:
      "Phân tích dàn ý hiện tại, bổ sung các tiểu mục còn thiếu và đảm bảo logic phân cấp theo quy chuẩn luận văn.",
    icon: Layers,
  },
];

function createEmptySession(): ChatSession {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Đoạn chat mới",
    updatedAt: new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    messages: [],
  };
}

export function AIResponsePanel({
  error: initialError = null,
  title = "AI Assistant",
  selectedText,
  onClearSelectedText,
  projectId,
  onClose,
  onCreditDeducted,
  onApplyProposal,
  onUndoProposal,
  onInsertAtCursor,
  onReplaceSelection,
  onProposalReady,
}: AIResponsePanelProps) {
  const storageKey = `awc_ai_chats_${projectId || "default"}`;

  // ── Chat Sessions (localStorage) ────────────────────────────────────
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatSession[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Ignore storage read errors
      }
    }
    return [createEmptySession()];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => sessions[0]?.id || createEmptySession().id
  );
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const chatMessages = activeSession?.messages || [];

  // Persist sessions to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(sessions.slice(0, 30)));
    } catch {
      // Ignore storage write errors
    }
  }, [sessions, storageKey]);

  const appendMessageToActive = useCallback(
    (msg: ChatMessageProps) => {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeSession?.id) return s;
          const nextMessages = [...s.messages, msg];
          const nextTitle =
            s.messages.length === 0 && msg.role === "user"
              ? msg.content.slice(0, 36) + (msg.content.length > 36 ? "..." : "")
              : s.title;
          return {
            ...s,
            title: nextTitle,
            updatedAt: new Date().toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            messages: nextMessages,
          };
        })
      );
    },
    [activeSession?.id]
  );

  // ── Unified Input & Command Menu State ──────────────────────────────
  const [inputText, setInputText] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(initialError);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, isAsking]);

  // ── Auto Mode Hook ──────────────────────────────────────────────────
  const [isProposalPushedToEditor, setIsProposalPushedToEditor] = useState(false);

  const handleJobCompleted = useCallback(() => {
    onCreditDeducted?.();
  }, [onCreditDeducted]);

  const handleProposalApplied = useCallback(
    (res: ApplyProposalResponse, proposal: ProposalData) => {
      onCreditDeducted?.();
      onApplyProposal?.(proposal, res);
    },
    [onCreditDeducted, onApplyProposal]
  );

  const handleProposalUndone = useCallback(
    (res: UndoResponse, proposal: ProposalData) => {
      onUndoProposal?.(proposal, res);
    },
    [onUndoProposal]
  );

  const {
    job,
    activeProposal,
    isLoading: isJobCreating,
    isPolling: isJobRunning,
    isApplying,
    isUndoing,
    error: jobError,
    createJob,
    cancelJob,
    applyProposal,
    undoProposal,
    resetJob,
  } = useAgentJob({
    projectId,
    onJobCompleted: handleJobCompleted,
    onProposalApplied: handleProposalApplied,
    onProposalUndone: handleProposalUndone,
  });

  const handlePushProposalToEditor = useCallback(() => {
    if (activeProposal) {
      setIsProposalPushedToEditor(true);
      onProposalReady?.(activeProposal);
    }
  }, [activeProposal, onProposalReady]);

  // ── Session Controls ────────────────────────────────────────────────
  const handleNewChat = () => {
    const newSession = createEmptySession();
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setIsHistoryOpen(false);
    setAskError(null);
    setPendingAction(null);
    setInputText("");
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  // ── Submit Handler (Ask or Auto) ────────────────────────────────────
  const handleSend = async () => {
    const trimmedInput = inputText.trim();
    const trimmedSelection = selectedText?.trim() || "";

    if (pendingAction?.mode === "auto") {
      const finalPrompt = trimmedInput || trimmedSelection;
      if (!finalPrompt || !disclaimerAccepted) return;

      appendMessageToActive({
        role: "user",
        content: `[Auto: ${pendingAction.label}] ${finalPrompt}`,
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        actionType: "auto",
      });

      setInputText("");
      setPendingAction(null);
      setIsProposalPushedToEditor(false);

      await createJob({
        prompt: finalPrompt,
        mode: "auto",
        selection: trimmedSelection || undefined,
        disclaimerAccepted: true,
      });
      return;
    }

    // Ask Mode
    const action = pendingAction?.mode === "ask" ? pendingAction.action : "custom";
    const actionLabel = pendingAction?.mode === "ask" ? pendingAction.label : null;
    const textToAnalyze = trimmedSelection || trimmedInput;
    if (!textToAnalyze) return;

    const displayContent = actionLabel
      ? `[${actionLabel}] ${trimmedInput || trimmedSelection}`
      : trimmedInput && trimmedSelection
      ? `${trimmedInput}\n\n@ "${trimmedSelection.slice(0, 80)}${trimmedSelection.length > 80 ? "..." : ""}"`
      : textToAnalyze;

    appendMessageToActive({
      role: "user",
      content: displayContent,
      timestamp: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      actionType: action,
    });

    setInputText("");
    setPendingAction(null);
    setIsAsking(true);
    setAskError(null);

    try {
      const res = await agentApi.askAI({
        selected_text: textToAnalyze,
        action,
        custom_prompt: trimmedInput || undefined,
        project_id: projectId,
      });

      let diffData = null;
      if (trimmedSelection) {
        diffData = {
          original_text: trimmedSelection,
          proposed_text: res.response,
          tracked_html: `<p><del class="diff-del">${trimmedSelection}</del><ins class="diff-ins">${res.response}</ins></p>`,
        };
      }

      appendMessageToActive({
        role: "assistant",
        content: res.response,
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        creditsCharged: 0,
        tokensUsed: res.tokens_used,
        diffPreview: diffData,
      });
      onCreditDeducted?.();
    } catch (err: unknown) {
      const message =
        err instanceof ApiError && err.status === 429
          ? "Tính năng đang trong beta, liên hệ để được cấp thêm quota."
          : err instanceof Error
          ? err.message
          : "Không thể kết nối với AI Assistant.";
      setAskError(message);
    } finally {
      setIsAsking(false);
    }
  };

  // ── Command Menu Selection (+ or /) ─────────────────────────────────
  const handleSelectAskAction = (item: (typeof ASK_QUICK_ACTIONS)[number]) => {
    setPendingAction({ mode: "ask", action: item.action, label: item.label });
    if (inputText.trim().startsWith("/")) {
      setInputText("");
    }
    setIsCommandMenuOpen(false);
    inputRef.current?.focus();
  };

  const handleSelectAutoTemplate = (tpl: (typeof AUTO_GOAL_TEMPLATES)[number]) => {
    setPendingAction({ mode: "auto", label: tpl.title });
    setInputText(tpl.prompt);
    setIsCommandMenuOpen(false);
    inputRef.current?.focus();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);
    if (val === "/") {
      setIsCommandMenuOpen(true);
    } else if (isCommandMenuOpen && !val.startsWith("/")) {
      // Keep menu open only if opened via '+' or still typing slash command
    }
  };

  const isBetaQuotaExhausted =
    askError?.toLowerCase().includes("quota") ||
    jobError?.toLowerCase().includes("quota") ||
    askError?.toLowerCase().includes("beta") ||
    jobError?.toLowerCase().includes("beta") ||
    askError?.includes("429") ||
    jobError?.includes("429");

  const canSend =
    !isAsking &&
    !isJobCreating &&
    Boolean(inputText.trim() || selectedText?.trim()) &&
    (pendingAction?.mode !== "auto" || disclaimerAccepted);

  return (
    <div className="flex h-full flex-col bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden relative">
      {/* Top Bar: Title + New Chat, History, Close */}
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="h-4 w-4 text-slate-900 shrink-0" />
          <span className="text-xs font-bold text-slate-900 truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 transition"
            title="Tạo đoạn chat mới"
          >
            <SquarePen className="h-3.5 w-3.5" />
            <span>Mới</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHistoryOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition ${
              isHistoryOpen
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-200/70"
            }`}
            title="Lịch sử chat"
          >
            <History className="h-3.5 w-3.5" />
            <span>Lịch sử</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition"
              title="Thoát khung chat"
              aria-label="Thoát"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* History Overlay Drawer */}
      {isHistoryOpen && (
        <div className="border-b border-slate-200 bg-slate-50 max-h-56 overflow-y-auto p-2 space-y-1 shrink-0">
          <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Lịch sử đoạn chat ({sessions.length})
          </div>
          {sessions.map((s) => (
            <div
              key={s.id}
              onClick={() => {
                setActiveSessionId(s.id);
                setIsHistoryOpen(false);
              }}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition ${
                s.id === activeSession?.id
                  ? "bg-slate-900 text-white"
                  : "bg-white hover:bg-slate-100 text-slate-800 border border-slate-200"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{s.title}</div>
                <div
                  className={`text-[10px] ${
                    s.id === activeSession?.id ? "text-slate-300" : "text-slate-400"
                  }`}
                >
                  {s.messages.length} tin nhắn • {s.updatedAt}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => handleDeleteSession(s.id, e)}
                className={`p-1 rounded hover:bg-red-500/20 transition ${
                  s.id === activeSession?.id
                    ? "text-slate-300 hover:text-white"
                    : "text-slate-400 hover:text-red-600"
                }`}
                title="Xóa đoạn chat"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Beta Quota Warning */}
      {isBetaQuotaExhausted && (
        <div className="mx-3 mt-2.5 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800 shrink-0 font-medium">
          Tính năng đang trong beta, liên hệ để được cấp thêm quota.
        </div>
      )}

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {chatMessages.length === 0 && !isJobRunning && !activeProposal ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 text-xs text-slate-500">
            <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center mb-2.5">
              <Sparkles className="h-4 w-4 text-slate-700" />
            </div>
            <p className="font-semibold text-slate-800 mb-1">
              Trợ lý Viết Học Thuật
            </p>
            <p className="text-[11px] leading-relaxed max-w-[260px]">
              Đặt câu hỏi trực tiếp, tô đen văn bản chọn <strong>Hỏi AI</strong>, hoặc bấm{" "}
              <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px]">+</kbd>{" "}
              / gõ{" "}
              <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px]">/</kbd>{" "}
              để chọn tác vụ nhanh &amp; mẫu Auto.
            </p>
          </div>
        ) : (
          chatMessages.map((msg, idx) => (
            <ChatMessage
              key={idx}
              {...msg}
              onInsertAtCursor={onInsertAtCursor}
              onReplaceSelection={onReplaceSelection}
              onPushDiffToEditor={(trackedHtml) => {
                onReplaceSelection?.(trackedHtml);
              }}
              onRefinePrompt={(refineText) => {
                setInputText(refineText);
                inputRef.current?.focus();
              }}
            />
          ))
        )}

        {isAsking && (
          <div className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-md text-xs text-slate-700 border border-slate-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-900" />
            <span>AI Coach đang suy nghĩ và tra cứu...</span>
          </div>
        )}

        {/* Active Auto Job Progress */}
        {job && (job.status === "running" || job.status === "queued") && (
          <div className="space-y-2">
            <JobProgress
              stages={job.stages}
              plan={job.plan}
              currentStatus={job.status}
              estimatedCredits={job.estimated_credits}
              actualCredits={job.actual_credits}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={cancelJob}
              className="w-full text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 h-8"
            >
              Hủy tác vụ này
            </Button>
          </div>
        )}

        {/* Active Auto Proposal */}
        {activeProposal && (
          <div className="space-y-2.5">
            {!isProposalPushedToEditor && activeProposal.status === "pending" && (
              <ChatDiffViewer
                proposedText={activeProposal.tracked_html || ""}
                trackedHtml={activeProposal.tracked_html}
                targetSectionTitle={activeProposal.target_section_id || undefined}
                onReplace={handlePushProposalToEditor}
                onReject={() => rejectAllFallback(activeProposal.proposal_id)}
              />
            )}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-semibold text-slate-800">
                  <Sparkles className="h-3 w-3" />
                  {activeProposal.status === "applied"
                    ? "Đã áp dụng vào bài viết"
                    : activeProposal.status === "rejected"
                    ? "Đã từ chối đề xuất"
                    : "Đã đánh dấu Track Changes"}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  v{activeProposal.base_version}
                </span>
              </div>

              {activeProposal.summary?.source_refs &&
                activeProposal.summary.source_refs.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {activeProposal.summary.source_refs.map((ref, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700 font-mono"
                      >
                        <Quote className="h-2.5 w-2.5 text-blue-500" />
                        {ref}
                      </span>
                    ))}
                  </div>
                )}

              {activeProposal.status !== "applied" &&
              activeProposal.status !== "rejected" ? (
                <div className="flex gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      applyProposal(activeProposal.proposal_id, {
                        action: "accept_all",
                      })
                    }
                    disabled={isApplying}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] h-7"
                  >
                    {isApplying ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                    )}
                    Chấp nhận tất cả
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      applyProposal(activeProposal.proposal_id, {
                        action: "reject_all",
                      })
                    }
                    disabled={isApplying}
                    className="border-red-200 text-red-600 hover:bg-red-50 text-[11px] h-7"
                  >
                    <XCircle className="h-3 w-3 mr-1" />
                    Từ chối
                  </Button>
                </div>
              ) : activeProposal.status === "applied" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => undoProposal(activeProposal.proposal_id)}
                  disabled={isUndoing}
                  className="w-full text-[11px] h-7"
                >
                  {isUndoing ? (
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  ) : (
                    <RotateCcw className="h-3 w-3 mr-1" />
                  )}
                  Hoàn tác thay đổi
                </Button>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetJob}
                className="w-full text-[11px] text-slate-500 hover:text-slate-900 h-6"
              >
                <RotateCcw className="h-3 w-3 mr-1" /> Đóng kết quả Auto
              </Button>
            </div>
          </div>
        )}

        {/* Errors */}
        {askError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700">
            {askError}
          </div>
        )}
        {jobError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p>{jobError}</p>
              <button
                type="button"
                onClick={resetJob}
                className="mt-1 underline text-[11px] font-medium"
              >
                Thử lại
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area + Popover Menu (+ / /) */}
      <div className="border-t border-slate-200 bg-white p-2.5 shrink-0 relative">
        {/* Popover Menu for '+' or '/' */}
        {isCommandMenuOpen && (
          <div className="absolute bottom-full left-2.5 right-2.5 mb-2 bg-white border border-slate-200 rounded-lg shadow-lg p-2 z-30 max-h-72 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between px-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Tác vụ cố vấn nhanh (Ask)
              </span>
              <button
                type="button"
                onClick={() => setIsCommandMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {ASK_QUICK_ACTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.action}
                    type="button"
                    onClick={() => handleSelectAskAction(item)}
                    className="flex items-center gap-1.5 p-1.5 rounded-md border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left text-[11px] font-medium text-slate-800 transition"
                  >
                    <Icon className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-px bg-slate-100" />

            <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-500 fill-amber-500" />
              <span>Mẫu nhiệm vụ Auto</span>
            </div>
            <div className="space-y-1">
              {AUTO_GOAL_TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                return (
                  <button
                    key={tpl.slash}
                    type="button"
                    onClick={() => handleSelectAutoTemplate(tpl)}
                    className="w-full flex items-center justify-between gap-2 p-1.5 rounded-md border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left text-[11px] font-medium text-slate-800 transition"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Icon className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                      <span className="truncate">{tpl.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {tpl.slash}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Text Chip (@...) & Pending Action Tag */}
        {(selectedText?.trim() || pendingAction) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {selectedText?.trim() && (
              <span className="inline-flex items-center gap-1 max-w-[230px] px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] text-slate-800 font-medium">
                <span className="truncate">
                  @{selectedText.trim()}
                </span>
                {onClearSelectedText && (
                  <button
                    type="button"
                    onClick={onClearSelectedText}
                    className="text-slate-400 hover:text-slate-900 shrink-0"
                    title="Bỏ đoạn văn đã chọn"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )}

            {pendingAction && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                  pendingAction.mode === "auto"
                    ? "bg-amber-50 text-amber-900 border-amber-200"
                    : "bg-slate-900 text-white border-slate-900"
                }`}
              >
                {pendingAction.mode === "auto" && (
                  <Zap className="h-3 w-3 text-amber-500 fill-amber-500 shrink-0" />
                )}
                <span className="truncate max-w-[180px]">{pendingAction.label}</span>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="opacity-70 hover:opacity-100 shrink-0"
                  title="Bỏ tác vụ"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Inline Integrity Disclaimer when Auto mode is active */}
        {pendingAction?.mode === "auto" && !disclaimerAccepted && (
          <label className="flex items-start gap-1.5 mb-2 p-2 rounded-md border border-amber-200 bg-amber-50/70 text-[10.5px] text-amber-900 cursor-pointer">
            <input
              type="checkbox"
              checked={disclaimerAccepted}
              onChange={(e) => setDisclaimerAccepted(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-amber-400 mt-0.5 accent-slate-900 shrink-0"
            />
            <span>
              Tôi cam kết kiểm tra lại dẫn chứng &amp; chịu trách nhiệm liêm chính học thuật trước khi áp dụng.
            </span>
          </label>
        )}

        {/* Input Row */}
        <div className="flex items-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setIsCommandMenuOpen((prev) => !prev)}
            className={`h-8 w-8 rounded-md shrink-0 ${
              isCommandMenuOpen ? "bg-slate-900 text-white border-slate-900" : ""
            }`}
            title="Chọn tác vụ nhanh hoặc mẫu Auto (+)"
          >
            <Plus className="h-4 w-4" />
          </Button>

          <textarea
            ref={inputRef}
            rows={1}
            value={inputText}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (e.key === "Escape" && isCommandMenuOpen) {
                setIsCommandMenuOpen(false);
                return;
              }
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (canSend) {
                  handleSend();
                }
              }
            }}
            placeholder="Hỏi AI hoặc gõ / để chọn tác vụ..."
            className="flex-1 resize-none rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 max-h-24 overflow-y-auto"
          />

          <Button
            type="button"
            size="icon"
            onClick={handleSend}
            disabled={!canSend}
            className="h-8 w-8 rounded-md bg-slate-900 hover:bg-slate-800 text-white shrink-0 disabled:opacity-50"
            title="Gửi (Enter)"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );

  function rejectAllFallback(proposalId: string) {
    applyProposal(proposalId, { action: "reject_all" });
  }
}

export default AIResponsePanel;
