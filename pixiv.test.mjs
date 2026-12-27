// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

const area = () => {
  let data = {};
  return {
    get: async (k) => (k === null ? { ...data } : Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]]))),
    set: async (v) => { Object.assign(data, v); },
    remove: async (k) => { delete data[k]; },
    clear: () => { data = {}; },
  };
};
let onMessage;
let onChanged;
let items = {};
let told = [];
let sent = [];
globalThis.chrome = {
  storage: { local: area(), session: area() },
  runtime: { onMessage: { addListener: (f) => { onMessage = f; } }, sendMessage: async (msg) => { sent.push(msg); } },
  offscreen: { hasDocument: async () => true },
  tabs: { sendMessage: async (_tab, msg) => { told.push(msg); } },
  downloads: {
    download: async ({ url }) => { const id = Object.keys(items).length + 1; items[id] = { url, state: 'in_progress' }; return id; },
    search: async ({ id }) => [items[id]],
    onChanged: { addListener: (f) => { onChanged = f; } },
  },
};
await import('./extension/background.js');
const { zip } = await import('./extension/zip.js');

const save = async (msg) => {
  const error = await new Promise((reply) => { onMessage({ type: 'save', ...msg }, { tab: { id: 1 } }, reply); });
  await new Promise(setImmediate);
  return error;
};
const finish = async (id, state, error) => {
  Object.assign(items[id], { state, error });
  onChanged({ id, state: { current: state } });
  await new Promise(setImmediate);
};
const savedKeys = async () => Object.keys(await chrome.storage.local.get(null)).sort();
const page = (n) => ({ key: `p:9_${n}`, url: `https://pbs.twimg.com/${n}.png`, name: `${n}.png` });

test.beforeEach(() => { items = {}; told = []; sent = []; chrome.storage.local.clear(); chrome.storage.session.clear(); });

test('a work counts as saved only when every page has finished', async () => {
  const whole = { key: 'p:9', parts: ['p:9_0', 'p:9_1'] };
  assert.equal(await save({ files: [page(0), page(1)], whole }), undefined);
  assert.deepEqual(await savedKeys(), []);
  await finish(1, 'complete');
  assert.deepEqual(await savedKeys(), ['p:9_0']);
  await finish(2, 'complete');
  assert.deepEqual(await savedKeys(), ['p:9', 'p:9_0', 'p:9_1']);
});

test('a failed download is reported and not marked as saved', async () => {
  await save({ files: [page(0)] });
  await finish(1, 'interrupted', 'USER_CANCELED');
  assert.deepEqual(await savedKeys(), []);
  assert.deepEqual(told, [{ keys: ['p:9_0'], error: 'Download failed: USER_CANCELED' }]);
});

test('Pixiv files go through the page that can send the referer', async () => {
  const file = { ...page(0), url: 'https://i.pximg.net/0.png' };
  await save({ files: [file] });
  assert.deepEqual(items, {});
  assert.equal(sent[0].type, 'fetch');
  onMessage({ type: 'fetched', job: sent[0].job, url: 'blob:x' }, {});
  await new Promise(setImmediate);
  await finish(1, 'complete');
  assert.deepEqual(await savedKeys(), ['p:9_0']);
  assert.deepEqual(sent[1], { type: 'revoke', url: 'blob:x' });
});

test('only addresses on the media servers are downloaded', async () => {
  for (const url of ['https://evil.example/a.png', 'http://i.pximg.net/a.png', 'https://i.pximg.net.evil.example/a.png']) {
    assert.equal(await save({ files: [{ ...page(0), url }] }), 'Unexpected file address');
  }
  assert.deepEqual(items, {});
});

test('Instagram media: best size, whole carousels only, never a cover in place of a video', () => {
  runInThisContext(readFileSync(new URL('./extension/instagram-data.js', import.meta.url), 'utf8'));
  const img = (pk, ...widths) => ({ pk, media_type: 1, image_versions2: { candidates: widths.map((w) => ({ url: `https://a.cdninstagram.com/${w}.heic?stp=dst-jpg_e35`, width: w, height: w })) } });
  const urls = (data) => globalThis.instagramPosts({ items: [data] })[0]?.items.map((i) => `${i.pk} ${i.url.split('/').pop().split('?')[0]} ${i.ext}`);
  assert.deepEqual(urls(img('1', 640, 1440, 1080)), ['1 1440.heic jpg']);
  const video = { ...img('2', 640), media_type: 2 };
  assert.equal(urls(video), undefined);
  assert.deepEqual(urls({ ...video, video_versions: [{ url: 'https://a.fbcdn.net/v.mp4' }] }), ['2 v.mp4 mp4']);
  assert.equal(urls({ ...img('3', 640), media_type: 8 }), undefined);
  assert.deepEqual(urls({ ...img('3', 640), media_type: 8, carousel_media: [img('4', 9), img('5', 9)] }), ['4 9.heic jpg', '5 9.heic jpg']);
});

test('the ZIP opens in a normal unzip program with its contents untouched', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'media-saver-'));
  try {
    const data = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) & 255);
    writeFileSync(join(dir, 'a.zip'), Buffer.from(await new Blob(zip([
      { name: '000000.jpg', data }, { name: 'animation.json', data: new TextEncoder().encode('{}') },
    ])).arrayBuffer()));
    // Windows' own tar opens ZIP files; elsewhere unzip does.
    if (process.platform === 'win32') execFileSync(`${process.env.SystemRoot}\\System32\\tar.exe`, ['-xf', 'a.zip'], { cwd: dir });
    else execFileSync('unzip', ['-q', 'a.zip'], { cwd: dir });
    assert.deepEqual(new Uint8Array(readFileSync(join(dir, '000000.jpg'))), data);
    assert.equal(readFileSync(join(dir, 'animation.json'), 'utf8'), '{}');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
