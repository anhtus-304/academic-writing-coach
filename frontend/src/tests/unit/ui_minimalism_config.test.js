const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("Next.js Config must contain /auth/login to /auth/signin redirect", () => {
  const nextConfigPath = path.resolve(__dirname, "../../../next.config.ts");
  assert.ok(fs.existsSync(nextConfigPath), "next.config.ts must exist");
  const content = fs.readFileSync(nextConfigPath, "utf8");

  assert.ok(content.includes("redirects()"), "Must declare redirects function");
  assert.ok(content.includes('source: "/auth/login"'), "Must redirect from /auth/login");
  assert.ok(content.includes('destination: "/auth/signin"'), "Must redirect to /auth/signin");
  assert.ok(content.includes("permanent: true"), "Redirect must be permanent (308)");
});

test("A4 Page Styles in editor.css must use Flat Elevation (Zero Box-Shadow)", () => {
  const editorCssPath = path.resolve(__dirname, "../../styles/editor.css");
  assert.ok(fs.existsSync(editorCssPath), "editor.css must exist");
  const content = fs.readFileSync(editorCssPath, "utf8");

  assert.ok(content.includes("box-shadow: none;"), ".a4-page-card must have box-shadow: none for Flat Design");
  assert.ok(content.includes("border: 1px solid #e2e8f0;"), ".a4-page-card must have single-pixel subtle border #e2e8f0");
});

test("Frontend source code must contain zero purple styling tokens (100% Flat Design)", () => {
  const srcDir = path.resolve(__dirname, "../..");
  
  function scanDir(dir) {
    const files = fs.readdirSync(dir);
    let purpleCount = 0;
    const purpleMatches = [];

    for (const file of files) {
      if (file === "tests" && dir === srcDir) continue;
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        const sub = scanDir(fullPath);
        purpleCount += sub.purpleCount;
        purpleMatches.push(...sub.purpleMatches);
      } else if (file.endsWith(".tsx") || file.endsWith(".ts") || file.endsWith(".css")) {
        const content = fs.readFileSync(fullPath, "utf8");
        const lines = content.split("\n");
        lines.forEach((line, lineNum) => {
          if (line.includes("purple")) {
            purpleCount++;
            purpleMatches.push(`${path.relative(srcDir, fullPath)}:${lineNum + 1}`);
          }
        });
      }
    }
    return { purpleCount, purpleMatches };
  }

  const { purpleCount, purpleMatches } = scanDir(srcDir);
  assert.equal(
    purpleCount,
    0,
    `Found ${purpleCount} purple occurrences in frontend/src:\n${purpleMatches.join("\n")}`
  );
});
