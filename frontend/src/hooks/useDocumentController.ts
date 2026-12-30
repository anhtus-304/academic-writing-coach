"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { JSONContent } from "@tiptap/core";
import { documentApi } from "@/lib/api";
import {
  createStructuredDocument,
  extractDocumentHtml,
  isStructuredDocument,
  normalizeDocumentToFlat,
} from "@/lib/document-model";

export type SaveStatus = "saved" | "saving" | "unsaved" | "error";

export interface UseDocumentControllerOptions {
  projectId?: string | null;
  documentTitle?: string;
  onVersionConflict?: (serverVersion: number) => void;
}

export function useDocumentController({
  projectId,
  onVersionConflict,
}: UseDocumentControllerOptions = {}) {
  const [documentJSON, setDocumentJSON] = useState<JSONContent | null>(null);
  const [documentHTML, setDocumentHTML] = useState<string>("");
  const [documentVersion, setDocumentVersion] = useState<number | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveStatusText, setSaveStatusText] = useState<string>("Đã lưu");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [wordCount, setWordCount] = useState<number>(0);

  const latestJSONRef = useRef<JSONContent | null>(null);
  const latestHTMLRef = useRef<string>("");
  const wordCountRef = useRef<number>(0);
  const versionRef = useRef<number | undefined>(undefined);
  const isInitialLoadDoneRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    latestJSONRef.current = documentJSON;
    latestHTMLRef.current = documentHTML;
    wordCountRef.current = wordCount;
    versionRef.current = documentVersion;
  }, [documentJSON, documentHTML, wordCount, documentVersion]);

  // Reset initialization flag & pending autosave whenever projectId changes
  useEffect(() => {
    isInitialLoadDoneRef.current = false;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    latestJSONRef.current = null;
    latestHTMLRef.current = "";
    wordCountRef.current = 0;
    setDocumentJSON(null);
    setDocumentHTML("");
    setIsDirty(false);
  }, [projectId]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Save implementation
  const saveDraft = useCallback(
    async (force = false): Promise<boolean> => {
      if (!projectId) return false;
      const currentJSON = latestJSONRef.current;
      const currentHTML = latestHTMLRef.current;

      if (!force && !isDirty && currentJSON) {
        return true;
      }

      try {
        setSaveStatus("saving");
        setSaveStatusText("Đang lưu...");

        const payload = currentJSON
          ? createStructuredDocument(normalizeDocumentToFlat(currentJSON), currentHTML)
          : currentHTML;

        const response = await documentApi.save(
          projectId,
          payload,
          wordCountRef.current,
          versionRef.current
        );

        if (response?.success && response.document) {
          setDocumentVersion(response.document.version);
          versionRef.current = response.document.version;
          setIsDirty(false);
          setSaveStatus("saved");
          const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          setSaveStatusText(`Đã lưu lúc ${timeStr}`);
          return true;
        }
        return false;
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.warn("Save document failed:", errorMsg);

        if (errorMsg.includes("revision conflict") || errorMsg.includes("409")) {
          setSaveStatus("error");
          setSaveStatusText("Xung đột phiên bản");
          onVersionConflict?.(versionRef.current || 1);
        } else {
          setSaveStatus("error");
          setSaveStatusText("Lỗi lưu tự động");
        }
        return false;
      }
    },
    [projectId, isDirty, wordCount, onVersionConflict]
  );

  // Content change handler from editor
  const handleContentChange = useCallback(
    (json: JSONContent, html: string, words = 0) => {
      if (!isInitialLoadDoneRef.current) return;

      setDocumentJSON(json);
      setDocumentHTML(html);
      setWordCount(words);
      latestJSONRef.current = json;
      latestHTMLRef.current = html;
      wordCountRef.current = words;
      setIsDirty(true);
      setSaveStatus("unsaved");
      setSaveStatusText("Chưa lưu...");

      // Instant local backup
      if (projectId) {
        try {
          localStorage.setItem(`draft_doc_${projectId}`, html);
          localStorage.setItem(`draft_doc_json_${projectId}`, JSON.stringify(json));
        } catch {
          // Ignore localStorage quota limits
        }
      }

      // Debounce autosave 2000ms
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        saveDraft(false);
      }, 2000);
    },
    [projectId, saveDraft]
  );

  // Load document from backend or local fallback
  const loadDocument = useCallback(
    async (targetProjectId: string, fallbackHtml = "") => {
      isInitialLoadDoneRef.current = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setIsLoading(true);
      try {
        const response = await documentApi.get(targetProjectId).catch(() => null);

        if (response?.success && response.document) {
          const docData = response.document;
          setDocumentVersion(docData.version);
          versionRef.current = docData.version;
          setWordCount(docData.word_count || 0);
          wordCountRef.current = docData.word_count || 0;

          if (isStructuredDocument(docData.content)) {
            const normalized = normalizeDocumentToFlat(docData.content.document);
            const html = docData.html || docData.content.html || "";
            setDocumentJSON(normalized);
            setDocumentHTML(html);
            latestJSONRef.current = normalized;
            latestHTMLRef.current = html;
          } else {
            // Legacy content
            const html = docData.html || extractDocumentHtml(docData.content);
            setDocumentHTML(html);
            setDocumentJSON(null); // Tiptap will parse HTML and produce JSON
            latestHTMLRef.current = html;
            latestJSONRef.current = null;
          }
          setSaveStatus("saved");
          setSaveStatusText("Đã lưu");
        } else {
          // Try local fallback (both HTML and JSON)
          let localHtml = "";
          let localJSON: JSONContent | null = null;
          try {
            localHtml = localStorage.getItem(`draft_doc_${targetProjectId}`) || "";
            const rawJson = localStorage.getItem(`draft_doc_json_${targetProjectId}`);
            if (rawJson) {
              const parsed = JSON.parse(rawJson);
              if (parsed && typeof parsed === "object") {
                localJSON = normalizeDocumentToFlat(parsed);
              }
            }
          } catch {
            // Ignore
          }

          const contentHtml = localHtml || fallbackHtml || "<p></p>";
          setDocumentHTML(contentHtml);
          setDocumentJSON(localJSON);
          latestHTMLRef.current = contentHtml;
          latestJSONRef.current = localJSON;
          setDocumentVersion(1);
          setSaveStatus("saved");
          setSaveStatusText(localHtml || localJSON ? "Đang dùng bản nháp local" : "Bản nháp mới");
        }
      } finally {
        setIsLoading(false);
        isInitialLoadDoneRef.current = true;
      }
    },
    []
  );

  // External replacement (e.g. from template, import, full reload, or AI Agent apply)
  const replaceDocument = useCallback(
    (newContent: JSONContent | string, newVersion?: number, isAlreadySaved = false) => {
      if (typeof newContent === "string") {
        setDocumentHTML(newContent);
        setDocumentJSON(null);
        latestHTMLRef.current = newContent;
        latestJSONRef.current = null;
      } else {
        const normalized = normalizeDocumentToFlat(newContent);
        setDocumentJSON(normalized);
        setDocumentHTML("");
        latestJSONRef.current = normalized;
        latestHTMLRef.current = "";
      }

      if (newVersion !== undefined && newVersion !== null) {
        setDocumentVersion(newVersion);
        versionRef.current = newVersion;
      }

      // If already saved on the server (e.g. from Agent apply), mark as clean and cancel pending autosaves
      if (isAlreadySaved) {
        setIsDirty(false);
        setSaveStatus("saved");
        setSaveStatusText("Đã cập nhật từ AI Agent");
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        if (projectId) {
          try {
            if (typeof newContent === "string") {
              localStorage.setItem(`draft_doc_${projectId}`, newContent);
            } else {
              localStorage.setItem(`draft_doc_json_${projectId}`, JSON.stringify(newContent));
            }
          } catch {
            // Ignore localStorage errors
          }
        }
        return;
      }

      setIsDirty(true);
      setSaveStatus("unsaved");
      setSaveStatusText("Chưa lưu...");

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        saveDraft(true);
      }, 2000);
    },
    [projectId, saveDraft]
  );

  return {
    documentJSON,
    documentHTML,
    documentVersion,
    setDocumentVersion,
    saveStatus,
    saveStatusText,
    isLoading,
    isDirty,
    wordCount,
    loadDocument,
    handleContentChange,
    saveDraft,
    replaceDocument,
    setSaveStatusText,
  };
}
