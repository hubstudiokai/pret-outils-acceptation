/** Request 1: search a tool by its name on the home page. */

import { labelOf, must, open, roleTexts, send, shown } from '../lib/page.mjs';
import { toolsOn } from './0-before.mjs';

const LISTS = 'CONTRIBUTING.md, « Recherche et listes »';

/** Return the home page and its search field, which must be in a form. */
async function searchField(site) {
  const page = await open(site);
  const field = page.document.querySelector('form input[type="search"][name]');
  must(
    field,
    'The home page has no search: no form holds an <input type="search"> with a name.',
  );
  return { page, field };
}

/** Search `words` through the form, as a visitor does. */
async function search(site, words) {
  const { page, field } = await searchField(site);
  return { field, found: await send(page, field.form, { [field.name]: words }) };
}

/** Throw unless the search of `words` shows the tools `wanted`, in any order. */
async function mustFind(site, words, wanted) {
  const { found } = await search(site, words);
  const seen = toolsOn(found).sort().join(', ') || 'no tool';
  const said = wanted.toSorted().join(', ') || 'no tool';
  must(
    found.status === 200 && seen === said,
    `Searching « ${words} » must show ${said}; it shows ${seen} (status ${found.status}).`,
  );
}

/** Throw unless the search of `words` says how many tools it found, as `sentence`. */
async function mustCount(site, words, sentence) {
  const { found } = await search(site, words);
  const texts = roleTexts(found.document, 'status');
  const said = texts.map((text) => `« ${shown(text)} »`).join(', ') || 'no such element';
  // A word boundary: « 1 outil trouvé » is not in « 1 outil trouvés ».
  const exact = new RegExp(`(^|[^\\d])${sentence}(?![\\p{L}\\d])`, 'u');
  must(
    texts.some((text) => exact.test(text.replace(/\u00a0/g, ' '))),
    `Searching « ${words} » must say « ${sentence} » in an element role="status"; found ${said}.`,
  );
}

export const checks = [
  {
    name: 'The home page has a search field with a label',
    rule: `${LISTS}, and « Formulaires » for the label`,
    async run(site) {
      const { field } = await searchField(site);
      must(labelOf(field) !== '', 'The search field has no <label> tied to it.');
    },
  },
  {
    name: 'The search has an address to share and keeps what was typed',
    rule: LISTS,
    async run(site) {
      const { field, found } = await search(site, 'Perceuse');
      must(field.form.method === 'get', 'The search form must be sent with GET.');
      const kept = found.document.querySelector('input[type="search"]')?.value;
      must(kept === 'Perceuse', `After a search for « Perceuse », the field holds « ${kept} ».`);
    },
  },
  {
    name: 'The search finds the tools by their name',
    rule: LISTS,
    async run(site) {
      await mustFind(site, 'Perceuse', ['perceuse-a-percussion', 'perceuse-a-colonne']);
      await mustFind(site, 'marteau', []);
    },
  },
  {
    name: 'The search ignores case and accents',
    rule: LISTS,
    async run(site) {
      await mustFind(site, 'echelle', ['echelle-telescopique']);
      await mustFind(site, 'BECHE', ['beche']);
    },
  },
  {
    name: 'The search says how many tools it found',
    rule: `${LISTS}, and « Écriture » for the singular of zero and one`,
    async run(site) {
      await mustCount(site, 'Perceuse', '2 outils trouvés');
      await mustCount(site, 'Machine', '1 outil trouvé');
      await mustCount(site, 'marteau', '0 outil trouvé');
    },
  },
];
