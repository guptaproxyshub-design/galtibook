import { allCards, isDue } from './db.js';

async function refresh() {
  try {
    const cards = await allCards();
    document.getElementById('dueCount').textContent = cards.filter((c) => isDue(c)).length;
    document.getElementById('totalCount').textContent = cards.filter((c) => !c.done).length;
  } catch (e) {
    document.getElementById('err').textContent = 'Storage khul nahi paya: ' + e.message;
  }
}
refresh();

document.getElementById('captureBtn').addEventListener('click', async () => {
  const err = document.getElementById('err');
  err.textContent = '';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) throw new Error('Active tab nahi mila');
    if (/^(chrome|edge|about|chrome-extension):/.test(tab.url || '')) {
      throw new Error('Is page par capture nahi hota. Mock test ki analysis page kholo, phir try karo — ya Upload wala option use karo.');
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['src/overlay.js'] });
    window.close();
  } catch (e) {
    err.textContent = e.message;
  }
});

document.getElementById('openBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard.html') });
});
document.getElementById('uploadBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard.html?hint=upload') });
});
