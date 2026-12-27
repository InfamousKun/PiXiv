// Draws a button for everything findMedia() returns and keeps its state up to date.
const saved = new Set();
const busy = new Set();
const failed = new Map(); // key -> reason

const LOOKS = { // state -> label and icon, drawn on a 24x24 grid
  new: ['Download', 'M12 4v11m-5-5 5 5 5-5M5 20h14'],
  busy: ['Saving', 'M12 3a9 9 0 1 1-9 9'],
  saved: ['Saved', 'm5 12.5 4.5 4.5L19 7.5'],
  failed: ['Retry', 'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7'],
};

// One file of a post, or with no index every file that is not saved yet.
function pickFiles(all, key, index) {
  const missing = all.filter((f) => !saved.has(f.key));
  return {
    files: index !== undefined ? [all[index]] : missing.length ? missing : all,
    whole: { key, parts: all.map((f) => f.key) },
  };
}

function makeIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS(svg.namespaceURI, 'path'));
  return svg;
}

function paint(button) {
  const { key, label } = button.dataset;
  const state = busy.has(key) ? 'busy' : failed.has(key) ? 'failed' : saved.has(key) ? 'saved' : 'new';
  const [text, icon] = LOOKS[state];
  button.dataset.state = state;
  button.querySelector('path').setAttribute('d', icon);
  button.querySelector('span').textContent = button.dataset.compact ? label : `${text} ${label}`.trim();
  button.setAttribute('aria-label', `${text} ${label}`.trim());
  button.title = failed.get(key) ?? (state === 'saved' ? 'Already saved. Click to download again.' : 'Download the original file');
}

const paintAll = () => document.querySelectorAll('.media-saver button').forEach(paint);

function makeRow(items) {
  const row = document.createElement('div');
  row.className = 'media-saver';
  items.forEach((item, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = item.key;
    button.append(makeIcon(), document.createElement('span'));
    button.dataset.label = item.label ?? (items.length > 1 ? i + 1 : '');
    if (items[0].label === 'all' && i) button.dataset.compact = true; // "Download all" comes first, then just numbers
    button.addEventListener('click', async (event) => {
      event.preventDefault(); // the button can sit inside a link
      event.stopPropagation();
      if (busy.has(item.key)) return;
      busy.add(item.key);
      failed.delete(item.key);
      paintAll();
      try {
        const error = await chrome.runtime.sendMessage({ type: 'save', ...await item.resolve() });
        if (error) throw new Error(error);
      } catch (e) {
        busy.delete(item.key);
        failed.set(item.key, e.message);
        paintAll();
      }
    });
    paint(button);
    row.append(button);
  });
  return row;
}

const rows = new Map(); // box -> { row, keys }

function scan() {
  const boxes = Map.groupBy(findMedia(), (item) => item.box);
  for (const [box, { row }] of rows) {
    if (!boxes.has(box)) { row.remove(); rows.delete(box); }
  }
  for (const [box, items] of boxes) {
    const { over } = items[0];
    const keys = items.map((i) => i.key + (i.label ?? '')).join();
    const old = rows.get(box);
    const inPlace = over ? old?.row.parentElement === box : old?.row.previousSibling === box;
    if (inPlace && old.keys === keys) continue;
    old?.row.remove();
    const row = makeRow(items);
    if (over) {
      row.classList.add('media-saver-over', `media-saver-${over}`);
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.append(row);
    } else {
      box.after(row);
    }
    rows.set(box, { row, keys });
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (newValue) saved.add(key); else saved.delete(key);
    busy.delete(key);
    failed.delete(key);
  }
  paintAll();
});

chrome.runtime.onMessage.addListener(({ keys, error }) => {
  for (const key of keys) {
    if (busy.delete(key)) failed.set(key, error);
  }
  paintAll();
});

let ready = false;
let timer;
function later() {
  if (ready) timer ??= setTimeout(() => { timer = undefined; scan(); }, 200);
}

chrome.storage.local.get(null).then(async (all) => {
  if (typeof pageReady !== 'undefined') await pageReady; // only Instagram needs it
  for (const key of Object.keys(all)) saved.add(key);
  ready = true;
  document.addEventListener('scrollend', later, true); // full-screen reels change without changing the page
  new MutationObserver(later).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'poster'] });
  later();
});
