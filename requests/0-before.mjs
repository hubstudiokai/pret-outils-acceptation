/** What worked at the starting commit and must still work. */

import { must, normal, open, roleTexts, send } from '../lib/page.mjs';

const TOOLS = [
  'perceuse-a-percussion', 'echelle-telescopique', 'perceuse-a-colonne', 'beche', 'machine-a-pain',
];

/** Return the identifiers of the tools that `page` links to, each once. */
export const toolsOn = (page) => [
  ...new Set(
    [...page.document.querySelectorAll('main a[href]')]
      .map((link) => /^\/outils\/([a-z0-9-]+)$/.exec(new URL(link.href).pathname)?.[1])
      .filter((id) => id !== undefined),
  ),
];

export const checks = [
  {
    name: 'The home page lists every tool',
    rule: 'the home page shows all the tools when nothing is asked',
    async run(site) {
      const page = await open(site);
      must(page.status === 200, `The home page answered ${page.status}.`);
      const missing = TOOLS.filter((id) => !toolsOn(page).includes(id));
      must(missing.length === 0, `The home page has no link to: ${missing.join(', ')}.`);
    },
  },
  {
    name: 'A tool’s page shows its deposit',
    rule: 'CONTRIBUTING.md, « Écriture »',
    async run(site) {
      const page = await open(`${site}/outils/beche`);
      must(page.status === 200, `The page of a tool answered ${page.status}.`);
      const text = normal(page.document.querySelector('main')?.textContent);
      must(text.includes('12,50\u00a0€'), 'The page of « Bêche » lacks its deposit, « 12,50 € ».');
    },
  },
  {
    name: 'A visitor can ask for a tool',
    rule: 'CONTRIBUTING.md, « Formulaires »',
    async run(site) {
      const page = await open(`${site}/outils/beche`);
      const field = page.document.querySelector('[name="firstName"]');
      must(field?.form, 'The page of a tool has no longer its form with the field "firstName".');
      const done = await send(page, field.form, { firstName: 'Noé' });
      must(done.status === 200 && done.redirected, `Asking for a tool answered ${done.status}.`);
      must(
        roleTexts(done.document, 'status').some((text) => text.includes('Votre demande est notée')),
        'Asking for a tool is no longer confirmed in an element role="status".',
      );
    },
  },
];
