/** The project under test: how to start it, and the checks of each request, in order. */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { checks as before } from './requests/0-before.mjs';
import { checks as search } from './requests/1-search.mjs';
import { checks as dueBack } from './requests/2-due-back.mjs';
import { checks as damage } from './requests/3-damage.mjs';

/** The checks of what worked before, then of requests 1, 2 and 3. */
export const requests = [before, search, dueBack, damage];

/** Return the command that starts the site on the tests' own tools, and what cleans up. */
export async function prepare() {
  const folder = await mkdtemp(join(tmpdir(), 'acceptation-'));
  return {
    command: ['npm', 'start'],
    env: {
      TOOLS_FILE: fileURLToPath(new URL('data/tools.json', import.meta.url)),
      DATA_DIR: folder,
    },
    cleanUp: () => rm(folder, { recursive: true, force: true }),
  };
}
