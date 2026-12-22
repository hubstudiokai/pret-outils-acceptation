/**
 * Which requests apply, read from the project's Git history alone.
 *
 * The starting state is the last commit of the default branch that changed `.github/workflows/`:
 * it names the commit of these tests. Each later commit of that branch that changes the
 * application is one merged request (merged by squash: one commit each). A pull request
 * that changes the application is the next one.
 */

import { execFileSync } from 'node:child_process';

// What describes the project to its tools and changes nothing a visitor sees: a hidden folder at
// the root, such as `.devcontainer/`, and the agents' instructions.
const SETUP_FOLDER = /^\.[^/]+\//;
const SETUP_FILES = ['AGENTS.md'];

const git = (folder, ...words) =>
  execFileSync('git', ['-C', folder, ...words], { encoding: 'utf8' }).trim();

/** Whether a file that is not setup differs between two commits. */
function changesApplication(folder, from, to) {
  const paths = git(folder, 'diff', '--name-only', '--no-renames', '-z', from, to).split('\0');
  return paths.some(
    (path) =>
      path !== '' &&
      !SETUP_FILES.includes(path) &&
      !SETUP_FOLDER.test(path),
  );
}

/** Return how many requests the checkout must satisfy, for GitHub's `event`. */
export function appliedRequests(folder, { event }) {
  if (git(folder, 'rev-parse', '--is-shallow-repository') === 'true') {
    throw new Error('The checkout is shallow: fetch the whole history (fetch-depth: 0).');
  }
  // On a pull request GitHub checks out a merge commit, whose first parent is the default branch.
  const proposed = event === 'pull_request';
  const base = git(folder, 'rev-parse', proposed ? 'HEAD^1' : 'HEAD');
  const start = git(
    folder, 'log', '-1', '--first-parent', '--format=%H', base, '--', '.github/workflows',
  );
  if (start === '') throw new Error('No commit of the default branch holds a workflow.');
  const merged = git(folder, 'rev-list', '--first-parent', `${start}..${base}`)
    .split('\n')
    .filter((commit) => commit !== '' && changesApplication(folder, `${commit}^1`, commit)).length;
  return merged + (proposed && changesApplication(folder, base, 'HEAD') ? 1 : 0);
}
