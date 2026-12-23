(() => {
  const intro = document.getElementById('intro');
  const scene = document.getElementById('scene');
  const screen = document.getElementById('screen');
  const room = document.getElementById('room');
  const canvas = document.getElementById('flight');
  const start = document.getElementById('start');
  const portfolio = document.getElementById('portfolio');
  const title = document.getElementById('title');
  const back = document.getElementById('back');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let camera;
  let transitioning = false;

  function prepareCamera(bounds, x, y) {
    if (!room?.naturalWidth || !canvas || typeof createRoomCamera !== 'function') return false;
    if (Math.abs(room.naturalWidth / room.naturalHeight - 1672 / 941) > 0.01) return false;
    try {
      if (camera === undefined) camera = createRoomCamera(canvas, room);
      if (!camera) return false;
      camera.prepare(bounds, x, y);
      return true;
    } catch {
      // Local file URLs and some browsers can prohibit texture uploads.
      camera = null;
      return false;
    }
  }

  function fly(entering) {
    const frame = intro.getBoundingClientRect();
    const glass = screen.getBoundingClientRect();
    const bounds = scene.getBoundingClientRect();
    const centerX = glass.left + glass.width / 2;
    const centerY = glass.top + glass.height / 2;
    const dx = frame.left + frame.width / 2 - centerX;
    const dy = frame.top + frame.height / 2 - centerY;
    const x = centerX - bounds.left;
    const y = centerY - bounds.top;
    const zoom = Math.max(frame.width / glass.width, frame.height / glass.height) * 1.15;
    let useDepth = prepareCamera(bounds, x, y);
    const flightTime = 1550;
    const fadeTime = 320;
    const total = flightTime + fadeTime;
    scene.style.transformOrigin = `${x}px ${y}px`;
    screen.style.transformOrigin = 'center';

    return new Promise(resolve => {
      let started;
      function update(now) {
        started ??= now;
        const elapsed = Math.min(now - started, total);
        const time = entering ? elapsed : total - elapsed;
        const t = Math.min(time / flightTime, 1);
        const progress = (1 - Math.cos(Math.PI * t)) / 2;
        screen.style.setProperty('--progress', String(progress));
        const scale = zoom ** progress;
        const tx = dx * progress;
        const ty = dy * progress;
        const transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
        document.body.classList.toggle('entering', entering || elapsed < fadeTime);
        intro.style.opacity = String(Math.min(1, (total - time) / fadeTime));
        if (useDepth) {
          useDepth = camera.draw(scale, tx / bounds.width, ty / bounds.height);
          canvas.hidden = !useDepth;
          screen.style.transform = useDepth ? transform : '';
        }
        if (!useDepth) scene.style.transform = transform;
        if (elapsed < total && !reducedMotion.matches) requestAnimationFrame(update);
        else resolve();
      }
      requestAnimationFrame(update);
    });
  }

  async function transition(entering) {
    if (transitioning || entering === intro.hidden) return;
    transitioning = true;
    intro.inert = true;
    portfolio.inert = true;
    intro.hidden = false;
    portfolio.hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });

    try {
      if (!reducedMotion.matches) {
        document.body.classList.add('entering');
        if (!entering) intro.style.opacity = '0';
        await fly(entering);
      }
    } finally {
      intro.hidden = entering;
      portfolio.hidden = !entering;
      document.body.classList.remove('entering');
      if (canvas) canvas.hidden = true;
      intro.style.removeProperty('opacity');
      screen.style.removeProperty('--progress');
      for (const element of [scene, screen]) {
        element.style.removeProperty('transform');
        element.style.removeProperty('transform-origin');
      }
      intro.inert = false;
      portfolio.inert = false;
      transitioning = false;
      (entering ? title : start).focus({ preventScroll: true });
    }
  }

  start.addEventListener('click', () => transition(true));
  document.getElementById('switch')?.addEventListener('click', () => transition(true));
  back.addEventListener('click', () => transition(false));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
    if (event.key === 'Escape' && !portfolio.hidden) {
      event.preventDefault();
      if (!event.repeat) transition(false);
      return;
    }
    const space = event.code === 'Space' || event.key === ' ';
    if (intro.hidden || (!space && event.key !== 'Enter')) return;
    if (event.target instanceof HTMLInputElement) {
      if (!space || event.target.value !== '') return;
    } else if (event.target.closest?.('button, a, textarea, select, [contenteditable]')) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) transition(true);
  });
})();
