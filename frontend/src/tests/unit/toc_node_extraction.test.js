const test = require("node:test");
const assert = require("node:assert/strict");

function extractHeadingsFromDoc(doc) {
  if (!doc) return [];

  const flatHeadings = [];

  if (doc && typeof doc === "object" && Array.isArray(doc.content)) {
    let headingIdx = 0;
    const content = doc.content || [];
    let currentPos = 0;

    for (const node of content) {
      const nodeSize = 1;
      if (node.type === "heading") {
        headingIdx++;
        const level = (node.attrs && node.attrs.level) || 2;
        const id = (node.attrs && node.attrs.id) || `heading-${headingIdx}`;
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

  const rootItems = [];
  const stack = [];

  flatHeadings.forEach((h) => {
    const item = {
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

test("extractHeadingsFromDoc correctly builds hierarchical TOC", () => {
  const doc = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1, id: "h-title" },
        content: [{ type: "text", text: "Nghiên cứu AI trong Y tế" }],
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: "Đoạn dẫn nhập mở đầu." }],
      },
      {
        type: "heading",
        attrs: { level: 2, id: "h-chap-1" },
        content: [{ type: "text", text: "Chương 1: Tổng quan lý luận" }],
      },
      {
        type: "heading",
        attrs: { level: 3, id: "h-sub-1-1" },
        content: [{ type: "text", text: "1.1 Khái niệm cơ bản" }],
      },
      {
        type: "heading",
        attrs: { level: 3, id: "h-sub-1-2" },
        content: [{ type: "text", text: "1.2 Ứng dụng thực tiễn" }],
      },
      {
        type: "heading",
        attrs: { level: 2, id: "h-chap-2" },
        content: [{ type: "text", text: "Chương 2: Phương pháp nghiên cứu" }],
      },
    ],
  };

  const toc = extractHeadingsFromDoc(doc);
  assert.equal(toc.length, 1); // Level 1 root
  assert.equal(toc[0].title, "Nghiên cứu AI trong Y tế");

  const chapters = toc[0].children;
  assert.equal(chapters.length, 2); // 2 level-2 chapters
  assert.equal(chapters[0].title, "Chương 1: Tổng quan lý luận");
  assert.equal(chapters[1].title, "Chương 2: Phương pháp nghiên cứu");

  const subSections = chapters[0].children;
  assert.equal(subSections.length, 2); // 2 level-3 subsections in chapter 1
  assert.equal(subSections[0].title, "1.1 Khái niệm cơ bản");
  assert.equal(subSections[1].title, "1.2 Ứng dụng thực tiễn");
});

test("extractHeadingsFromDoc handles empty document without headings", () => {
  const emptyDoc = { type: "doc", content: [{ type: "paragraph" }] };
  const toc = extractHeadingsFromDoc(emptyDoc);
  assert.deepEqual(toc, []);
});

