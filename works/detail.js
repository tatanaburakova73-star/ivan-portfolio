(() => {
  const back = document.getElementById('return');
  const next = document.getElementById('forward');
  if (new URLSearchParams(location.search).get('from') === 'list') {
    back.href = 'list.html' + back.hash;
    next.search = '?from=list';
  }
  function onEscape(event) {
    if (event.key === 'Escape' && !document.fullscreenElement) back.click();
  }
  document.addEventListener('keydown', onEscape);
  const frame = document.querySelector('.studio-site');
  if (frame) {
    const watchFrame = () => frame.contentDocument?.addEventListener('keydown',onEscape);
    watchFrame();
    frame.addEventListener('load', watchFrame);
  }
})();
