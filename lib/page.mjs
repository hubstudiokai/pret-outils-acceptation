/** How the checks read a page: as a visitor without JavaScript, from its HTML alone. */

import { JSDOM } from 'jsdom';

/** Throw `message` unless `condition` holds. */
export function must(condition, message) {
  if (!condition) throw new Error(message);
}

/** Return `text` with its plain spaces collapsed; a narrow no-break space counts as no-break. */
export const normal = (text) =>
  (text ?? '').replace(/\u202f/g, '\u00a0').replace(/[ \t\r\n]+/g, ' ').trim();

/** Return `text` with each no-break space shown as `[nbsp]`, so that a message can name it. */
export const shown = (text) => normal(text).replace(/\u00a0/g, '[nbsp]');

/** Open a page, following redirections; return its status, its address and its document. */
export async function open(address, options = {}) {
  const answer = await fetch(address, options);
  const { window } = new JSDOM(await answer.text(), { url: answer.url });
  const { document } = window;
  return { status: answer.status, redirected: answer.redirected, url: answer.url, document, window };
}

/** Send `form` of `page` with `values` by field name, as a browser would. */
export async function send(page, form, values) {
  const data = new page.window.FormData(form);
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  const body = new URLSearchParams([...data].map(([name, value]) => [name, String(value)]));
  const action = new URL(form.getAttribute('action') || page.url, page.url);
  if (form.method === 'post') return open(action, { method: 'POST', body });
  action.search = body.toString();
  return open(action);
}

/** Return the text of the elements whose role is `role`, the empty ones left out. */
export const roleTexts = (document, role) =>
  [...document.querySelectorAll(`[role="${role}"]`)]
    .map((element) => normal(element.textContent))
    .filter((text) => text !== '');

/** Return the text of the labels tied to `field`. */
export const labelOf = (field) => normal([...field.labels].map((each) => each.textContent).join(' '));

/** Return the elements that `field` names in `aria-describedby`. */
export const describedBy = (field) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .map((id) => (id === '' ? null : field.ownerDocument.getElementById(id)))
    .filter((element) => element !== null);

/** Throw unless `page` refuses what was typed in the field `name`, as the project's rules say. */
export function mustRefuse(page, name, what) {
  must(page.status === 422, `${what} must be refused with the status 422; got ${page.status}.`);
  const alerts = [...page.document.querySelectorAll('[role="alert"]')].filter(
    (element) => normal(element.textContent) !== '',
  );
  must(alerts.length > 0, `${what} is refused, but no element role="alert" says why.`);
  const field = page.document.querySelector(`[name="${name}"]`);
  must(field, `${what} is refused, but the form is not shown again.`);
  must(
    field.getAttribute('aria-invalid') === 'true',
    `${what} is refused, but the field "${name}" lacks aria-invalid="true".`,
  );
  const named = (alert) =>
    describedBy(field).some((each) => alert.contains(each) || each.contains(alert));
  must(
    alerts.some(named),
    `${what} is refused, but the aria-describedby of "${name}" does not name the alert's element.`,
  );
  const elsewhere = alerts.find((alert) => !named(alert));
  must(
    elsewhere === undefined,
    `${what} is refused, and the page also shows an alert that is not about "${name}": ` +
      `${elsewhere && shown(elsewhere.outerHTML).slice(0, 200)}. ` +
      'A refusal shows only beside the field it refuses, never in another form of the page.',
  );
}

/** Return the day `iso` (2027-01-01) as the project's rules write it. */
export function frenchDate(iso) {
  const day = new Date(`${iso}T12:00:00Z`);
  const part = (options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(day);
  const number = day.getUTCDate() === 1 ? '1er' : String(day.getUTCDate());
  return `${part({ weekday: 'long' })} ${number} ${part({ month: 'long' })} ${day.getUTCFullYear()}`;
}

/** Throw unless `place` holds a `<time>` for the day `iso`, written as the rules say. */
export function mustShowDay(place, iso, where) {
  const times = [...place.querySelectorAll('time')];
  const wanted = `<time datetime="${iso}">${frenchDate(iso)}</time>`;
  const found = times.find((time) => (time.getAttribute('datetime') ?? '').startsWith(iso));
  const seen = times.map((time) => shown(time.outerHTML)).join(' ') || 'no <time> element';
  must(found, `${where} must show ${wanted}; found ${seen}.`);
  const written = normal(found.textContent).replace(/\u00a0/g, ' ');
  must(written === frenchDate(iso), `${where} must show ${wanted}; found ${seen}.`);
}
