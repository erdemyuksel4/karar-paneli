// Which project a session belongs to, and whether its files changed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, fstatSync, openSync, readSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, sep } from 'node:path';

const MAX_TURN_BYTES = 64 * 1024 * 1024;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'Agent', 'Task']);

function git(cwd, ...args) {
  try {
    return execFileSync('git', ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
      timeout: 5000,
      maxBuffer: 32 * 1024 * 1024,
    }).trim();
  } catch {
    return null;
  }
}

/** The main checkout, so that worktrees of one repository count as one project. */
export function findProject(cwd) {
  const common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  return common?.endsWith('.git') ? dirname(resolve(common)) : resolve(cwd);
}

/** Changes whenever a file git knows about, or a new file, changes. Null outside git. */
export function fingerprint(cwd) {
  const status = git(cwd, 'status', '--porcelain');
  if (status === null) return null;
  const parts = [git(cwd, 'rev-parse', 'HEAD'), status, git(cwd, 'diff', 'HEAD', '--numstat')];
  return createHash('sha1').update(parts.join('\n')).digest('hex');
}

export function fileSize(path) {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
}

/** The tools used since `offset` in the transcript. */
export function toolsSince(path, offset) {
  const used = [];
  let file;
  try {
    file = openSync(path, 'r');
    const length = Math.min(fstatSync(file).size - offset, MAX_TURN_BYTES);
    if (length <= 0) return used;
    const buffer = Buffer.alloc(length);
    readSync(file, buffer, 0, length, offset);
    for (const line of buffer.toString('utf8').split('\n')) {
      if (!line.includes('"tool_use"')) continue;
      try {
        const content = JSON.parse(line).message?.content;
        if (Array.isArray(content)) used.push(...content.filter((c) => c.type === 'tool_use'));
      } catch {
        // The last line may be half written
      }
    }
  } catch {
    // No transcript: nothing to judge
  } finally {
    if (file !== undefined) closeSync(file);
  }
  return used;
}

/** True when this turn itself changed files; another session's edits alone do not count. */
export function changedFiles(tools, before, after) {
  const temp = resolve(tmpdir()).toLowerCase() + sep;
  const edited = tools.some((tool) => {
    const path = tool.input?.file_path ?? tool.input?.notebook_path;
    return EDIT_TOOLS.has(tool.name) && path && !resolve(path).toLowerCase().startsWith(temp);
  });
  return edited || (tools.some((tool) => SHELL_TOOLS.has(tool.name)) && Boolean(before) && before !== after);
}
