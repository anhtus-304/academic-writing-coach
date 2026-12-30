const test = require("node:test");
const assert = require("node:assert/strict");

// Re-implemented pure logic for document normalization verification
const DEFAULT_DOCUMENT_ATTRS = {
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

function normalizeDocumentToFlat(doc) {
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
  const flatBlocks = [];

  for (const node of rawContent) {
    if (!node || typeof node !== "object") continue;

    if (node.type === "page") {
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

test("Scenario 1: Document rỗng hoặc null trả về document hợp lệ", () => {
  const result = normalizeDocumentToFlat(null);
  assert.equal(result.type, "doc");
  assert.equal(result.content.length, 1);
  assert.equal(result.content[0].type, "paragraph");
  assert.equal(result.attrs.headerRight, "Academic Writing Coach");
  assert.equal(result.attrs.footerLeft, "Bản thảo nghiên cứu");
});

test("Scenario 2: Document đã ở dạng phẳng (flat) giữ nguyên cấu trúc", () => {
  const input = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Chương 1" }] },
      { type: "paragraph", content: [{ type: "text", text: "Nội dung nghiên cứu..." }] },
    ],
  };

  const result = normalizeDocumentToFlat(input);
  assert.equal(result.type, "doc");
  assert.equal(result.content.length, 2);
  assert.equal(result.content[0].type, "heading");
  assert.equal(result.content[1].type, "paragraph");
  assert.equal(result.attrs.pageSetup.size, "A4");
});

test("Scenario 3: Tự động unwrap cấu trúc cũ (PageNode wrapper) thành flat AST", () => {
  const legacyDoc = {
    type: "doc",
    content: [
      {
        type: "page",
        attrs: { pageNumber: 1, headerText: "Luận văn thạc sĩ", footerText: "Nguyễn Văn A" },
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Mở đầu" }] },
          { type: "paragraph", content: [{ type: "text", text: "Trang 1 text..." }] },
        ],
      },
      {
        type: "page",
        attrs: { pageNumber: 2, headerText: "Luận văn thạc sĩ", footerText: "Nguyễn Văn A" },
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Trang 2 text..." }] },
        ],
      },
    ],
  };

  const result = normalizeDocumentToFlat(legacyDoc);
  assert.equal(result.type, "doc");
  // Invariant 1: Tuyệt đối không còn page node trong content
  assert.equal(result.content.some((node) => node.type === "page"), false);
  assert.equal(result.content.length, 3);
  assert.equal(result.content[0].type, "heading");
  assert.equal(result.content[1].type, "paragraph");
  assert.equal(result.content[2].type, "paragraph");

  // Invariant 3: Header/Footer được chuyển giao lên doc.attrs
  assert.equal(result.attrs.headerLeft, "Luận văn thạc sĩ");
  assert.equal(result.attrs.footerLeft, "Nguyễn Văn A");
});

test("Scenario 4: Giữ nguyên các node nguyên tử (table, figure, math)", () => {
  const docWithTable = {
    type: "doc",
    content: [
      {
        type: "page",
        attrs: { pageNumber: 1 },
        content: [
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [{ type: "tableCell", content: [{ type: "paragraph" }] }],
              },
            ],
          },
        ],
      },
    ],
  };

  const result = normalizeDocumentToFlat(docWithTable);
  assert.equal(result.content.length, 1);
  assert.equal(result.content[0].type, "table");
  assert.equal(result.content[0].content.length, 1);
  assert.equal(result.content[0].content[0].type, "tableRow");
});
