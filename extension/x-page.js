// Runs inside X's own page: reads the media details X loads, because the page itself never shows a video's file address.
{
  const report = (data) => {
    const found = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (typeof o.media_url_https === 'string') {
        const mp4 = (o.video_info?.variants ?? []).filter((v) => v.content_type === 'video/mp4');
        const best = mp4.reduce((a, b) => ((b.bitrate ?? 0) > (a?.bitrate ?? -1) ? b : a), undefined);
        found.push({ thumb: o.media_url_https, video: best?.url, page: o.expanded_url });
      }
      for (const v of Object.values(o)) walk(v);
    };
    try { walk(data); } catch { /* never break X */ }
    if (found.length) window.postMessage({ mediaSaver: found }, location.origin);
  };

  const parse = JSON.parse;
  JSON.parse = function (text) {
    const data = parse.apply(this, arguments);
    if (typeof text === 'string' && text.includes('media_url_https')) report(data);
    return data;
  };
  const json = Response.prototype.json;
  Response.prototype.json = async function () {
    const data = await json.apply(this, arguments);
    report(data);
    return data;
  };
}
