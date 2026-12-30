import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

export const NODE_ID_TARGET_TYPES = [
  "paragraph",
  "heading",
  "table",
  "blockquote",
  "bulletList",
  "orderedList",
] as const;

const NODE_ID_TARGET_SET = new Set<string>(NODE_ID_TARGET_TYPES);

export function generateBlockId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "b-" + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

export const NodeId = Extension.create({
  name: "nodeId",

  addGlobalAttributes() {
    return [
      {
        types: [...NODE_ID_TARGET_TYPES],
        attributes: {
          id: {
            default: null,
            parseHTML: (element) => element.getAttribute("data-node-id") || element.getAttribute("id"),
            renderHTML: (attributes) => {
              if (!attributes.id) return {};
              return {
                "data-node-id": attributes.id,
              };
            },
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("nodeIdAutoAssign"),
        appendTransaction(transactions, _oldState, newState) {
          // If no doc change, do nothing
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged) return;

          const tr = newState.tr;
          const seenIds = new Set<string>();
          let modified = false;

          newState.doc.descendants((node, pos) => {
            if (!NODE_ID_TARGET_SET.has(node.type.name)) {
              return;
            }

            const existingId = node.attrs?.id as string | null | undefined;
            if (!existingId || seenIds.has(existingId)) {
              let nextId = generateBlockId();
              while (seenIds.has(nextId)) {
                nextId = generateBlockId();
              }
              seenIds.add(nextId);
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                id: nextId,
              });
              modified = true;
            } else {
              seenIds.add(existingId);
            }
          });

          if (!modified) return;
          // Do not pollute undo history with automatic ID assignment
          tr.setMeta("addToHistory", false);
          return tr;
        },
      }),
    ];
  },
});
