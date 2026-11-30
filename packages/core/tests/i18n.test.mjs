import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const local = specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier);
    return nextResolve(local ? `${specifier}.ts` : specifier, context);
  },
});

const { dateRangeFromPreset, fromIsoDate, fromIsoDateRange, toIsoDateRange } = await import(
  '../src/i18n/date-range.ts'
);
const { toIsoDate } = await import('../src/i18n/dates.ts');

const day = (year, month, date) => new Date(year, month - 1, date);

test('fromIsoDate reads a local calendar date and rejects empty or invalid input', () => {
  assert.deepEqual(fromIsoDate('2026-12-09'), day(2026, 12, 9));
  assert.equal(fromIsoDate(''), undefined);
  assert.equal(fromIsoDate(null), undefined);
  assert.equal(fromIsoDate('2026-13-40'), undefined);
});

test('date ranges round-trip between Date and ISO strings without shifting the day', () => {
  const range = { from: day(2026, 1, 31), to: day(2026, 3, 1) };
  assert.deepEqual(toIsoDateRange(range), { start: '2026-01-31', end: '2026-03-01' });
  assert.deepEqual(fromIsoDateRange(toIsoDateRange(range)), range);
  assert.deepEqual(toIsoDateRange({ from: day(2026, 1, 31) }), { start: '2026-01-31', end: '' });
  assert.deepEqual(toIsoDateRange(undefined), { start: '', end: '' });
  assert.deepEqual(fromIsoDateRange({ start: '', end: '' }), { from: undefined, to: undefined });
});

test('dateRangeFromPreset ends the day before the same date repeats, or on the month end when that date does not exist', () => {
  const iso = (preset, from) => toIsoDate(dateRangeFromPreset(from, preset).to);
  assert.equal(iso({ months: 1 }, day(2026, 1, 15)), '2026-02-14');
  assert.equal(iso({ months: 1 }, day(2026, 1, 28)), '2026-02-27');
  assert.equal(iso({ months: 1 }, day(2026, 1, 29)), '2026-02-28');
  assert.equal(iso({ months: 1 }, day(2026, 1, 31)), '2026-02-28');
  assert.equal(iso({ months: 6 }, day(2026, 8, 31)), '2027-02-28');
  assert.equal(iso({ months: 3 }, day(2026, 11, 30)), '2027-02-28');
  assert.equal(iso({ years: 1 }, day(2024, 2, 29)), '2025-02-28');
  assert.equal(iso({ years: 1 }, day(2026, 3, 1)), '2027-02-28');
  assert.equal(iso('endOfQuarter', day(2026, 2, 10)), '2026-03-31');
  assert.equal(iso('endOfYear', day(2026, 2, 10)), '2026-12-31');
  assert.deepEqual(dateRangeFromPreset(day(2026, 2, 10), 'endOfYear').from, day(2026, 2, 10));
});

const { isActivePath, stripBasePath, withBasePath } = await import('../src/i18n/paths.ts');

test('withBasePath prefixes in-app paths only', () => {
  assert.equal(withBasePath('', '/tasks'), '/tasks');
  assert.equal(withBasePath('/t/acme', '/tasks'), '/t/acme/tasks');
  assert.equal(withBasePath('/t/acme', '/'), '/t/acme');
  assert.equal(withBasePath('/t/acme', '//cdn.example/x'), '//cdn.example/x');
  assert.equal(withBasePath('/t/acme', 'https://example.com'), 'https://example.com');
  assert.equal(withBasePath('/t/acme', '#top'), '#top');
});

test('stripBasePath removes the prefix only at a segment boundary', () => {
  assert.equal(stripBasePath('', '/tasks'), '/tasks');
  assert.equal(stripBasePath('/t/acme', '/t/acme'), '/');
  assert.equal(stripBasePath('/t/acme', '/t/acme/tasks/1'), '/tasks/1');
  assert.equal(stripBasePath('/t/acme', '/t/acme-two/tasks'), '/t/acme-two/tasks');
});

test('isActivePath matches the section by prefix and home only exactly', () => {
  assert.equal(isActivePath('/', '/'), true);
  assert.equal(isActivePath('/tasks', '/'), false);
  assert.equal(isActivePath('/tasks/1', '/tasks'), true);
  assert.equal(isActivePath('/tasks-archive', '/tasks'), false);
  assert.equal(isActivePath('/t/acme', '/t/acme', '/t/acme'), true);
  assert.equal(isActivePath('/t/acme/tasks', '/t/acme', '/t/acme'), false);
});
