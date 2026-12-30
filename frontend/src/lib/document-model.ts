import type { JSONContent } from "@tiptap/core";

export const DOCUMENT_SCHEMA_VERSION = 1;

export type StructuredDocument = {
  format: "tiptap-json";
  schema_version: number;
  document: JSONContent;
  html?: string;
};

export function isStructuredDocument(value: unknown): value is StructuredDocument {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.format === "tiptap-json" &&
    candidate.schema_version === DOCUMENT_SCHEMA_VERSION &&
    !!candidate.document &&
    typeof candidate.document === "object"
  );
}

export function extractDocumentHtml(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";

  const candidate = value as Record<string, unknown>;
  if (typeof candidate.html === "string") return candidate.html;
  if (isStructuredDocument(candidate) && typeof candidate.html === "string") {
    return candidate.html;
  }
  return "";
}

export const DEFAULT_DOCUMENT_ATTRS = {
  headerLeft: "",
  headerRight: "Academic Writing Coach",
  footerLeft: "Bản thảo nghiên cứu",
  footerRight: "",
  pageSetup: {
    size: "A4",
    marginTop: 20,
    marginBottom: 20,
    marginLeft: 30,
    marginRight: 20,
  },
};

/**
 * Normalizes any Tiptap JSON document into flat AST: `doc > block+` (Invariant 1 & 3).
 * Backward-compatible: If the document contains old `page` nodes, it extracts and flattens
 * their child blocks to root level, and migrates headerText/footerText to `doc.attrs`.
 */
export function normalizeDocumentToFlat(doc?: JSONContent | null): JSONContent {
  if (!doc || typeof doc !== "object") {
    return {
      type: "doc",
      attrs: { ...DEFAULT_DOCUMENT_ATTRS },
      content: [{ type: "paragraph" }],
    };
  }

  const existingAttrs = doc.attrs || {};
  let headerLeft = existingAttrs.headerLeft ?? DEFAULT_DOCUMENT_ATTRS.headerLeft;
  const headerRight = existingAttrs.headerRight ?? DEFAULT_DOCUMENT_ATTRS.headerRight;
  let footerLeft = existingAttrs.footerLeft ?? DEFAULT_DOCUMENT_ATTRS.footerLeft;
  const footerRight = existingAttrs.footerRight ?? DEFAULT_DOCUMENT_ATTRS.footerRight;
  const pageSetup = existingAttrs.pageSetup ?? DEFAULT_DOCUMENT_ATTRS.pageSetup;

  const rawContent = Array.isArray(doc.content) ? doc.content : [];
  const flatBlocks: JSONContent[] = [];

  for (const node of rawContent) {
    if (!node || typeof node !== "object") continue;

    if (node.type === "page") {
      // Migrate legacy page node attrs if document attrs are not customized
      if (node.attrs) {
        if (
          (!headerLeft || headerLeft === DEFAULT_DOCUMENT_ATTRS.headerLeft) &&
          typeof node.attrs.headerText === "string"
        ) {
          headerLeft = node.attrs.headerText;
        }
        if (
          (!footerLeft || footerLeft === DEFAULT_DOCUMENT_ATTRS.footerLeft) &&
          typeof node.attrs.footerText === "string"
        ) {
          footerLeft = node.attrs.footerText;
        }
      }

      // Unwrap children of the page node
      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          if (child && child.type !== "page") {
            flatBlocks.push(child);
          }
        }
      }
    } else {
      flatBlocks.push(node);
    }
  }

  if (flatBlocks.length === 0) {
    flatBlocks.push({ type: "paragraph" });
  }

  return {
    ...doc,
    type: "doc",
    attrs: {
      ...existingAttrs,
      headerLeft,
      headerRight,
      footerLeft,
      footerRight,
      pageSetup,
    },
    content: flatBlocks,
  };
}

export function createStructuredDocument(
  document: JSONContent,
  html: string
): StructuredDocument {
  return {
    format: "tiptap-json",
    schema_version: DOCUMENT_SCHEMA_VERSION,
    document: normalizeDocumentToFlat(document),
    html,
  };
}

export type PageNodeAttrs = {
  pageNumber: number;
  headerText?: string;
  footerText?: string;
};

/**
 * Legacy support: Converts doc to pages if required by external systems.
 * For new architecture, delegates to normalizeDocumentToFlat.
 */
export function normalizeDocumentToPages(doc?: JSONContent | null): JSONContent {
  return normalizeDocumentToFlat(doc);
}

/**
 * Extracts and flattens all content from page nodes into root level content.
 */
export function unwrapPageNodes(doc?: JSONContent | null): JSONContent {
  return normalizeDocumentToFlat(doc);
}
