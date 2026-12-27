// Finds media on x.com. buttons.js draws the buttons.
const known = new Map(); // media key -> { video, page }, sent by x-page.js

// "media/ABC" from any size or format of the same picture.
const keyOf = (url) =>
  /^https:\/\/pbs\.twimg\.com\/((?:media|(?:ext_tw|amplify|tweet)_video_thumb)\/[\w/-]+)/.exec(url)?.[1];

window.addEventListener('message', ({ source, data }) => {
  if (source !== window || !Array.isArray(data?.mediaSaver)) return;
  for (const { thumb, video, page } of data.mediaSaver) {
    const key = keyOf(thumb);
    if (key) known.set(key, { video: video ?? known.get(key)?.video, page });
  }
});

const isPost = (a) => !/\/(photo|video)\/\d/.test(a.getAttribute('href'));

// The largest box that holds only this post's media, not its text, author or action bar.
function mediaBlock(el, article) {
  while (el.parentElement !== article) {
    const up = el.parentElement;
    if (up.querySelector('img[src*="/profile_images/"]')) break;
    if ([...up.querySelectorAll('a[href*="/status/"]')].some(isPost)) break;
    el = up;
  }
  return el;
}

// The original exists only in the format it was uploaded in; the others answer 404.
async function original(key) {
  for (const format of ['png', 'jpg', 'webp']) {
    const url = `https://pbs.twimg.com/${key}?format=${format}&name=orig`;
    if ((await fetch(url, { method: 'HEAD' })).ok) return { url, ext: format };
  }
  throw new Error('X did not return the original image');
}

async function resolveX(key, isVideo, link) {
  const { video, page } = known.get(key) ?? {};
  const gif = /^tweet_video_thumb\/(.+)/.exec(key)?.[1];
  const mp4 = video ?? (gif && `https://video.twimg.com/tweet_video/${gif}.mp4`);
  if (!mp4 && (isVideo || key.includes('_video_thumb/'))) {
    throw new Error('No video file found. Reload the page and try again.');
  }
  const { url, ext } = mp4 ? { url: mp4, ext: 'mp4' } : await original(key);
  const [, user, post] = /\/(\w+)\/status\/(\d+)/.exec(page ?? link) ?? [];
  const name = [user, post, key.split('/').pop()].filter(Boolean).join('_');
  return { files: [{ key: `x:${key}`, url, name: `${name}.${ext}` }] };
}

function findMedia() {
  const items = new Map();
  // Live broadcasts and their replays have no file to save, only a poster that looks like a photo.
  const broadcasts = new Set([...document.querySelectorAll('video[poster]')]
    .map((v) => keyOf(v.poster)).filter((key) => key?.startsWith('media/') && !known.get(key)?.video));
  for (const el of document.querySelectorAll('img[src^="https://pbs.twimg.com/"], video[poster^="https://pbs.twimg.com/"]')) {
    const key = keyOf(el.poster ?? el.src);
    if (!key) continue;
    const article = el.closest('article');
    const box = article ? mediaBlock(el, article) : el.parentElement; // no article: media tab or full-screen viewer
    const isVideo = el.tagName === 'VIDEO';
    if (broadcasts.has(key)) continue;
    const same = [...items.values()].find((i) => i.box === box && i.key === `x:${key}`);
    if (same) { same.isVideo ||= isVideo; continue; }
    const link = (el.closest('a[href*="/status/"]') ?? article?.querySelector('a[href*="/status/"]'))?.href ?? location.href;
    const item = { key: `x:${key}`, box, over: article ? false : 'bottom', isVideo };
    item.resolve = () => resolveX(key, item.isVideo, link);
    items.set(el, item);
  }
  return [...items.values()];
}
