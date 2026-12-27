// Downloads files and records each one only once Chrome says it is complete.
const HOSTS = /^(pbs\.twimg\.com|video\.twimg\.com|i\.pximg\.net|[\w.-]+\.(cdninstagram\.com|fbcdn\.net))$/;
const { local, session } = chrome.storage; // local: key -> time saved. session: download id -> job

const allowed = (url) => {
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && HOSTS.test(hostname);
};

async function download(url, job) {
  const id = await chrome.downloads.download({ url, filename: job.name, conflictAction: 'uniquify' });
  await session.set({ [id]: job });
  await settle(id); // a small file can finish before the job is stored
}

function fail(job, error) {
  const keys = [job.key, job.whole?.key].filter(Boolean);
  chrome.tabs.sendMessage(job.tab, { keys, error }).catch(() => {}); // the tab may be closed
}

async function settle(id) {
  const { [id]: job } = await session.get(String(id));
  if (!job) return;
  const [item] = await chrome.downloads.search({ id });
  if (item?.state === 'in_progress') return;
  await session.remove(String(id));
  if (item?.state === 'complete') {
    await local.set({ [job.key]: Date.now() });
    const { whole } = job;
    if (whole && Object.keys(await local.get(whole.parts)).length === whole.parts.length) {
      await local.set({ [whole.key]: Date.now() });
    }
  } else {
    fail(job, `Download failed: ${item?.error ?? 'removed'}`);
  }
  if (job.blob) chrome.runtime.sendMessage({ type: 'revoke', url: job.blob }).catch(() => {});
}

let opening;
async function openFetcher() {
  if (await chrome.offscreen.hasDocument()) return;
  opening ??= chrome.offscreen.createDocument({
    url: 'fetcher.html',
    reasons: ['BLOBS'],
    justification: 'Fetch original Pixiv files and hand them to the download manager.',
  }).finally(() => { opening = undefined; });
  await opening;
}

async function start({ url, frames }, job) {
  try {
    // Pixiv refuses downloads without its own referer, and rules.json only reaches fetch(), not the downloader.
    if (frames || new URL(url).hostname === 'i.pximg.net') {
      await openFetcher();
      await chrome.runtime.sendMessage({ type: 'fetch', url, frames, job });
    } else {
      await download(url, job);
    }
  } catch (e) {
    fail(job, e.message);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'save') {
    const { files, whole } = msg;
    if (!files.every((f) => (f.frames ?? [f]).every(({ url }) => allowed(url)))) return reply('Unexpected file address');
    for (const file of files) start(file, { key: file.key, name: file.name, whole, tab: sender.tab.id });
    return reply(); // later errors are sent to the tab by fail()
  }
  if (msg.type === 'fetched') {
    if (msg.error) fail(msg.job, msg.error);
    else download(msg.url, { ...msg.job, blob: msg.url }).catch((e) => fail(msg.job, e.message));
  }
});

chrome.downloads.onChanged.addListener(({ id, state }) => { if (state) settle(id); });
