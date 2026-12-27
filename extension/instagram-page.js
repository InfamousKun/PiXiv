// Runs inside Instagram's own page: passes on the media details it loads, so that most saves need no extra request.
{
  const parse = JSON.parse;
  JSON.parse = function (text) {
    if (typeof text === 'string' && text.includes('image_versions2')) window.postMessage({ mediaSaver: text }, location.origin);
    return parse.apply(this, arguments);
  };
}
