const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../../..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Pricing page redirects to /dashboard without payment tiers", () => {
  const pricing = read("frontend/src/app/pricing/page.tsx");
  assert.match(pricing, /router\.replace\(['"]\/dashboard['"]\)/);
  assert.doesNotMatch(pricing, /39\.000|79\.000|149\.000|MoMo|VNPay/i);
});

test("User profile and sidebar hide Credits tab and display BetaQuotaBadge", () => {
  const sidebar = read("frontend/src/components/user/UserSidebar.tsx");
  const profilePage = read("frontend/src/app/user/profile/page.tsx");
  const profileTab = read("frontend/src/components/user/ProfileTab.tsx");

  assert.doesNotMatch(sidebar, /Quản lý Credits|CreditsTab/);
  assert.doesNotMatch(profilePage, /CreditsTab/);
  assert.match(profilePage, /BetaQuotaBadge/);
  assert.match(profileTab, /BetaQuotaBadge/);
});

test("AIUseLog components hide Credits/CR columns and labels", () => {
  const aiLog = read("frontend/src/components/AIUseLog.tsx");
  const aiLogTab = read("frontend/src/components/user/AIUseLogTab.tsx");

  assert.doesNotMatch(aiLog, /Tổng Credits đã dùng|Credit đã dùng|Đã trừ:/);
  assert.doesNotMatch(aiLogTab, /Credits đã trừ|-{log\.credits_charged/);
});

test("Legacy CreditBalance and CreditsTab files are removed", () => {
  assert.equal(
    fs.existsSync(path.join(ROOT, "frontend/src/components/CreditBalance.tsx")),
    false
  );
  assert.equal(
    fs.existsSync(path.join(ROOT, "frontend/src/components/user/CreditsTab.tsx")),
    false
  );
});

test("Workspace and AIResponsePanel expose exact MVP beta quota message", () => {
  const workspace = read("frontend/src/app/workspace/page.tsx");
  const aiPanel = read("frontend/src/components/editor/AIResponsePanel.tsx");

  assert.match(workspace, /Tính năng đang trong beta, liên hệ để được cấp thêm quota\./);
  assert.match(aiPanel, /Tính năng đang trong beta, liên hệ để được cấp thêm quota\./);
});
