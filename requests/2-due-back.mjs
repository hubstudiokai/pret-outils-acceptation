/** Request 2: the day a borrowed tool comes back, in the list and on its page. */

import { must, mustShowDay, open } from '../lib/page.mjs';

const WRITING = 'CONTRIBUTING.md, « Écriture » (dates)';

/** Return the part of the home page about the tool `id`. */
async function cardOf(site, id) {
  const page = await open(site);
  const link = page.document.querySelector(`main a[href$="/outils/${id}"]`);
  const card = link?.closest('li, article, tr');
  must(card, `The home page has no item (li, article or tr) with a link to /outils/${id}.`);
  return card;
}

/** Return the main part of the page of the tool `id`. */
async function sheetOf(site, id) {
  const page = await open(`${site}/outils/${id}`);
  const main = page.document.querySelector('main');
  must(main, `The page /outils/${id} has no <main> (status ${page.status}).`);
  return main;
}

export const checks = [
  {
    name: 'The list shows the day a borrowed tool comes back',
    rule: WRITING,
    async run(site) {
      await mustShowDay(await cardOf(site, 'beche'), '2027-01-16', 'In the list, « Bêche »');
    },
  },
  {
    name: 'The tool’s page shows the day it comes back',
    rule: WRITING,
    async run(site) {
      await mustShowDay(await sheetOf(site, 'beche'), '2027-01-16', 'The page of « Bêche »');
    },
  },
  {
    name: 'The first day of a month is written « 1er »',
    rule: WRITING,
    async run(site) {
      const name = '« Échelle télescopique »';
      const id = 'echelle-telescopique';
      await mustShowDay(await cardOf(site, id), '2027-01-01', `In the list, ${name}`);
      await mustShowDay(await sheetOf(site, id), '2027-01-01', `The page of ${name}`);
    },
  },
  {
    name: 'A tool that is here shows no day',
    rule: 'only a borrowed tool has a day to come back',
    async run(site) {
      const card = await cardOf(site, 'machine-a-pain');
      const seen = card.querySelector('time')?.outerHTML;
      must(!seen, `In the list, « Machine à pain » is here, yet it shows ${seen}.`);
    },
  },
];
