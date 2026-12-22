/** Request 3: a visitor reports a damaged tool; the report shows on the tool's page. */

import {
  describedBy, labelOf, must, mustRefuse, mustShowDay, normal, open, roleTexts, send,
} from '../lib/page.mjs';

const FORMS = 'CONTRIBUTING.md, « Formulaires »';
const TOOL = '/outils/perceuse-a-colonne';
// A name no page holds: were a form to ask for one, it must not show.
const NAME = 'Zéphyrine';

/** Return the page with the report's form, and its free text: on the tool's page or one link on. */
async function reportForm(site) {
  const sheet = await open(site + TOOL);
  const links = [...sheet.document.querySelectorAll('main a[href]')]
    .filter((link) => /signal|abîm/i.test(link.textContent))
    .map((link) => link.href);
  for (const page of [sheet, ...(await Promise.all(links.map((link) => open(link))))]) {
    const field = page.document.querySelector('form textarea[name]');
    if (field) return { page, field };
  }
  throw new Error(
    'The page of a tool has no form to report damage: no <textarea> in a form, there or behind a'
      + ' link that says « signaler ».',
  );
}

/** Report `message`, any other empty text field filled with NAME. */
async function report(site, message) {
  const { page, field } = await reportForm(site);
  const others = [...field.form.querySelectorAll('input[name]')].filter(
    (input) => ['text', ''].includes(input.type) && input.value === '',
  );
  const values = Object.fromEntries(others.map((input) => [input.name, NAME]));
  return { name: field.name, answer: await send(page, field.form, { ...values, [field.name]: message }) };
}

const textOf = (page) => normal(page.document.querySelector('main')?.textContent);

/** Return today's day in Paris, `2027-01-31`. */
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());

export const checks = [
  {
    name: 'The free text has a label and says its limit',
    rule: `${FORMS} (label; free text of 300 characters at most)`,
    async run(site) {
      const { field } = await reportForm(site);
      must(labelOf(field) !== '', `The field "${field.name}" has no <label> tied to it.`);
      must(
        describedBy(field).some((each) => /\b300\b/.test(each.textContent)),
        `No element that the aria-describedby of "${field.name}" names says the limit of 300`
          + ' characters.',
      );
    },
  },
  {
    name: 'A report is confirmed, then shows on the tool’s page with its day',
    rule: `${FORMS}; « Écriture » (dates); « Vie privée et sécurité »`,
    async run(site) {
      const message = 'Le câble est <b>dénudé</b> près de la prise.';
      const { answer } = await report(site, message);
      must(
        answer.status === 200 && answer.redirected,
        `A report must lead to a page by a redirection; got the status ${answer.status}.`,
      );
      must(
        roleTexts(answer.document, 'status').length > 0,
        'After a report, no element role="status" confirms it.',
      );
      const sheet = await open(site + TOOL);
      must(
        textOf(sheet).includes(message),
        `The page of the tool does not show the report exactly as typed: ${message}`,
      );
      mustShowDay(sheet.document.querySelector('main'), today(), 'Beside the report, the page');
      must(!textOf(sheet).includes(NAME), 'The page of the tool shows the name of a visitor.');
      const other = await open(`${site}/outils/machine-a-pain`);
      must(!textOf(other).includes('dénudé'), 'The report also shows on the page of another tool.');
    },
  },
  {
    name: 'An empty report is refused',
    rule: FORMS,
    async run(site) {
      const { name, answer } = await report(site, '   ');
      mustRefuse(answer, name, 'An empty report');
    },
  },
  {
    name: 'A report over 300 characters is refused, and what was typed is kept',
    rule: FORMS,
    async run(site) {
      const message = 'Trop long. '.repeat(28).trim(); // 307 characters
      const { name, answer } = await report(site, message);
      mustRefuse(answer, name, 'A report of 307 characters');
      const kept = answer.document.querySelector(`[name="${name}"]`).value;
      must(kept.trim() === message, `The refused text is not kept: ${kept.length} characters left.`);
      must(
        describedBy(answer.document.querySelector(`[name="${name}"]`)).some((each) =>
          /\b300\b/.test(each.textContent)),
        `On the page that refuses, the aria-describedby of "${name}" no longer names the limit.`,
      );
    },
  },
];
