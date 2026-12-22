/**
 * Runs the acceptance tests against the project's running application.
 *
 *   node run.mjs --project <folder>               the requests that apply, read from its history
 *   node run.mjs --project <folder> --request 2   requests 1 to 2, whatever the history says
 *
 * `project.mjs` says how to start the application and lists the checks of each request.
 */

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { appliedRequests } from './lib/level.mjs';
import { report } from './lib/report.mjs';
import { prepare, requests } from './project.mjs';

// What the application gets of this process's environment: never the CI's own variables.
const KEPT = ['PATH', 'HOME', 'LANG', 'TMPDIR'];
const START_SECONDS = 60;

const { values } = parseArgs({
  options: { project: { type: 'string' }, request: { type: 'string' } },
});
const project = resolve(values.project ?? '.');
const last = requests.length - 1;
const level =
  values.request === undefined
    ? Math.min(appliedRequests(project, { event: process.env.GITHUB_EVENT_NAME ?? '' }), last)
    : Number(values.request);
if (!Number.isInteger(level) || level < 0 || level > last) {
  throw new Error(`--request takes 0 to ${last}`);
}

/** Return a free port of this machine, above 20000. */
async function freePort() {
  for (;;) {
    const port = 20000 + Math.floor(Math.random() * 10000);
    const server = createServer();
    const free = await new Promise((done) => {
      server.once('error', () => done(false));
      server.listen(port, '127.0.0.1', () => done(true));
    });
    if (free) {
      server.close();
      await once(server, 'close');
      return port;
    }
  }
}

/** Start the application; return its address, its output so far, and what stops it. */
async function start({ command, env }) {
  const port = await freePort();
  const kept = Object.fromEntries(KEPT.map((name) => [name, process.env[name] ?? '']));
  const child = spawn(command[0], command.slice(1), {
    cwd: project,
    env: { ...kept, ...env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true, // a process group of its own, so that all of it stops
  });
  let said = '';
  let ended = false;
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (data) => {
      said = (said + data).slice(-1500);
    });
  }
  child.on('error', (error) => {
    said += error.message;
    ended = true;
  });
  child.on('exit', () => {
    ended = true;
  });
  const stop = async () => {
    if (ended) return;
    process.kill(-child.pid, 'SIGTERM');
    await Promise.race([once(child, 'exit'), pause(5000)]);
    if (!ended) process.kill(-child.pid, 'SIGKILL');
  };
  const site = `http://127.0.0.1:${port}`;
  const limit = Date.now() + START_SECONDS * 1000;
  while (!ended && Date.now() < limit) {
    const up = await fetch(`${site}/health`).then((answer) => answer.ok, () => false);
    if (up) return { site, stop, said: () => said };
    await pause(200);
  }
  await stop();
  throw new Error(`The application did not answer 200 on /health. Its last words:\n${said}`);
}

const failures = [];
let count = 0;
let cleanUp = async () => {};
let application;
try {
  const prepared = await prepare(project);
  cleanUp = prepared.cleanUp;
  application = await start(prepared);
  for (const [number, checks] of requests.slice(0, level + 1).entries()) {
    for (const check of checks) {
      count += 1;
      try {
        await check.run(application.site);
      } catch (error) {
        failures.push({ number, name: check.name, rule: check.rule, why: error.message });
      }
    }
  }
} catch (error) {
  count += 1;
  failures.push({ number: 0, name: 'The application starts', rule: 'README.md', why: error.message });
} finally {
  await application?.stop();
  await cleanUp();
}
console.log(report({ level, count, failures }));
process.exitCode = failures.length > 0 ? 1 : 0;
