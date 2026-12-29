import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const hook = fileURLToPath(new URL("../dist/pre-pr.js", import.meta.url));

/** Runs the real hook the way Claude Code does, in a temporary project. */
function run(t, command, files = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "spec-check-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files))
    writeFileSync(join(cwd, name), typeof content === "string" ? content : JSON.stringify(content));
  return spawnSync("node", [hook], {
    input: JSON.stringify({ cwd, tool_name: "Bash", tool_input: { command } }),
    encoding: "utf8",
  });
}

const pass = { testCommand: 'node -e "process.exit(0)"' };
const fail = { testCommand: "node -e \"console.log('2 tests failed'); process.exit(1)\"" };
const linked = 'gh pr create --title x --body "Closes #7"';

test("lets unrelated commands through", (t) => {
  assert.equal(run(t, "ls", { ".spec-check.json": fail }).status, 0);
});

test("blocks a PR without a linked issue", (t) => {
  const r = run(t, 'gh pr create --body "Add login"', { ".spec-check.json": pass });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /no linked issue/);
});

test("allows a linked PR when tests pass", (t) => {
  assert.equal(run(t, linked, { ".spec-check.json": pass }).status, 0);
});

test("blocks when tests fail, and shows the output", (t) => {
  const r = run(t, linked, { ".spec-check.json": fail });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /2 tests failed/);
});

test("reads the issue link from a heredoc body", (t) => {
  const c = "gh pr create --body \"$(cat <<'EOF'\nAdd login\n\nCloses #7\nEOF\n)\"";
  assert.equal(run(t, c, { ".spec-check.json": pass }).status, 0);
});

test("reads the issue link from a body file", (t) => {
  assert.equal(run(t, "gh pr create -F body.md", { "body.md": "Fixes #7" }).status, 0);
});

test("detects the test script in package.json", (t) => {
  const pkg = (s) => ({ "package.json": { scripts: { test: s } } });
  assert.equal(run(t, linked, pkg('node -e "process.exit(1)"')).status, 2);
  assert.equal(run(t, linked, pkg('echo "Error: no test specified" && exit 1')).status, 0);
});

test("both checks can be turned off", (t) => {
  const r = run(t, "gh pr create --fill", {
    ".spec-check.json": { requireIssue: false, testCommand: false },
    "package.json": { scripts: { test: "exit 1" } },
  });
  assert.equal(r.status, 0);
});

test("reports a broken config instead of ignoring it", (t) => {
  const r = run(t, linked, { ".spec-check.json": "{" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /not valid JSON/);
});
