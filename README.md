# spec-check

A Claude Code plugin that answers one question about a pull request: **does it do what the issue asked for?**

Tests and code review catch code that is wrong. They rarely catch a requirement nobody implemented, which is easy to miss when an AI writes much of the code.

## Example

Issue #7 asks for a login form, an error on a wrong password, and a lockout after 5 attempts. `/spec-check:check 12` reports something like this (illustrative output):

> 2 of 3 requirements done
>
> | Requirement | Status | Evidence |
> |---|---|---|
> | Email and password form | Done | `LoginForm.tsx:12` |
> | Error on a wrong password | Done | `LoginForm.tsx:40` |
> | Lockout after 5 attempts | Missing | No attempt counter in the diff or in `auth/` |

## Install

Needs Node 18+, git, and the [GitHub CLI](https://cli.github.com) signed in with `gh auth login`.

In Claude Code:

```
/plugin marketplace add ronyhu/spec-check
/plugin install spec-check@ronyhu
```

## What's inside

**Skill: `/spec-check:check <pr-number>`** reads the PR and its linked issue, splits the issue into requirements, and looks for code that implements each one. It only reports: it doesn't comment on the PR or edit code.

**Hook** runs when Claude is about to run `gh pr create`, and blocks it when:

- the PR body has no linked issue (`Closes #7`), because then there is nothing to check against
- the project's tests fail

Claude sees the reason and can fix it and try again. PRs opened outside Claude Code aren't affected.

## Configuration

Optional. Add `.spec-check.json` to the root of your project:

```json
{
  "requireIssue": true,
  "testCommand": "npm run test:unit"
}
```

By default the hook runs the `test` script from `package.json`, or no tests if there isn't one. `"testCommand": false` turns tests off. The hook runs this command on your machine, so check the file in repositories you don't trust.

## Design decisions

- **Hook for rules, skill for judgment.** "Is an issue linked?" has a yes or no answer, so code decides it. "Does this code implement the requirement?" needs reading, so the model decides it.
- **No MCP server.** `gh` already gives Claude the PR and the issue. A server would add setup and no new ability.
- **Evidence is required.** A requirement counts as done only with the lines that implement it. A function name or a ticked checkbox isn't enough.
- **`dist/` is committed.** Plugins are installed by copying the repository, with no build step.

## Limits

- The result is only as good as the issue. Vague requirements are reported as unclear.
- The check is done by a language model and can be wrong. Its accuracy hasn't been measured yet. Next step: a set of PRs with requirements removed on purpose, to count how many it finds.
- The hook recognizes `gh pr create` in ordinary shell commands. It is a reminder, not a security control.

## Development

```
npm install
npm run build
npm test
```
