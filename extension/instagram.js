// Finds media on instagram.com. buttons.js draws the buttons.
// Keys: "ig:ID" for a post, and for each photo or video of a carousel, which have IDs of their own.
const posts = new Map(); // post id -> { user, items }, from data sent by instagram-page.js

// Buttons added while Instagram is still starting make it throw its page away and draw it again.
const pageReady = new Promise((resolve) => { addEventListener('load', () => setTimeout(resolve, 1000)); });

window.addEventListener('message', ({ source, data }) => {
  if (source !== window || typeof data?.mediaSaver !== 'string') return;
  let found;
  try { found = instagramPosts(JSON.parse(data.mediaSaver)); } catch { return; } // not plain JSON
  for (const post of found) {
    if (post.user || !posts.has(post.pk)) posts.set(post.pk, post);
  }
  later();
});

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// The code in a post's address is its id in base 64. Private posts append a longer secret to it.
const idOf = (code) => String([...code.slice(0, 11)].reduce((n, c) => n * 64n + BigInt(ALPHABET.indexOf(c)), 0n));
const codeIn = (path) => /\/(?:p|reels?)\/([\w-]{5,})/.exec(path)?.[1];

async function load(pk) {
  const res = await fetch(`/api/v1/media/${pk}/info/`, { headers: { 'X-IG-App-ID': '936619743392459' } }); // Instagram's own web app id
  if (res.status === 401 || res.redirected) throw new Error('Instagram wants you to log in, or to wait a few minutes.');
  if (!res.ok) throw new Error(`Instagram answered ${res.status}`);
  const post = instagramPosts(await res.json()).find((p) => p.pk === pk);
  if (!post) throw new Error('Instagram did not return this media');
  posts.set(pk, post);
  return post;
}

async function resolveInstagram(pk, index) {
  const { user, items } = posts.get(pk) ?? await load(pk);
  const all = items.map((item, i) => ({
    key: `ig:${item.pk}`,
    url: item.url,
    name: `${[user, pk, items.length > 1 && i + 1].filter(Boolean).join('_')}.${item.ext}`,
  }));
  return pickFiles(all, `ig:${pk}`, index);
}

const LINK = 'a[href*="/p/"], a[href*="/reel/"]';
const isTile = (a) => a.offsetHeight >= 90;
const isRow = (el) => { const s = getComputedStyle(el); return s.display.includes('flex') && s.flexDirection.startsWith('row'); };

// The largest box that holds only the media, not the author, comments or action bar.
function mediaBox(el, root) {
  const ends = (up) => up === root || up === document.body || up.querySelector('img[src*="-19/"]') // profile pictures
    || [...up.querySelectorAll(LINK)].some((a) => !isTile(a));
  while (!ends(el.parentElement)) el = el.parentElement;
  if (!isRow(el.parentElement)) return { box: el, over: false };
  // Comments sit to the right of the media: go below both, except in a pop-up, which has no room there.
  if (el.closest('[role="dialog"]')) return { box: el, over: 'top' };
  let box = el;
  while (box.parentElement.tagName !== 'MAIN' && isRow(box.parentElement)) box = box.parentElement;
  return isRow(box.parentElement) ? { box: el, over: 'top' } : { box, over: false };
}

function findMedia() {
  const found = [];
  const add = (pk, place) => {
    if (found.some((i) => i.box === place.box)) return;
    const items = posts.get(pk)?.items ?? [];
    found.push({ ...place, key: `ig:${pk}`, label: items.length > 1 && !place.tile ? 'all' : '', resolve: () => resolveInstagram(pk) });
    if (items.length < 2 || place.tile) return;
    items.forEach((item, i) => found.push({ ...place, key: `ig:${item.pk}`, label: String(i + 1), resolve: () => resolveInstagram(pk, i) }));
  };

  for (const a of document.querySelectorAll(LINK)) {
    const code = codeIn(a.pathname);
    if (code && isTile(a)) add(idOf(code), { box: a.parentElement, over: 'top', tile: true });
  }

  const story = /^\/stories\/[^/]+\/(\d+)/.exec(location.pathname)?.[1];
  const fullScreen = story || location.pathname.startsWith('/reels/');
  const done = new Set();
  for (const el of document.querySelectorAll('video, img[src*="-15/"]')) {
    if (el.offsetWidth < 250 || el.closest('a')?.matches(LINK)) continue;
    if (fullScreen) {
      // Neighbours are loaded too, but the address belongs to the one in the middle of the screen.
      const { left, right, top, bottom } = el.getBoundingClientRect();
      if (left > innerWidth / 2 || right < innerWidth / 2 || top > innerHeight / 2 || bottom < innerHeight / 2) continue;
    }
    const article = el.closest('article');
    const link = article && [...article.querySelectorAll(LINK)].find((a) => !isTile(a) && codeIn(a.pathname));
    const code = codeIn(link?.pathname ?? location.pathname);
    const pk = story ?? (code && idOf(code));
    if (!pk || done.has(pk)) continue;
    done.add(pk);
    add(pk, fullScreen ? { box: el.parentElement, over: story ? 'bottom' : 'top' } : mediaBox(el, article ?? el.closest('main')));
  }
  return found;
}
