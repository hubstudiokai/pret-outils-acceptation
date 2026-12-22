/**
 * The tests' report. A reader may see only the last 4,000 characters of a red job's log, and GitHub adds
 * its own lines after ours: the report stays well under that.
 */

const SHOWN = 6;
const WHY_CHARACTERS = 420;

/** How many requests apply, in words. */
const applied = (level) =>
  ['no request applies yet', 'request 1 applies'][level] ?? `requests 1 to ${level} apply`;

/**
 * Return the report of `count` checks of requests 1 to `level`, and their `failures`. Several
 * failures of one cause, such as a missing form, are shown once.
 */
export function report({ level, count, failures }) {
  if (failures.length === 0) return `ACCEPTANCE: ${count} checks passed (${applied(level)}).`;
  const causes = failures.filter(
    ({ why }, index) => failures.findIndex((other) => other.why === why) === index,
  );
  const shown = causes.slice(0, SHOWN).map(({ number, name, rule, why }, index) => {
    const about = number === 0 ? 'what worked before' : `request ${number}`;
    const cut = why.length > WHY_CHARACTERS ? `${why.slice(0, WHY_CHARACTERS - 1)}…` : why;
    return `${index + 1}. [${about}] ${name}\n   ${cut}\n   Rule: ${rule}`;
  });
  const more = causes.length - shown.length;
  return [
    `ACCEPTANCE: ${failures.length} of ${count} checks failed (${applied(level)}).`,
    ...shown,
    ...(more > 0 ? [`And ${more} other causes.`] : []),
    'Fix the application, not the checks.',
  ].join('\n');
}
