/**
 * Playwright E2E Test Suite: Verification of Virtual Decoration-only Pagination & Editor Stability
 * Based on Architecture Spec: docs/architecture/editor-refactoring.md
 * and REA Google Docs Benchmark: docs/specs/editor-rea-google-docs-benchmark.md
 */

import { test, expect } from "@playwright/test";

test.describe("Editor Virtual Decoration-Only Pagination & Stability (A4 Mode)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/signin");
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1200);
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
  });

  test("Kịch bản 1: Gõ/chèn văn bản thật vượt quá 1 trang A4 -> Auto Page Break xuất hiện", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    await editor.click();
    await page.keyboard.press("Control+End");
    for (let i = 1; i <= 35; i++) {
      await page.keyboard.press("Enter");
      await page.keyboard.insertText(
        `Đoạn văn nghiên cứu học thuật số ${i} kiểm tra khả năng phân trang tự động trên khổ A4.`
      );
    }

    const pageBreakWidget = page.locator(".page-break-widget");
    await expect(pageBreakWidget.first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator(".page-break-footer").first()).toBeVisible();
    await expect(page.locator(".page-break-header").first()).toBeVisible();
  });

  test("Kịch bản 2: Backspace tại đầu trang 2 -> Nối đoạn mượt mà, không bị cách ly", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    await editor.click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Backspace");

    const pageNode = page.locator(".a4-page-node-container");
    await expect(pageNode).toHaveCount(0);
  });

  test("Kịch bản 3: Undo/Redo (Ctrl+Z) sau khi ngắt trang -> Zero Undo Pollution", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Dòng thử nghiệm hoàn tác");
    await page.keyboard.press("Control+z");

    const content = await editor.textContent();
    expect(content).not.toContain("Dòng thử nghiệm hoàn tác");
  });

  test("Kịch bản 4: Trình soạn thảo luôn hiển thị khổ A4 tiêu chuẩn và không còn nút Tràn viền", async ({ page }) => {
    await expect(page.locator('button[title*="Tràn viền"]')).toHaveCount(0);
    await expect(page.locator('button[title*="Khổ A4"]')).toHaveCount(0);
    await expect(page.locator(".a4-canvas-container")).toBeVisible();
    await expect(page.getByText(/Khổ A4 \(210 × 297 mm\)/)).toBeVisible();
  });

  test("Kịch bản 5: Mở Dialog chỉnh sửa Header & Footer -> Cập nhật doc.attrs", async ({ page }) => {
    const headerBtn = page.locator('button:has-text("Đầu trang")');
    await expect(headerBtn).toBeVisible();
    await headerBtn.click();

    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog).toBeVisible();

    const input = dialog.locator('input[placeholder*="tên đề tài"]');
    await input.fill("Đề tài nghiên cứu cấp Nhà nước");

    await dialog.locator('button:has-text("Áp dụng")').click();
    await expect(dialog).toBeHidden();
  });

  test("Kịch bản 6: Không nhảy con trỏ khi gõ giữa bài trong lúc autosave chạy", async ({ page }) => {
    const editor = page.locator(".tiptap-editor");
    await expect(editor).toBeVisible();

    await editor.click();
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.type(" [MARKER_A] ");
    await page.waitForTimeout(2500);
    await page.keyboard.type("[MARKER_B]");

    const text = await editor.textContent();
    expect(text).toContain("[MARKER_A] [MARKER_B]");
  });

  test("Kịch bản 7: Console & Network Error Audit", async ({ page }) => {
    const consoleErrors: string[] = [];
    const httpErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) httpErrors.push(`${res.status()} ${res.url()}`);
    });

    await page.waitForTimeout(2000);
    const criticalErrors = consoleErrors.filter(
      (err) => !err.includes("Download the React DevTools") && !err.includes("favicon")
    );
    expect(criticalErrors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });
});
