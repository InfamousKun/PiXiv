// Finds media on pixiv.net. buttons.js draws the buttons.
// Keys: "p:ID_0" is one page of a work, "p:ID" is the whole work.
async function ajax(path) {
  const res = await fetch(`/ajax/illust/${path}`);
  const { error, message, body } = await res.json();
  if (error || !res.ok) throw new Error(message || `Pixiv answered ${res.status}`);
  return body;
}

async function resolvePixiv(id, page) {
  const urls = (await ajax(`${id}/pages`)).map((p) => p.urls.original);
  if (!urls.length || urls.includes(null)) throw new Error('Pixiv hides this work. Log in and try again.');
  if (urls[0].includes('_ugoira')) {
    // Pixiv's own ZIP holds recompressed frames, so the original frames are packed instead.
    const { frames } = await ajax(`${id}/ugoira_meta`);
    return { files: [{
      key: `p:${id}`,
      name: `${id}_ugoira.zip`,
      frames: frames.map((f, i) => ({ ...f, url: urls[0].replace('_ugoira0', `_ugoira${i}`) })),
    }] };
  }
  const all = urls.map((url, i) => ({ key: `p:${id}_${i}`, url, name: url.split('/').pop() }));
  return pickFiles(all, `p:${id}`, page);
}

const THUMB = 'a[href*="/artworks/"] img[src^="https://i.pximg.net/"]';

function findMedia() {
  const items = [];
  const add = (box, over, id, page) => {
    const key = page === undefined ? `p:${id}` : `p:${id}_${page}`;
    if (!items.some((i) => i.box === box && i.key === key)) items.push({ key, box, over, resolve: () => resolvePixiv(id, page) });
  };

  const open = /\/artworks\/(\d+)/.exec(location.pathname)?.[1];
  for (const el of document.querySelectorAll('figure img[src^="https://i.pximg.net/"], figure canvas')) {
    const [, id, page] = /\/(\d+)_(?:p(\d+))?/.exec(el.src) ?? [];
    if (!open || (el.src && id !== open)) continue;
    add(el.closest('[role="presentation"]') ?? el.parentElement, false, open, page && Number(page));
  }

  for (const img of document.querySelectorAll(THUMB)) {
    if (img.closest('figure') || img.offsetWidth < 90) continue;
    let box = img.closest('a');
    const id = /\/artworks\/(\d+)/.exec(box.href)[1];
    // Climb to the edge of the picture, so that the button lands between it and the title.
    while (box.parentElement.offsetHeight <= box.offsetHeight + 4 && box.parentElement.querySelectorAll(THUMB).length === 1) {
      box = box.parentElement;
    }
    add(box, box.parentElement.querySelectorAll(THUMB).length > 1 && 'bottom', id);
  }
  return items;
}
