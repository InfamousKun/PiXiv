// Offscreen page: fetches original Pixiv files, and packs the frames of an animation, untouched, into a ZIP.
import { zip } from './zip.js';

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pixiv answered ${res.status}`);
  return res.blob();
}

async function pack(frames) {
  const files = [];
  // shortcut: frames load one after another, load a few at once if long animations feel slow
  for (const { url, file } of frames) {
    files.push({ name: file, data: new Uint8Array(await (await get(url)).arrayBuffer()) });
  }
  const timing = frames.map(({ file, delay }) => ({ file, delay })); // delay is in milliseconds
  files.push({ name: 'animation.json', data: new TextEncoder().encode(JSON.stringify({ frames: timing })) });
  return new Blob(zip(files), { type: 'application/zip' });
}

const waiting = [];
let running = 0;

async function next() {
  if (running === 4 || !waiting.length) return; // a few at a time, so that a long manga does not flood Pixiv
  running++;
  const { url, frames, job } = waiting.shift();
  let result;
  try {
    result = { url: URL.createObjectURL(await (frames ? pack(frames) : get(url))) };
  } catch (e) {
    result = { error: e.message };
  }
  chrome.runtime.sendMessage({ type: 'fetched', job, ...result }).catch(() => {});
  running--;
  next();
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === 'revoke') URL.revokeObjectURL(msg.url);
  if (msg.type !== 'fetch') return;
  reply(); // the result goes in its own message, because the background script may stop while this runs
  waiting.push(msg);
  next();
});
