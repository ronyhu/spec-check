import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyFilePath, findPrCreate, hasIssueLink } from "../dist/command.js";

test("recognizes commands that open a PR", () => {
  for (const c of [
    "gh pr create --fill",
    "git push && gh pr create --title x",
    "cd app; GH_TOKEN=x gh pr create",
    "gh -R me/app pr create",
    "gh pr new",
    "git push\ngh pr create",
  ]) assert.notEqual(findPrCreate(c), undefined, c);
});

test("ignores everything else", () => {
  for (const c of [
    "gh pr view 12",
    'echo "gh pr create"',
    'git commit -m "docs; gh pr create explained"',
    "gh pr create --help",
    "gh pr create --dry-run",
    "gh pr created",
    "",
  ]) assert.equal(findPrCreate(c), undefined, c);
});

test("a flag name inside the body doesn't count as the flag", () => {
  assert.notEqual(findPrCreate('gh pr create --body "adds a --dry-run flag"'), undefined);
});

test("finds the body file", () => {
  assert.equal(bodyFilePath(" --body-file body.md"), "body.md");
  assert.equal(bodyFilePath(' -F "my body.md"'), "my body.md");
  assert.equal(bodyFilePath(" --body-file=b.md && ls"), "b.md");
  assert.equal(bodyFilePath(" --body x"), undefined);
});

test("recognizes GitHub's closing keywords", () => {
  for (const t of ["Closes #7", "fixes: #12", "Resolved me/app#3", "close https://github.com/me/app/issues/9"])
    assert.ok(hasIssueLink(t), t);
  for (const t of ["see #7", "Closes the gap", "prefixes #7", "#7"]) assert.ok(!hasIssueLink(t), t);
});
