import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export const citationHighlightPluginKey = new PluginKey<{
  sentences: string[];
  decorations: DecorationSet;
}>("citationHighlightPlugin");

function buildCitationDecorations(doc: ProseMirrorNode, sentences: string[]): DecorationSet {
  const cleaned = sentences.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) return DecorationSet.empty;

  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const sentence of cleaned) {
      let searchFrom = 0;
      while (searchFrom < node.text.length) {
        const idx = node.text.indexOf(sentence, searchFrom);
        if (idx === -1) break;
        const from = pos + idx;
        const to = from + sentence.length;
        decorations.push(
          Decoration.inline(from, to, {
            class: "citation-warning-highlight",
            "data-citation-warning": "true",
          })
        );
        searchFrom = idx + sentence.length;
      }
    }
  });

  return DecorationSet.create(doc, decorations);
}

/**
 * Non-destructive citation warning highlighter using ProseMirror Decorations.
 * Does NOT mutate document JSON/HTML, pollute undo history, or hijack user selection.
 */
export const CitationHighlightExtension = Extension.create({
  name: "citationHighlight",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: citationHighlightPluginKey,
        state: {
          init() {
            return {
              sentences: [] as string[],
              decorations: DecorationSet.empty,
            };
          },
          apply(tr, pluginState) {
            const meta = tr.getMeta(citationHighlightPluginKey) as
              | { sentences: string[] }
              | undefined;
            if (meta) {
              return {
                sentences: meta.sentences,
                decorations: buildCitationDecorations(tr.doc, meta.sentences),
              };
            }
            if (tr.docChanged && pluginState.decorations !== DecorationSet.empty) {
              return {
                ...pluginState,
                decorations: pluginState.decorations.map(tr.mapping, tr.doc),
              };
            }
            return pluginState;
          },
        },
        props: {
          decorations(state: EditorState) {
            return citationHighlightPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
          },
        },
      }),
    ];
  },
});

export default CitationHighlightExtension;
