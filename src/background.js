// GaltiBook background service worker (MV3, module)
// - Listens for region selection from overlay.js
// - Captures the visible tab, crops it, stores pending capture locally
// - Opens the tagging page
// - Daily alarm updates the toolbar badge with due count

import { putPending, uid, allCards, isDue } from './db.js';

async function updateBadge() {
  try {
    const cards = await allCards();
    const due = cards.filter((c) => isDue(c)).length;
    await chrome.action.setBadgeText({ text: due > 0 ? String(due) : '' });
    if (due > 0) await chrome.action.setBadgeBackgroundColor({ color: '#e8590c' });
  } catch (e) {
    // badge is best-effort
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create('galtibook-daily', { periodInMinutes: 60 });
  await updateBadge();
});
chrome.runtime.onStartup.addListener(updateBadge);
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'galtibook-daily') updateBadge();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'capture-mistake') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id) startCapture(tab.id);
});

export async function startCapture(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['src/overlay.js'] });
  } catch (e) {
    // Some pages (chrome://, Web Store) block injection — open dashboard with upload fallback hint
    chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard.html?hint=upload') });
  }
}

// Overlay sends GALTI_CAPTURE with rect in CSS pixels relative to viewport.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'GALTI_CAPTURE') {
    (async () => {
      try {
        const tab = sender.tab;
        if (!tab) throw new Error('no tab');
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        const blob = await (await fetch(dataUrl)).blob();
        const bmp = await createImageBitmap(blob);
        // captureVisibleTab image is in device pixels; rect is CSS px * dpr
        const dpr = msg.dpr || 1;
        const sx = Math.round(msg.rect.x * dpr);
        const sy = Math.round(msg.rect.y * dpr);
        const sw = Math.round(msg.rect.w * dpr);
        const sh = Math.round(msg.rect.h * dpr);
        if (sw < 10 || sh < 10) throw new Error('selection too small');
        const canvas = new OffscreenCanvas(sw, sh);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
        const cropped = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
        const id = uid();
        await putPending({
          id,
          imageBlob: cropped,
          sourceUrl: tab.url || '',
          sourceTitle: tab.title || '',
          createdAt: Date.now()
        });
        await chrome.tabs.create({ url: chrome.runtime.getURL('src/capture.html?id=' + id) });
        sendResponse({ ok: true, id });
      } catch (err) {
        sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    })();
    return true; // async response
  }
  if (msg && msg.type === 'GALTI_BADGE') {
    updateBadge();
  }
  if (msg && msg.type === 'GALTI_START_CAPTURE') {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id) await startCapture(tab.id);
      sendResponse({ ok: true });
    })();
    return true;
  }
});
