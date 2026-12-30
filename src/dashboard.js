import {
  allCards,
  addCard,
  deleteCard,
  isDue,
  reviewCard,
  patternCounts,
  makeCard,
  putPending,
  uid,
  SUBJECTS_BY_EXAM,
  escapeHtml,
  filterCards,
  summarizeCards,
  cardsToCsv,
  parseBackup
} from './db.js';

let cards = [];
let deckQueue = [];
let deckIdx = 0;
const urlByBlob = new Map();
const $ = (id) => document.getElementById(id);

function imgUrl(blob) {
  if (!blob) return '';
  if (!urlByBlob.has(blob)) urlByBlob.set(blob, URL.createObjectURL(blob));
  return urlByBlob.get(blob);
}

function clearImageUrls() {
  for (const url of urlByBlob.values()) URL.revokeObjectURL(url);
  urlByBlob.clear();
}

function setStatus(message, isError = false) {
  const el = $('statusMsg');
  el.textContent = message || '';
  el.style.color = isError ? '#e03131' : '#2b8a3e';
  el.style.fontWeight = message ? '700' : '400';
}

function formatDate(ts) {
  if (!ts || !Number.isFinite(ts)) return '–';
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

async function refresh() {
  clearImageUrls();
  cards = await allCards();
  cards.sort((a, b) => b.createdAt - a.createdAt);

  const summary = summarizeCards(cards);
  $('dueStat').textContent = summary.due;
  $('totalStat').textContent = summary.active;
  $('doneStat').textContent = summary.mastered;
  $('topTypeStat').textContent = summary.topType ? summary.topType[0].split(' /')[0] + ' ×' + summary.topType[1] : '–';
  $('weekStat').textContent = summary.addedLast7Days;
  $('accuracyStat').textContent = summary.accuracy === null ? '–' : summary.accuracy + '%';
  $('nextDueStat').textContent = formatDate(summary.nextDueAt);

  renderPatterns();
  deckQueue = cards.filter((c) => isDue(c));
  deckIdx = 0;
  renderDeck();
  renderLibrary();
  chrome.runtime.sendMessage({ type: 'GALTI_BADGE' });
}

function renderPatterns() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthCards = cards.filter((c) => c.createdAt >= monthStart.getTime());

  if (!monthCards.length) {
    $('patterns').textContent = 'Is mahine abhi koi galti nahi — pehla mock analysis karke capture karo.';
    return;
  }

  const pat = patternCounts(monthCards);
  const line = (obj) => Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${escapeHtml(k)} ×${v}`)
    .join(' &nbsp;•&nbsp; ');

  $('patterns').innerHTML =
    `<div><b>Galti type:</b> ${line(pat.byType)}</div>` +
    `<div class="mt"><b>Subject:</b> ${line(pat.bySubject)}</div>` +
    (Object.keys(pat.byChapter).length ? `<div class="mt"><b>Chapter:</b> ${line(pat.byChapter)}</div>` : '');
}

function pill(text) {
  const span = document.createElement('span');
  span.className = 'pill';
  span.textContent = text;
  return span;
}

function renderDeck() {
  const has = deckQueue.length > 0 && deckIdx < deckQueue.length;
  $('deckEmpty').classList.toggle('hidden', has);
  if (deckQueue.length && deckIdx >= deckQueue.length) {
    $('deckEmpty').textContent = 'Aaj ka deck khatam! Baaki galtiyan apne din par aayengi. 🎉';
  } else if (!deckQueue.length) {
    $('deckEmpty').textContent = 'Aaj kuch due nahi hai. Naya mock do, galtiyan capture karo — wo apne din par yahan aa jayengi. 🎉';
  }
  $('deckCard').classList.toggle('hidden', !has);
  if (!has) return;

  const c = deckQueue[deckIdx];
  const meta = $('deckMeta');
  meta.replaceChildren(pill(c.subject), pill(c.mistakeType));
  if (c.chapter) meta.appendChild(pill(c.chapter));
  $('deckCount').textContent = (deckIdx + 1) + ' / ' + deckQueue.length;
  $('deckImg').src = imgUrl(c.imageBlob);
  $('deckReveal').classList.add('hidden');
  $('revealBtn').classList.remove('hidden');
  $('deckRule').textContent = c.rule
    ? ('Mera rule: ' + c.rule)
    : 'Is galti par koi rule nahi likha tha. Ab aa gaya ho to rule soch ke agli galti me likhna.';
}

function revealDeck() {
  if (!$('deckCard').classList.contains('hidden')) {
    $('deckReveal').classList.remove('hidden');
    $('revealBtn').classList.add('hidden');
  }
}

$('revealBtn').addEventListener('click', revealDeck);

async function deckReview(gotIt) {
  const c = deckQueue[deckIdx];
  if (!c) return;
  await addCard(reviewCard(c, gotIt));
  setStatus(gotIt ? 'Badhaai ho — ye galti agle interval par chali gayi.' : 'Koi baat nahi — ye galti kal phir aayegi.');
  await refresh();
}

$('gotBtn').addEventListener('click', () => deckReview(true));
$('stillBtn').addEventListener('click', () => deckReview(false));
$('skipBtn').addEventListener('click', () => { deckIdx++; renderDeck(); });

document.addEventListener('keydown', (event) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const key = event.key.toLowerCase();
  if (key === 'r') revealDeck();
  if (key === '1' && !$('deckReveal').classList.contains('hidden')) deckReview(true);
  if (key === '2' && !$('deckReveal').classList.contains('hidden')) deckReview(false);
  if (key === 's') { deckIdx++; renderDeck(); }
});

function renderLibrary() {
  const lib = $('library');
  lib.replaceChildren();

  const list = filterCards(cards, {
    subject: $('filterSel').value,
    status: $('statusSel').value,
    query: $('searchInput').value,
    sort: $('sortSel').value
  });

  $('libCount').textContent = list.length + ' / ' + cards.length + ' dikh rahi hain';
  $('libEmpty').style.display = list.length ? 'none' : 'block';
  $('libEmpty').textContent = cards.length
    ? 'Is search/filter me koi galti nahi mili. Filter badal ke dekho.'
    : 'Abhi koi galti save nahi hai.';

  for (const c of list) {
    const card = document.createElement('div');
    card.className = 'qcard';

    const img = document.createElement('img');
    img.alt = 'Saved mistake question';
    img.src = imgUrl(c.imageBlob);
    card.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.append(pill(c.subject), pill(c.mistakeType));
    if (c.done) meta.appendChild(pill('Mastered ✅'));

    const chapter = document.createElement('div');
    chapter.textContent = c.chapter || '';
    chapter.style.fontWeight = '700';
    meta.appendChild(chapter);

    const detail = document.createElement('div');
    detail.className = 'muted small';
    const dueText = c.done ? 'Mastered ✅' : 'Due: ' + formatDate(c.dueAt);
    detail.textContent = `${dueText} • Attempts ${c.attempts || 0} • Repeat galti ${c.stillWrong || 0}` + (c.rule ? ' • ' + c.rule : '');
    meta.appendChild(detail);

    const actions = document.createElement('div');
    actions.className = 'row';
    actions.style.marginTop = '8px';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn secondary small';
    editBtn.style.cssText = 'padding:6px 10px;font-size:12px';
    editBtn.textContent = 'Rule edit';
    editBtn.addEventListener('click', async () => {
      const nextRule = prompt('Agli baar ke liye ek line ka rule:', c.rule || '');
      if (nextRule === null) return;
      await addCard({ ...c, rule: nextRule.trim().slice(0, 500) });
      setStatus('Rule update ho gaya.');
      await refresh();
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn secondary small';
    deleteBtn.style.cssText = 'padding:6px 10px;font-size:12px';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', async () => {
      if (!confirm('Ye galti hamesha ke liye delete kar dein?')) return;
      await deleteCard(c.id);
      setStatus('Galti delete ho gayi.');
      await refresh();
    });

    actions.append(editBtn, deleteBtn);
    meta.appendChild(actions);
    card.appendChild(meta);
    lib.appendChild(card);
  }
}

for (const id of ['filterSel', 'statusSel', 'sortSel']) $(id).addEventListener('change', renderLibrary);
$('searchInput').addEventListener('input', renderLibrary);

$('capBtn').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'GALTI_START_CAPTURE' });
});

$('fileInput').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const id = uid();
  await putPending({ id, imageBlob: f, sourceUrl: '', sourceTitle: 'Uploaded photo', createdAt: Date.now() });
  location.href = chrome.runtime.getURL('src/capture.html?id=' + id);
});

async function initSettings() {
  const exams = Object.keys(SUBJECTS_BY_EXAM);
  const sel = $('examSel');
  exams.forEach((ex) => {
    const o = document.createElement('option');
    o.value = ex;
    o.textContent = ex;
    sel.appendChild(o);
  });
  const settings = await chrome.storage.local.get(['exam']);
  sel.value = settings.exam || 'JEE';
  sel.addEventListener('change', () => chrome.storage.local.set({ exam: sel.value }));

  const subs = [...new Set(Object.values(SUBJECTS_BY_EXAM).flat())];
  subs.forEach((s) => {
    const o = document.createElement('option');
    o.value = s;
    o.textContent = s;
    $('filterSel').appendChild(o);
  });
}
initSettings();

$('sampleBtn').addEventListener('click', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 900, 300);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 26px system-ui';
  ctx.fillText('SAMPLE GALTI — Demo Card (ye asli question nahi hai)', 30, 60);
  ctx.font = '21px system-ui';
  ctx.fillText('Q. Ek block 5 m/s se ja raha hai, friction μ = 0.2 hai.', 30, 120);
  ctx.fillText('Rukne tak distance kitna? (g = 10 m/s²)', 30, 160);
  ctx.fillStyle = '#e8590c';
  ctx.fillText('Galti: formula me sign ulta laga diya tha.', 30, 220);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  const settings = await chrome.storage.local.get(['exam']);
  const exam = settings.exam || 'JEE';
  const card = makeCard({
    imageBlob: blob,
    subject: (SUBJECTS_BY_EXAM[exam] || ['Physics'])[0],
    chapter: 'SAMPLE — Friction',
    mistakeType: 'Silly / Calculation',
    rule: 'SAMPLE: Pehle diagram, phir sign check karo.',
    exam,
    sourceTitle: 'GaltiBook sample'
  });
  await addCard(card);
  setStatus('Sample galti add ho gayi. Ye kal due deck me aayegi.');
  await refresh();
});

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('exportBtn').addEventListener('click', async () => {
  const out = [];
  for (const c of cards) {
    let dataUrl = '';
    if (c.imageBlob) {
      dataUrl = await new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.readAsDataURL(c.imageBlob);
      });
    }
    out.push({ ...c, imageBlob: undefined, imageDataUrl: dataUrl, dueAt: Number.isFinite(c.dueAt) ? c.dueAt : null });
  }
  download(new Blob([JSON.stringify({ app: 'GaltiBook', version: 1, exportedAt: new Date().toISOString(), cards: out }, null, 2)], { type: 'application/json' }), 'galtibook-backup.json');
  setStatus('Full backup export ho gaya. File apne paas safe rakho.');
});

$('csvBtn').addEventListener('click', () => {
  download(new Blob([cardsToCsv(cards)], { type: 'text/csv' }), 'galtibook-analysis.csv');
  setStatus('CSV export ho gaya — Excel/Sheets me pattern analysis ke liye.');
});

async function dataUrlToBlob(dataUrl) {
  if (!dataUrl) return null;
  const response = await fetch(dataUrl);
  return response.blob();
}

$('importInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const imported = parseBackup(parsed);
    const existingIds = new Set(cards.map((c) => c.id));
    let added = 0;
    let skipped = 0;
    for (const item of imported) {
      if (existingIds.has(item.id)) {
        skipped++;
        continue;
      }
      const { imageDataUrl, ...card } = item;
      card.imageBlob = await dataUrlToBlob(imageDataUrl);
      await addCard(card);
      existingIds.add(item.id);
      added++;
    }
    setStatus(`Import complete: ${added} galtiyan add hui, ${skipped} duplicate skip hui.`);
    await refresh();
  } catch (error) {
    setStatus('Import fail: ' + error.message, true);
  }
});

if (new URLSearchParams(location.search).get('hint') === 'upload') {
  $('uploadHint').classList.remove('hidden');
  $('fileInput').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

refresh().catch((error) => setStatus('GaltiBook data khul nahi paya: ' + error.message, true));
