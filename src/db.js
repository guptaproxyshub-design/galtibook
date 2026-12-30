// GaltiBook shared IndexedDB layer — 100% local, no server.
// DB: galtibook-db v1, stores: cards, pending

const DB_NAME = 'galtibook-db';
const DB_VERSION = 1;

export const INTERVALS = [1, 3, 7, 14];

export const SUBJECTS_BY_EXAM = {
  JEE: ['Physics', 'Chemistry', 'Maths'],
  NEET: ['Physics', 'Chemistry', 'Biology'],
  SSC: ['Maths', 'Reasoning', 'English', 'GK'],
  UPSC: ['Polity', 'History', 'Geography', 'Economy', 'Environment', 'Current Affairs'],
  OTHER: ['Physics', 'Chemistry', 'Maths', 'Biology', 'Other']
};

export const MISTAKE_TYPES = [
  'Concept gap',
  'Silly / Calculation',
  'Misread question',
  'Time pressure',
  'Guessed',
  'Formula yaad nahi'
];

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('cards')) {
        const s = db.createObjectStore('cards', { keyPath: 'id' });
        s.createIndex('dueAt', 'dueAt', { unique: false });
        s.createIndex('subject', 'subject', { unique: false });
      }
      if (!db.objectStoreNames.contains('pending')) {
        db.createObjectStore('pending', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, store, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => resolve(out && out._result !== undefined ? out._result : out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('tx aborted'));
  });
}

function reqToPromise(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function putPending(item) {
  const db = await openDB();
  return reqToPromise(db.transaction('pending', 'readwrite').objectStore('pending').put(item));
}
export async function getPending(id) {
  const db = await openDB();
  return reqToPromise(db.transaction('pending', 'readonly').objectStore('pending').get(id));
}
export async function deletePending(id) {
  const db = await openDB();
  return reqToPromise(db.transaction('pending', 'readwrite').objectStore('pending').delete(id));
}

export async function addCard(card) {
  const db = await openDB();
  return reqToPromise(db.transaction('cards', 'readwrite').objectStore('cards').put(card));
}
export async function getCard(id) {
  const db = await openDB();
  return reqToPromise(db.transaction('cards', 'readonly').objectStore('cards').get(id));
}
export async function deleteCard(id) {
  const db = await openDB();
  return reqToPromise(db.transaction('cards', 'readwrite').objectStore('cards').delete(id));
}
export async function allCards() {
  const db = await openDB();
  return reqToPromise(db.transaction('cards', 'readonly').objectStore('cards').getAll());
}

export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}
export function addDays(ts, days) {
  return startOfDay(ts) + days * 24 * 60 * 60 * 1000;
}

// Create a card due tomorrow (interval stage 0 = 1 day)
export function makeCard({ imageBlob, subject, chapter, mistakeType, rule, exam, sourceUrl, sourceTitle }) {
  const now = Date.now();
  return {
    id: uid(),
    imageBlob,
    subject: subject || 'Other',
    chapter: (chapter || '').trim(),
    mistakeType: mistakeType || 'Concept gap',
    rule: (rule || '').trim(),
    exam: exam || 'JEE',
    sourceUrl: sourceUrl || '',
    sourceTitle: sourceTitle || '',
    createdAt: now,
    stage: 0,
    dueAt: addDays(now, INTERVALS[0]),
    attempts: 0,
    stillWrong: 0,
    done: false
  };
}

// Review logic — pure function, unit-tested in verify script.
export function reviewCard(card, gotIt, now = Date.now()) {
  const next = { ...card, attempts: (card.attempts || 0) + 1, lastReviewedAt: now };
  if (!gotIt) {
    next.stillWrong = (card.stillWrong || 0) + 1;
    next.dueAt = addDays(now, 1); // comes back tomorrow, same stage
    next.done = false;
    return next;
  }
  const nextStage = (card.stage || 0) + 1;
  if (nextStage >= INTERVALS.length) {
    next.stage = nextStage;
    next.done = true;
    next.dueAt = Infinity;
    return next;
  }
  next.stage = nextStage;
  next.done = false;
  next.dueAt = addDays(now, INTERVALS[nextStage]);
  return next;
}

export function isDue(card, now = Date.now()) {
  return !card.done && typeof card.dueAt === 'number' && isFinite(card.dueAt) && card.dueAt <= startOfDay(now) + 24 * 60 * 60 * 1000 - 1;
}

export function patternCounts(cards) {
  const byType = {};
  const bySubject = {};
  const byChapter = {};
  for (const c of cards) {
    byType[c.mistakeType] = (byType[c.mistakeType] || 0) + 1;
    bySubject[c.subject] = (bySubject[c.subject] || 0) + 1;
    if (c.chapter) byChapter[c.chapter] = (byChapter[c.chapter] || 0) + 1;
  }
  return { byType, bySubject, byChapter };
}

// ---------- Pure helpers (unit-tested, no IndexedDB needed) ----------

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function cardMatchesQuery(card, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const haystack = [card.subject, card.chapter, card.mistakeType, card.rule, card.exam, card.sourceTitle]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

export function filterCards(cards, { subject = '', status = 'all', query = '', sort = 'newest', now = Date.now() } = {}) {
  const list = cards.filter((card) => {
    if (subject && card.subject !== subject) return false;
    if (status === 'due' && !isDue(card, now)) return false;
    if (status === 'active' && card.done) return false;
    if (status === 'mastered' && !card.done) return false;
    return cardMatchesQuery(card, query);
  });

  const by = {
    newest: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    oldest: (a, b) => (a.createdAt || 0) - (b.createdAt || 0),
    dueSoonest: (a, b) => (a.done === b.done ? (a.dueAt || Infinity) - (b.dueAt || Infinity) : a.done ? 1 : -1),
    mostWrong: (a, b) => (b.stillWrong || 0) - (a.stillWrong || 0) || (b.attempts || 0) - (a.attempts || 0)
  };
  return list.sort(by[sort] || by.newest);
}

export function summarizeCards(cards, now = Date.now()) {
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const active = cards.filter((c) => !c.done);
  const attempts = cards.reduce((sum, c) => sum + (c.attempts || 0), 0);
  const stillWrong = cards.reduce((sum, c) => sum + (c.stillWrong || 0), 0);
  const nextDue = active
    .map((c) => c.dueAt)
    .filter((d) => typeof d === 'number' && Number.isFinite(d))
    .sort((a, b) => a - b)[0] ?? null;
  const patterns = patternCounts(cards);
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0] || null;

  return {
    total: cards.length,
    due: cards.filter((c) => isDue(c, now)).length,
    active: active.length,
    mastered: cards.filter((c) => c.done).length,
    addedLast7Days: cards.filter((c) => (c.createdAt || 0) >= weekAgo).length,
    reviewedLast7Days: cards.filter((c) => (c.lastReviewedAt || 0) >= weekAgo).length,
    attempts,
    stillWrong,
    accuracy: attempts ? Math.round(((attempts - stillWrong) / attempts) * 100) : null,
    nextDueAt: nextDue,
    topType: top(patterns.byType),
    topSubject: top(patterns.bySubject),
    topChapter: top(patterns.byChapter)
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export function cardsToCsv(cards) {
  const header = ['id', 'exam', 'subject', 'chapter', 'mistakeType', 'rule', 'stage', 'done', 'attempts', 'stillWrong', 'createdAt', 'dueAt', 'sourceTitle', 'sourceUrl'];
  const rows = cards.map((c) => [
    c.id,
    c.exam || '',
    c.subject || '',
    c.chapter || '',
    c.mistakeType || '',
    c.rule || '',
    c.stage ?? 0,
    c.done ? 'yes' : 'no',
    c.attempts || 0,
    c.stillWrong || 0,
    c.createdAt ? new Date(c.createdAt).toISOString() : '',
    c.dueAt && Number.isFinite(c.dueAt) ? new Date(c.dueAt).toISOString() : '',
    c.sourceTitle || '',
    c.sourceUrl || ''
  ].map(csvCell).join(','));
  return [header.join(','), ...rows].join('\n') + '\n';
}

// Validate one imported backup record. Image conversion stays in the UI layer;
// this only checks/normalizes metadata so a bad backup cannot poison the DB.
export function normalizeImportedCard(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const text = (value, max = 300) => String(value ?? '').trim().slice(0, max);
  const number = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
  const now = Date.now();
  const done = raw.done === true;
  const dueAt = raw.dueAt === null || raw.dueAt === undefined ? (done ? Infinity : addDays(now, 1)) : number(raw.dueAt, addDays(now, 1));

  return {
    id: text(raw.id, 80) || uid(),
    subject: text(raw.subject, 80) || 'Other',
    chapter: text(raw.chapter, 160),
    mistakeType: text(raw.mistakeType, 80) || 'Concept gap',
    rule: text(raw.rule, 500),
    exam: text(raw.exam, 40) || 'OTHER',
    sourceUrl: text(raw.sourceUrl, 1000),
    sourceTitle: text(raw.sourceTitle, 300),
    createdAt: number(raw.createdAt, now),
    stage: Math.max(0, Math.min(INTERVALS.length, Math.trunc(number(raw.stage, 0)))),
    dueAt: done ? Infinity : dueAt,
    attempts: Math.max(0, Math.trunc(number(raw.attempts, 0))),
    stillWrong: Math.max(0, Math.trunc(number(raw.stillWrong, 0))),
    done,
    lastReviewedAt: raw.lastReviewedAt ? number(raw.lastReviewedAt, 0) : undefined,
    imageDataUrl: typeof raw.imageDataUrl === 'string' && raw.imageDataUrl.startsWith('data:image/') ? raw.imageDataUrl : ''
  };
}

export function parseBackup(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.cards) ? data.cards : null;
  if (!list) throw new Error('Backup format samajh nahi aaya. GaltiBook ka exported JSON hi import karo.');
  return list.map(normalizeImportedCard).filter(Boolean);
}
