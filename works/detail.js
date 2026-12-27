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
    // The local file preview has opaque origins. Do not read its iframe DOM.
    // A verified child window can request Escape navigation via postMessage.
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow || event.data !== 'raiger:escape') return;
      if (location.protocol !== 'file:' && event.origin !== location.origin) return;
      if (back) back.click();
    });
  }
  const video = document.getElementById('orvyn-film');
  const fallback = document.getElementById('film-fallback');
  const launch = document.querySelector('[data-film-play]');
  if (video && fallback && launch) {
    launch.hidden = false;
    const poster = launch.querySelector('img');
    const repairPoster=()=>{if(!poster.src.endsWith('/cover.jpg')){poster.src='orvyn/cover.jpg';video.poster='orvyn/cover.jpg';}};
    poster.addEventListener('error',repairPoster);if(poster.complete&&!poster.naturalWidth)repairPoster();
    const showFallback = () => { fallback.hidden = false; };
    video.addEventListener('error', showFallback);
    video.addEventListener('loadedmetadata', () => { fallback.hidden = true; });
    launch.addEventListener('click', () => {
      if (typeof video.canPlayType !== 'function' || !video.canPlayType('video/mp4')) { showFallback(); return; }
      launch.hidden = true; video.hidden = false; video.src = video.dataset.filmSrc;
      try { video.focus({preventScroll:true}); } catch {}
      try { const result=video.play(); if(result&&result.catch)result.catch(()=>{if(video.error)showFallback()}); } catch { if(video.error)showFallback(); }
    });
  }
})();
