(() => {
  const back = document.getElementById('return');
  const next = document.getElementById('forward');
  if (back && next && new URLSearchParams(location.search).get('from') === 'list') {
    back.href = 'list.html' + back.hash;
    next.search = '?from=list';
  }
  function onEscape(event) {
    if (back && !event.defaultPrevented && event.key === 'Escape' &&
        !document.fullscreenElement && !document.webkitFullscreenElement) back.click();
  }
  document.addEventListener('keydown', onEscape);
  const frame = document.querySelector('.studio-site');
  if (frame) {
    let last;
    const watchFrame = () => {
      try {
        const doc = frame.contentDocument;
        if (doc && doc !== last) { last = doc; doc.addEventListener('keydown',onEscape); }
      } catch { /* file:// and cross-origin frames may be isolated; back link still works */ }
    };
    watchFrame();
    frame.addEventListener('load', watchFrame);
  }
  const video = document.getElementById('orvyn-film');
  const fallback = document.getElementById('film-fallback');
  if (video && fallback) {
    const showFallback = () => { fallback.hidden = false; };
    video.addEventListener('error', showFallback);
    video.querySelectorAll('source').forEach(source => source.addEventListener('error', showFallback));
    if (typeof video.canPlayType !== 'function' || !video.canPlayType('video/mp4')) showFallback();
    video.addEventListener('loadedmetadata', () => { fallback.hidden = true; });
  }
})();
