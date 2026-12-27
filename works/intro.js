(() => {
  const intro = document.getElementById('intro');
  const scene = document.getElementById('scene');
  const screen = document.getElementById('screen');
  const phosphor = screen.querySelector('.phosphor');
  const room = document.getElementById('room');
  const canvas = document.getElementById('flight');
  const start = document.getElementById('start');
  const portfolio = document.getElementById('portfolio');
  const title = document.getElementById('title');
  const back = document.getElementById('back');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 700px), (max-height: 580px)');
  const connection = navigator.connection;
  let camera;
  let transitioning = false;
  let warming = false;
  const flightTime = 1550;
  const fadeTime = 320;
  const total = flightTime + fadeTime;

  const mediaListen = (query, fn) => {
    if (query.addEventListener) { query.addEventListener('change', fn); return () => query.removeEventListener('change', fn); }
    query.addListener?.(fn);
    return () => query.removeListener?.(fn);
  };
  const eligible = () => !compact.matches && !reducedMotion.matches && !document.hidden &&
    !connection?.saveData && !(navigator.deviceMemory && navigator.deviceMemory <= 2) &&
    !(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

  // The camera is optional. Do not compile shaders, upload textures, or do
  // synchronous WebGL initialization in a click handler or before first paint.
  function queueCamera() {
    if (document.readyState !== 'complete' || warming || camera !== undefined || !eligible() || intro.hidden || transitioning) return;
    if (!room.complete || !room.naturalWidth) return;
    warming = true;
    const warm = () => {
      warming = false;
      if (camera !== undefined || !eligible() || intro.hidden || transitioning) return;
      if (!room.naturalWidth || typeof createRoomCamera !== 'function') { camera = null; return; }
      if (Math.abs(room.naturalWidth / room.naturalHeight - 1672 / 941) > 0.01) { camera = null; return; }
      try {
        camera = createRoomCamera(canvas, room, compact.matches);
        if (camera) {
          // A tiny warm-up avoids deferring GPU pipeline creation to the flight.
          if (!camera.prepare({ width: 64, height: 36 }, 32, 18) || !camera.draw(1, 0, 0)) camera = null;
          camera?.releaseFrame();
        }
      } catch {
        // File URLs, software GPUs and WebGL-disabled browsers use the CSS flight.
        camera = null;
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 900 });
      else setTimeout(warm, 120);
    }));
  }
  window.addEventListener('load', queueCamera, { once: true });
  room.addEventListener('load', queueCamera);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) queueCamera(); });
  mediaListen(reducedMotion, queueCamera);
  new MutationObserver(queueCamera).observe(intro, { attributes: true, attributeFilter: ['hidden'] });
  canvas?.addEventListener('webglcontextlost', () => { camera = null; });
  queueCamera();

  function geometry() {
    const frame = intro.getBoundingClientRect();
    const glass = screen.getBoundingClientRect();
    const bounds = scene.getBoundingClientRect();
    const centerX = glass.left + glass.width / 2;
    const centerY = glass.top + glass.height / 2;
    return {
      bounds, x: centerX - bounds.left, y: centerY - bounds.top,
      dx: frame.left + frame.width / 2 - centerX,
      dy: frame.top + frame.height / 2 - centerY,
      zoom: Math.max(frame.width / Math.max(1, glass.width), frame.height / Math.max(1, glass.height)) * 1.15
    };
  }
  function stateAt(time, g) {
    const t = Math.max(0, Math.min(time / flightTime, 1));
    const progress = (1 - Math.cos(Math.PI * t)) / 2;
    const scale = g.zoom ** progress;
    const tx = g.dx * progress, ty = g.dy * progress;
    return {
      scale, tx, ty, transform: 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')',
      glow: Math.max(0, Math.min(1, (.96 - progress) * 3.6)),
      opacity: Math.max(0, Math.min(1, (total - time) / fadeTime))
    };
  }
  function keys(g, entering, property, read) {
    const moments = Array.from({ length: 25 }, (_, i) => flightTime * i / 24).concat(total);
    const sequence = entering ? moments : moments.slice().reverse();
    return sequence.map(time => ({ offset: (entering ? time : total - time) / total, [property]: read(stateAt(time, g)) }));
  }

  function fly(entering) {
    const g = geometry();
    scene.style.transformOrigin = g.x + 'px ' + g.y + 'px';
    screen.style.transformOrigin = 'center';
    let depth = eligible() ? camera : null;
    // A cold immediate click begins the compositor animation without waiting for WebGL.
    try {
      if (depth && !depth.prepare(g.bounds, g.x, g.y)) depth = null;
    } catch { depth = null; camera = null; }
    const animations = [];
    let flatAnimation = null;
    let overlayAnimated = false;
    const canAnimate = typeof scene.animate === 'function' && typeof intro.animate === 'function';
    const options = { duration: total, easing: 'linear', fill: 'both' };
    const animation = (node, frames) => {
      const result = node.animate(frames, options);
      animations.push(result);
      return result;
    };
    // Overlay opacity changes use compositor-friendly animations on every path.
    if (canAnimate) {
      try {
        intro.style.willChange = 'opacity';
        phosphor.style.willChange = 'opacity';
        animation(intro, keys(g, entering, 'opacity', s => s.opacity));
        animation(phosphor, keys(g, entering, 'opacity', s => s.glow));
        overlayAnimated = true;
      } catch {
        animations.splice(0).forEach(item => item.cancel());
      }
    }
    const initial = stateAt(entering ? 0 : total, g);
    if (!overlayAnimated) {
      intro.style.opacity = String(initial.opacity);
      phosphor.style.opacity = String(initial.glow);
    }
    if (!depth && canAnimate) {
      try {
        scene.style.willChange = 'transform';
        flatAnimation = animation(scene, keys(g, entering, 'transform', s => s.transform));
      } catch { flatAnimation = null; }
    }
    if (!depth && !flatAnimation) scene.style.transform = initial.transform;
    if (depth) {
      screen.style.willChange = 'transform';
      try {
        if (!depth.draw(initial.scale, initial.tx / g.bounds.width, initial.ty / g.bounds.height)) depth = null;
      } catch { depth = null; camera = null; }
      canvas.hidden = !depth;
      if (depth) screen.style.transform = initial.transform;
      else scene.style.transform = initial.transform;
    }

    return new Promise(resolve => {
      let raf = 0, settled = false, started;
      const timer = setTimeout(finish, total + 300);
      const unwatch = mediaListen(reducedMotion, () => { if (reducedMotion.matches) finish(); });
      function onVisibility() { if (document.hidden) finish(); }
      document.addEventListener('visibilitychange', onVisibility);

      function finish() {
        if (settled) return;
        settled = true;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        unwatch();
        document.removeEventListener('visibilitychange', onVisibility);
        animations.forEach(item => item.cancel());
        resolve();
      }
      // A fully composited flat flight needs no per-frame JavaScript at all.
      if (flatAnimation && overlayAnimated && flatAnimation.finished) {
        flatAnimation.finished.then(finish, finish);
        return;
      }

      function update(now) {
        if (settled) return;
        started ??= now;
        const elapsed = Math.min(now - started, total);
        const state = stateAt(entering ? elapsed : total - elapsed, g);
        if (!overlayAnimated) {
          intro.style.opacity = String(state.opacity);
          phosphor.style.opacity = String(state.glow);
        }
        if (depth) {
          try { if (!depth.draw(state.scale, state.tx / g.bounds.width, state.ty / g.bounds.height)) depth = null; }
          catch { depth = null; camera = null; }
          if (depth) screen.style.transform = state.transform;
          else {
            // Recover without a double transform if a context disappears mid-flight.
            canvas.hidden = true;
            screen.style.removeProperty('transform');
            camera = null;
            scene.style.willChange = 'transform';
          }
        }
        if (!depth && !flatAnimation) scene.style.transform = state.transform;
        if (elapsed < total && !reducedMotion.matches && !document.hidden) raf = requestAnimationFrame(update);
        else finish();
      }
      raf = requestAnimationFrame(update);
    });
  }

  async function transition(entering) {
    if (transitioning || entering === intro.hidden) return;
    transitioning = true;
    intro.inert = true;
    portfolio.inert = true;
    intro.hidden = false;
    portfolio.hidden = false;
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch { window.scrollTo(0, 0); }

    try {
      if (!reducedMotion.matches) {
        document.body.classList.add('entering');
        await fly(entering);
      }
    } finally {
      intro.hidden = entering;
      portfolio.hidden = !entering;
      document.body.classList.remove('entering');
      if (canvas) canvas.hidden = true;
      camera?.releaseFrame();
      for (const element of [intro, scene, screen, phosphor]) {
        for (const property of ['opacity', 'transform', 'transform-origin', 'will-change']) element.style.removeProperty(property);
      }
      intro.inert = false;
      portfolio.inert = false;
      transitioning = false;
      (entering ? title : start).focus({ preventScroll: true });
      if (!entering) queueCamera();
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
