import type { JSONContent } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export interface SemanticSectionItem {
  id: string;
  title: string;
  level: number;
  pos: number;
  nodeSize: number;
  pageNumber?: number;
}

export interface HeadingItem {
  id: string;
  title: string;
  level: number;
  pos: number;
  nodeSize: number;
  pageNumber?: number;
  children?: HeadingItem[];
}

/**
 * Extracts all heading nodes from a ProseMirror document Node or JSONContent.
 */
export function extractHeadingsFromDoc(doc: ProseMirrorNode | JSONContent | null | undefined): HeadingItem[] {
  if (!doc) return [];

  const flatHeadings: SemanticSectionItem[] = [];

  // Check if ProseMirror Node instance
  if (typeof (doc as ProseMirrorNode).descendants === "function") {
    const pmDoc = doc as ProseMirrorNode;
    let headingIdx = 0;
    pmDoc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        headingIdx++;
        const level = (node.attrs?.level as number) || 2;
        const id = (node.attrs?.id as string) || `heading-${headingIdx}`;
        const title = node.textContent?.trim() || `Mục ${headingIdx}`;
        flatHeadings.push({
          id,
          title,
          level,
          pos,
          nodeSize: node.nodeSize,
        });
        return false; // Do not traverse inside heading
      }
      return true;
    });
  } else if (doc && typeof doc === "object" && Array.isArray((doc as JSONContent).content)) {
    // Traverse JSONContent
    let headingIdx = 0;
    const content = (doc as JSONContent).content || [];
    let currentPos = 0;

    for (const node of content) {
      const nodeSize = 1; // Simplified pos approximation for JSON
      if (node.type === "heading") {
        headingIdx++;
        const level = (node.attrs?.level as number) || 2;
        const id = (node.attrs?.id as string) || `heading-${headingIdx}`;
        let title = "";
        if (Array.isArray(node.content)) {
          title = node.content.map((c) => c.text || "").join("").trim();
        }
        flatHeadings.push({
          id,
          title: title || `Mục ${headingIdx}`,
          level,
          pos: currentPos,
          nodeSize,
        });
      }
      currentPos += nodeSize;
    }
  }

  // Build nested hierarchy (H1 -> H2 -> H3)
  const rootItems: HeadingItem[] = [];
  const stack: HeadingItem[] = [];

  flatHeadings.forEach((h) => {
    const item: HeadingItem = {
      ...h,
      children: [],
    };

    while (stack.length > 0 && stack[stack.length - 1].level >= item.level) {
      stack.pop();
    }

    if (stack.length === 0) {
      rootItems.push(item);
    } else {
      const parent = stack[stack.length - 1];
      parent.children = parent.children || [];
      parent.children.push(item);
    }

    stack.push(item);
  });

  return rootItems;
}

