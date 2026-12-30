import Document from "@tiptap/extension-document";
import type { Extension } from "@tiptap/core";

export const AcademicDocument = Document.extend({
  content: "block+", // Flat AST schema — không còn page node wrapper
  addAttributes() {
    return {
      headerLeft: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-header-left") || "",
        renderHTML: (attributes) => ({
          "data-header-left": attributes.headerLeft,
        }),
      },
      headerRight: {
        default: "Academic Writing Coach",
        parseHTML: (element) => element.getAttribute("data-header-right") || "Academic Writing Coach",
        renderHTML: (attributes) => ({
          "data-header-right": attributes.headerRight,
        }),
      },
      footerLeft: {
        default: "Bản thảo nghiên cứu",
        parseHTML: (element) => element.getAttribute("data-footer-left") || "Bản thảo nghiên cứu",
        renderHTML: (attributes) => ({
          "data-footer-left": attributes.footerLeft,
        }),
      },
      footerRight: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-footer-right") || "",
        renderHTML: (attributes) => ({
          "data-footer-right": attributes.footerRight,
        }),
      },
      pageSetup: {
        default: {
          size: "A4",
          marginTop: 20, // mm
          marginBottom: 20, // mm
          marginLeft: 30, // mm
          marginRight: 20, // mm
        },
      },
    };
  },
}) as Extension;
