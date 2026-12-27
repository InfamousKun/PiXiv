// Turns Instagram's media objects into { pk, user, items: [{ pk, url, ext }] }.
function instagramPosts(data) {
  const posts = [];
  const item = (m) => {
    // Sizes are missing on some pages; there the first entry is the largest.
    const largest = (list) => list?.reduce((a, b) => ((b.width ?? 0) * (b.height ?? 0) > (a.width ?? 0) * (a.height ?? 0) ? b : a), list[0])?.url;
    const video = largest(m.video_versions);
    if (video) return { pk: String(m.pk), url: video, ext: 'mp4' };
    if (m.media_type === 2 || m.video_dash_manifest) return; // a video of which only the cover is here
    const url = largest(m.image_versions2?.candidates);
    if (!url) return;
    const { pathname, searchParams } = new URL(url);
    const ext = /dst-([a-z\d]+)/.exec(searchParams.get('stp'))?.[1] ?? pathname.split('.').pop();
    return { pk: String(m.pk), url, ext: ext.replace('jpeg', 'jpg') };
  };
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.pk && (o.image_versions2 || o.carousel_media)) {
      const isCarousel = o.media_type === 8 || o.product_type === 'carousel_container' || o.carousel_media_count > 1;
      const items = (o.carousel_media ?? (isCarousel ? [undefined] : [o])).map((m) => m && item(m));
      if (items.length && items.every(Boolean)) posts.push({ pk: String(o.pk), user: (o.user ?? o.owner)?.username, items });
    }
    for (const v of Object.values(o)) walk(v);
  };
  walk(data);
  return posts;
}
