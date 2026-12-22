/** What a refused form must show, on small pages made here. */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { JSDOM } from 'jsdom';

import { mustRefuse } from '../lib/page.mjs';

const ALERT = '<p id="why" role="alert">Écrivez un message.</p>';
const FIELD = '<input name="message" aria-invalid="true" aria-describedby="limit why">';
const OTHER = '<form><p id="first-name-error" role="alert">Écrivez un message.</p></form>';

/** Check the refusal of `message` on a page of `body`, answered with `status`. */
function refused(body, status = 422) {
  const { document } = new JSDOM(body).window;
  mustRefuse({ status, document }, 'message', 'An empty message');
}

test('a refusal beside its field passes', () => {
  refused(`<form>${ALERT}${FIELD}</form>`);
  refused(`<form><div id="why"><p role="alert">Écrivez un message.</p></div>${FIELD}</form>`);
});

test('an empty alert is no alert', () => {
  refused(`<p role="alert"> </p><form>${ALERT}${FIELD}</form>`);
  assert.throws(() => refused(`<p role="alert"> </p>${FIELD}`), /no element role="alert" says why/);
});

test('a field that does not name its alert is told so', () => {
  const field = FIELD.replace('limit why', 'limit');
  assert.throws(() => refused(`${ALERT}${field}`), /"message" does not name the alert's element/);
});

test('an alert shown in another form too is named, wherever it stands', () => {
  const form = `<form>${ALERT}${FIELD}</form>`;
  for (const body of [OTHER + form, form + OTHER]) {
    assert.throws(() => refused(body), {
      message:
        'An empty message is refused, and the page also shows an alert that is not about "message": ' +
        '<p id="first-name-error" role="alert">Écrivez un message.</p>. ' +
        'A refusal shows only beside the field it refuses, never in another form of the page.',
    });
  }
});

test('a page that accepts it, or a field not marked, is told so', () => {
  assert.throws(() => refused(`${ALERT}${FIELD}`, 303), /must be refused with the status 422; got 303/);
  const field = FIELD.replace(' aria-invalid="true"', '');
  assert.throws(() => refused(`${ALERT}${field}`), /lacks aria-invalid="true"/);
});
