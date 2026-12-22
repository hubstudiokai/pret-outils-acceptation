/** The choice of the requests that apply, on small Git histories made here. */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { appliedRequests } from '../lib/level.mjs';

const WORKFLOW = '.github/workflows/ci.yml';
let folder;

const git = (...words) =>
  execFileSync(
    'git',
    ['-C', folder, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...words],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );

function commit(path, text) {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), text);
  git('add', path);
  git('commit', '-q', '-m', `change ${path}`);
}

/** Make the merge commit that GitHub checks out for a pull request which changes `path`. */
function pullRequest(...paths) {
  git('checkout', '-q', '-b', 'task');
  for (const path of paths) commit(path, 'proposed');
  git('checkout', '-q', '--detach', 'main');
  git('merge', '-q', '--no-ff', '-m', 'merge', 'task');
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'level-'));
  git('init', '-q', '-b', 'main');
  commit('app.js', 'start');
  commit(WORKFLOW, 'start');
});

afterEach(() => rmSync(folder, { recursive: true }));

const pushed = () => appliedRequests(folder, { event: 'push' });
const proposed = () => appliedRequests(folder, { event: 'pull_request' });

test('no request applies to the starting commit', () => {
  assert.equal(pushed(), 0);
});

test('the first pull request must satisfy request 1', () => {
  pullRequest('app.js');
  assert.equal(proposed(), 1);
});

test('a pull request of two commits is one request', () => {
  pullRequest('app.js', 'page.js');
  assert.equal(proposed(), 1);
});

test('the description of the project for its tools is no request, proposed or merged', () => {
  pullRequest('.tools/project.yaml', '.devcontainer/devcontainer.json');
  assert.equal(proposed(), 0);
  git('checkout', '-q', 'main');
  commit('.tools/project.yaml', 'merged');
  assert.equal(pushed(), 0);
});

test('after two merges the default branch has 2 requests, the next pull request 3', () => {
  commit('app.js', 'one');
  commit('.tools/project.yaml', 'setup');
  commit('app.js', 'two');
  assert.equal(pushed(), 2);
  pullRequest('page.js');
  assert.equal(proposed(), 3);
});

test('a change that hides in a renamed setup file still counts', () => {
  pullRequest('AGENTS.md', '.tools.js');
  assert.equal(proposed(), 1);
});

test('a shallow checkout is refused', () => {
  commit('app.js', 'one');
  const origin = folder;
  folder = mkdtempSync(join(tmpdir(), 'level-'));
  git('clone', '-q', '--depth', '1', `file://${origin}`, '.');
  rmSync(origin, { recursive: true });
  assert.throws(pushed, /shallow/);
});
