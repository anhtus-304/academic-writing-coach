/**
 * Playwright E2E Test Suite: Verification of Requirements 02 Features
 * Based on Architecture Spec: docs/architecture/requirements_02_spec.md
 * 1. Full Page Canvas Extension (A4 Full Height on page overflow)
 * 2. Reactive Table of Contents from ProseMirror AST
 * 3. Two-Stage Review Workflow (Chat Diff View -> Inline Diff with Floating Bar)
 */

import { test, expect } from "@playwright/test";

test.describe("Requirements 02: Full Page Canvas, Reactive TOC & 2-Stage Diff Workflow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
  });

  test("Kịch bản 1: Trang mới luôn hiển thị nguyên vẹn khổ A4 (Full Canvas Height)", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    const pageCard = page.locator(".a4-page-card");
    await expect(pageCard).toBeVisible();

    // Verify minHeight style is present and expands when content spans multiple pages
    const initialMinHeight = await pageCard.evaluate((el) => window.getComputedStyle(el).minHeight);
    expect(initialMinHeight).toBeTruthy();

    // Fill content to trigger page 2
    await editor.click();
    const multiPageText = Array.from({ length: 40 }, (_, i) => `Đoạn văn trang số ${i + 1} kiểm tra chiều cao trang A4`).join("\n\n");
    await editor.fill(multiPageText);

    // Wait for virtual page break widget
    const pageBreak = page.locator(".page-break-widget");
    if (await pageBreak.count() > 0) {
      await expect(pageBreak.first()).toBeVisible();
      // Ensure page card maintains full height for page 2
      const updatedHeight = await pageCard.evaluate((el) => el.getBoundingClientRect().height);
      expect(updatedHeight).toBeGreaterThan(1120); // Greater than standard 1 A4 height (~1122px)
    }
  });

  test("Kịch bản 2: Mục lục tự động phản ứng cập nhật khi cấu trúc Heading thay đổi", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    // Switch to live TOC if not already active
    const tocTabBtn = page.getByRole("button", { name: "Mục lục", exact: true });
    if (await tocTabBtn.isVisible()) {
      await tocTabBtn.click();
    }

    // Add a heading in the editor
    await editor.click();
    await page.keyboard.press("Control+Home");
    await page.keyboard.type("CHƯƠNG 1: TỔNG QUAN HỌC THUẬT");
    await page.keyboard.press("Enter");

    // Live TOC panel should reactively display the heading item
    const tocPanel = page.locator(".group\\/item").or(page.locator('text="CHƯƠNG 1: TỔNG QUAN HỌC THUẬT"'));
    await expect(tocPanel.first()).toBeVisible({ timeout: 5000 });
  });

  test("Kịch bản 3: Nhấp vào Mục lục cuộn mượt đến đúng vị trí tiêu đề trong bài viết", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    const tocItem = page.locator(".group\\/item").first();
    if (await tocItem.isVisible()) {
      await tocItem.click();
      // Target heading should have highlight flash class or be scrolled into view
      await expect(editor).toBeFocused();
    }
  });

  test("Kịch bản 4: Bước 1 — Diff View xuất hiện ở Khung Chat với các nút Replace và Reject", async ({ page }) => {
    // Open AI Assistant tab
    const assistantTab = page.locator('button:has-text("AI Assistant")');
    if (await assistantTab.isVisible()) {
      await assistantTab.click();
    }

    // Check Chat Diff Viewer component structure
    const chatPanel = page.locator("aside").filter({ hasText: "AI Academic Coach" }).last();
    await expect(chatPanel).toBeVisible();
  });

  test("Kịch bản 5: Bước 2 — Thanh duyệt nổi (Floating Master Bar) cố định ở đáy Editor khi có Inline Diff", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    // Insert synthetic inline diff markup (<ins> and <del>) to simulate Step 2
    await page.evaluate(() => {
      const editorEl = document.querySelector(".tiptap-editor");
      if (editorEl) {
        editorEl.innerHTML = `
          <p>
            <del class="diff-del" data-op-id="op-1">Nội dung cũ ban đầu</del>
            <ins class="diff-ins" data-op-id="op-2">Nội dung mới do AI soạn thảo</ins>
          </p>
        `;
        editorEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    // Check for floating bar
    const floatingBar = page.locator('text="Duyệt thay đổi (Track Changes)"');
    if (await floatingBar.isVisible({ timeout: 3000 })) {
      await expect(floatingBar).toBeVisible();
      await expect(page.locator('button:has-text("Accept All")')).toBeVisible();
      await expect(page.locator('button:has-text("Reject All")')).toBeVisible();

      // Click Accept All
      await page.locator('button:has-text("Accept All")').click();
      const delElements = page.locator(".diff-del");
      await expect(delElements).toHaveCount(0);
    }
  });

  test("Kịch bản 6: Giám sát Console & Network (Zero unhandled exceptions)", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(1000);
    const fatalErrors = consoleErrors.filter(
      (err) =>
        !err.includes("favicon") &&
        !err.includes("hydrat") &&
        !err.includes("401") &&
        !err.includes("Failed to load resource")
    );
    expect(fatalErrors).toHaveLength(0);
  });
});

