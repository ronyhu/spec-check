// PreToolUse hook. Claude Code sends the tool call as JSON on stdin.
// Exit 0 lets it run. Exit 2 blocks it, and stderr is shown to Claude.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { findPrCreate, bodyFilePath, hasIssueLink } from "./command.js";
// Must stay below the timeout in hooks.json: a hook that Claude Code
// times out doesn't block, so we have to give up first.
const TEST_TIMEOUT_MS = 270_000;
const OUTPUT_LINES = 30;
function block(reason) {
    process.stderr.write(`spec-check: ${reason}\n`);
    process.exit(2);
}
function readJson(path) {
    if (!existsSync(path))
        return undefined;
    try {
        return JSON.parse(readFileSync(path, "utf8"));
    }
    catch {
        block(`${path} is not valid JSON.`);
    }
}
function detectTestCommand(root) {
    const script = readJson(join(root, "package.json"))?.scripts?.test;
    // `npm init` writes a placeholder script that always fails.
    if (typeof script !== "string" || script.includes("no test specified"))
        return undefined;
    if (existsSync(join(root, "pnpm-lock.yaml")))
        return "pnpm test";
    if (existsSync(join(root, "yarn.lock")))
        return "yarn test";
    if (existsSync(join(root, "bun.lock")) || existsSync(join(root, "bun.lockb")))
        return "bun run test";
    return "npm test";
}
function main() {
    let input;
    try {
        input = JSON.parse(readFileSync(0, "utf8"));
    }
    catch {
        return; // Not a call we understand, so stay out of the way.
    }
    const args = findPrCreate(input.tool_input?.command ?? "");
    if (args === undefined)
        return;
    const cwd = input.cwd ?? process.cwd();
    const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" });
    const root = git.status === 0 ? git.stdout.trim() : cwd;
    const config = { requireIssue: true, ...readJson(join(root, ".spec-check.json")) };
    if (config.requireIssue) {
        const file = bodyFilePath(args);
        const path = file && resolve(cwd, file);
        const fromFile = path && existsSync(path) ? readFileSync(path, "utf8") : "";
        if (!hasIssueLink(`${args}\n${fromFile}`)) {
            block('no linked issue. Add "Closes #<number>" to the PR body with --body or --body-file. If you don\'t know which issue this is for, ask the user.');
        }
    }
    const testCommand = config.testCommand ?? detectTestCommand(root);
    if (!testCommand)
        return;
    const run = spawnSync(testCommand, {
        cwd: root,
        shell: true,
        encoding: "utf8",
        timeout: TEST_TIMEOUT_MS,
        maxBuffer: 50 * 1024 * 1024,
    });
    if (run.error?.code === "ETIMEDOUT") {
        block(`\`${testCommand}\` did not finish in ${TEST_TIMEOUT_MS / 1000} seconds. Set a faster "testCommand" in .spec-check.json.`);
    }
    if (run.status !== 0) {
        const tail = `${run.stdout ?? ""}\n${run.stderr ?? ""}`.trim().split("\n").slice(-OUTPUT_LINES).join("\n");
        block(`\`${testCommand}\` failed. Fix the tests before opening the PR.\n\n${tail}`);
    }
}
main();
