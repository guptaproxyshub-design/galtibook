import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERVALS,
  addDays,
  cardsToCsv,
  escapeHtml,
  filterCards,
  isDue,
  makeCard,
  parseBackup,
  patternCounts,
  reviewCard,
  startOfDay,
  summarizeCards
} from '../src/db.js';

const now = new Date('2026-12-30T10:00:00+05:30').getTime();

function card(overrides = {}) {
  return {
    id: 'c1',
    subject: 'Physics',
    chapter: 'Friction',
    mistakeType: 'Silly / Calculation',
    rule: 'Diagram first',
    exam: 'JEE',
    createdAt: now,
    stage: 0,
    dueAt: addDays(now, 1),
    attempts: 0,
    stillWrong: 0,
    done: false,
    ...overrides
  };
}

test('makeCard schedules first revision tomorrow', () => {
  const made = makeCard({ subject: 'Physics', chapter: '  Friction  ', rule: '  Sign check  ' });
  assert.equal(made.chapter, 'Friction');
  assert.equal(made.rule, 'Sign check');
  assert.equal(made.stage, 0);
  assert.equal(made.dueAt, addDays(made.createdAt, INTERVALS[0]));
});

test('reviewCard advances intervals and masters after final stage', () => {
  let current = card();
  for (const expectedStage of [1, 2, 3]) {
    current = reviewCard(current, true, now);
    assert.equal(current.stage, expectedStage);
    assert.equal(current.dueAt, addDays(now, INTERVALS[expectedStage]));
    assert.equal(current.done, false);
  }
  current = reviewCard(current, true, now);
  assert.equal(current.done, true);
  assert.equal(current.dueAt, Infinity);
  assert.equal(current.attempts, 4);
});

test('wrong review returns tomorrow without losing stage', () => {
  const reviewed = reviewCard(card({ stage: 2, attempts: 3, stillWrong: 1 }), false, now);
  assert.equal(reviewed.stage, 2);
  assert.equal(reviewed.dueAt, addDays(now, 1));
  assert.equal(reviewed.attempts, 4);
  assert.equal(reviewed.stillWrong, 2);
});

test('isDue includes today and excludes mastered/future cards', () => {
  assert.equal(isDue(card({ dueAt: startOfDay(now) }), now), true);
  assert.equal(isDue(card({ dueAt: addDays(now, 1) }), now), false);
  assert.equal(isDue(card({ dueAt: startOfDay(now), done: true }), now), false);
});

test('filterCards searches text, status and sorts repeat mistakes', () => {
  const cards = [
    card({ id: 'a', chapter: 'Friction', rule: 'diagram first', stillWrong: 1, dueAt: startOfDay(now) }),
    card({ id: 'b', subject: 'Chemistry', chapter: 'Mole Concept', rule: 'units check', stillWrong: 4 }),
    card({ id: 'c', chapter: 'Rotation', rule: 'diagram first', done: true, dueAt: Infinity })
  ];
  assert.deepEqual(filterCards(cards, { query: 'diagram', now }).map((c) => c.id), ['a', 'c']);
  assert.deepEqual(filterCards(cards, { status: 'due', now }).map((c) => c.id), ['a']);
  assert.deepEqual(filterCards(cards, { sort: 'mostWrong', now }).map((c) => c.id), ['b', 'a', 'c']);
});

test('summarizeCards reports useful student insights', () => {
  const cards = [
    card({ id: 'a', dueAt: startOfDay(now), attempts: 4, stillWrong: 1, lastReviewedAt: now }),
    card({ id: 'b', subject: 'Chemistry', chapter: 'Mole Concept', done: true, dueAt: Infinity, attempts: 4, stillWrong: 0 })
  ];
  const summary = summarizeCards(cards, now);
  assert.equal(summary.due, 1);
  assert.equal(summary.active, 1);
  assert.equal(summary.mastered, 1);
  assert.equal(summary.accuracy, 88);
  assert.equal(summary.topChapter[0], 'Friction');
});

test('patternCounts and CSV export are analysis-ready', () => {
  const cards = [card({ rule: 'Check, then calculate' }), card({ id: 'c2', subject: 'Chemistry' })];
  assert.equal(patternCounts(cards).bySubject.Physics, 1);
  const csv = cardsToCsv(cards);
  assert.match(csv, /^id,exam,subject,chapter/);
  assert.match(csv, /"Check, then calculate"/);
});

test('parseBackup accepts old array and new wrapped backups, rejects junk', () => {
  const oldBackup = parseBackup([{ id: 'x', subject: 'Physics', imageDataUrl: 'data:image/png;base64,abc' }]);
  assert.equal(oldBackup[0].id, 'x');
  assert.equal(oldBackup[0].imageDataUrl, 'data:image/png;base64,abc');

  const wrapped = parseBackup({ app: 'GaltiBook', cards: [{ id: 'y', done: true, dueAt: null }] });
  assert.equal(wrapped[0].dueAt, Infinity);

  assert.throws(() => parseBackup({ nope: true }), /Backup format/);
  assert.equal(parseBackup([null, 'bad', { id: 'ok' }]).length, 1);
});

test('escapeHtml neutralizes user text before dashboard rendering', () => {
  assert.equal(escapeHtml('<img src=x onerror="boom">'), '&lt;img src=x onerror=&quot;boom&quot;&gt;');
});
