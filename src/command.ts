/** Replaces quoted text with filler of the same length, so indexes still match. */
function maskQuotes(command: string): string {
  return command.replace(/'[^']*'|"(?:\\[\s\S]|[^"\\])*"/g, (q) => "_".repeat(q.length));
}

/**
 * Returns everything after `gh pr create`, or undefined when the command
 * doesn't really open a PR (only mentions it in a string, --help, --dry-run).
 */
export function findPrCreate(command: string): string | undefined {
  const masked = maskQuotes(command);
  const match = /(?:^|[;&|(\n])\s*(?:\w+=\S*\s+)*gh\s+(?:(?:-R|--repo)[\s=]+\S+\s+)?pr\s+(?:create|new)(?=\s|$|[;&|)])/.exec(masked);
  if (!match) return undefined;
  const end = match.index + match[0].length;
  if (/\s(?:--help|-h|--dry-run)(?=\s|$)/.test(masked.slice(end))) return undefined;
  return command.slice(end);
}

export function bodyFilePath(args: string): string | undefined {
  const match = /(?:^|\s)(?:--body-file|-F)(?:=|\s+)(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/.exec(args);
  return match?.[1] ?? match?.[2] ?? match?.[3];
}

/** GitHub's closing keywords, with `#7`, `owner/repo#7` or a full issue URL. */
export function hasIssueLink(text: string): boolean {
  return /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+)?(?:#|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/)\d+/i.test(text);
}
