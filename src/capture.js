import { getPending, deletePending, addCard, makeCard, allCards, SUBJECTS_BY_EXAM, MISTAKE_TYPES } from './db.js';

const params = new URLSearchParams(location.search);
const pendingId = params.get('id');
let pending = null;
let selSubject = null;
let selType = 'Concept gap';

const examSel = document.getElementById('examSel');
const subjectChips = document.getElementById('subjectChips');
const typeChips = document.getElementById('typeChips');

function chip(label, selected, onClick) {
  const b = document.createElement('button');
  b.className = 'chip' + (selected ? ' sel' : '');
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function renderSubjects() {
  subjectChips.innerHTML = '';
  const subs = SUBJECTS_BY_EXAM[examSel.value] || SUBJECTS_BY_EXAM.OTHER;
  if (!subs.includes(selSubject)) selSubject = subs[0];
  subs.forEach((s) => subjectChips.appendChild(chip(s, s === selSubject, () => { selSubject = s; renderSubjects(); })));
}
function renderTypes() {
  typeChips.innerHTML = '';
  MISTAKE_TYPES.forEach((t) => typeChips.appendChild(chip(t, t === selType, () => { selType = t; renderTypes(); })));
}

async function init() {
  const settings = await chrome.storage.local.get(['exam']);
  const exams = Object.keys(SUBJECTS_BY_EXAM);
  exams.forEach((e) => {
    const o = document.createElement('option');
    o.value = e; o.textContent = e;
    examSel.appendChild(o);
  });
  examSel.value = settings.exam || 'JEE';
  examSel.addEventListener('change', async () => {
    await chrome.storage.local.set({ exam: examSel.value });
    renderSubjects();
  });
  renderSubjects();
  renderTypes();

  // recent chapters from existing cards
  try {
    const cards = await allCards();
    const chapters = [...new Set(cards.map((c) => c.chapter).filter(Boolean))].slice(-6).reverse();
    const rc = document.getElementById('recentChapters');
    chapters.forEach((ch) => rc.appendChild(chip(ch, false, () => { document.getElementById('chapterInput').value = ch; })));
  } catch (e) { /* non-fatal */ }

  if (pendingId) {
    pending = await getPending(pendingId);
    if (pending && pending.imageBlob) {
      document.getElementById('preview').src = URL.createObjectURL(pending.imageBlob);
      document.getElementById('sourceLine').textContent = pending.sourceTitle ? ('Source: ' + pending.sourceTitle) : '';
    } else {
      document.getElementById('msg').textContent = 'Capture nahi mila — ho sakta hai page reload ho gaya ho. Dobara capture karo.';
      document.getElementById('saveBtn').disabled = true;
    }
  }
}
init();

document.getElementById('saveBtn').addEventListener('click', async () => {
  const msg = document.getElementById('msg');
  if (!pending) { msg.textContent = 'Pehle capture karo.'; return; }
  const card = makeCard({
    imageBlob: pending.imageBlob,
    subject: selSubject,
    chapter: document.getElementById('chapterInput').value,
    mistakeType: selType,
    rule: document.getElementById('ruleInput').value,
    exam: examSel.value,
    sourceUrl: pending.sourceUrl,
    sourceTitle: pending.sourceTitle
  });
  await addCard(card);
  await deletePending(pendingId);
  chrome.runtime.sendMessage({ type: 'GALTI_BADGE' });
  msg.textContent = 'Save ho gaya! Ye question kal (Day 1) tumhari Due list me aayega. Dashboard khul raha hai…';
  setTimeout(() => { location.href = chrome.runtime.getURL('src/dashboard.html'); }, 700);
});

document.getElementById('discardBtn').addEventListener('click', async () => {
  if (pendingId) await deletePending(pendingId);
  location.href = chrome.runtime.getURL('src/dashboard.html');
});
