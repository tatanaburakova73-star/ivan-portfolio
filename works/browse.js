(() => {
  const intro = document.getElementById('intro');
  const portfolio = document.getElementById('portfolio');
  // A cross-document snapshot intercepts clicks on the gallery during the return flight.
  window.addEventListener('pagereveal', event => {
    if (!event.viewTransition || portfolio.hidden) return;
    event.viewTransition.ready.catch(error => {
      if (error.name !== 'AbortError') throw error;
    });
    event.viewTransition.skipTransition();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      portfolio.animate([{opacity: 0.6}, {opacity: 1}], {duration: 220});
  });
  const title = document.getElementById('title');
  const alternate = document.getElementById('alternate');
  const count = document.getElementById('count');
  const choices = [...portfolio.querySelectorAll('button.choice')];
  const slides = [...portfolio.querySelectorAll('a.slide')];
  const track = portfolio.querySelector('.slides');
  const activeView = portfolio.querySelector('nav [aria-current="page"]');
  let reel = document.body.dataset.mode === 'reel';
  // file: pages can replace a fragment but cannot rewrite the path to another file.
  const localList = location.protocol === 'file:' && !reel;
  const worksHash = /^#(?:works|reel)(?:-([123]))?$/;
  const number = value => String(value).padStart(2, '0');
  let current = 0;

  function setView(showReel) {
    if (reel === showReel) return;
    reel = showReel;
    const mode = reel ? 'reel' : 'list';
    const other = reel ? 'list' : 'reel';
    const previousLabel = activeView.textContent;
    document.body.dataset.mode = mode;
    document.title = document.title.replace(previousLabel, alternate.textContent);
    activeView.textContent = alternate.textContent;
    activeView.dataset.view = mode;
    alternate.textContent = previousLabel;
    alternate.dataset.view = other;
    alternate.href = other + '.html';
    if (reel) activeView.after(alternate);
    else activeView.before(alternate);
    title.textContent = reel ? activeView.textContent : 'Работы';
    track.style.touchAction = reel ? 'pan-y pinch-zoom' : '';
    portfolio.scrollTop = 0;
    slides.forEach(slide => {
      const url = new URL(slide.href);
      url.searchParams.set('from', mode);
      slide.href = url.href;
    });
  }

  function syncAddress() {
    if (portfolio.inert) return;
    if (portfolio.hidden && !reel) {
      setView(true);
      if (!localList) {
        const destination = new URL('reel.html', document.baseURI);
        destination.search = location.search;
        history.replaceState(history.state, '', destination);
      }
    }
    const hash = '#works-' + (current + 1);
    alternate.hash = hash;
    if (portfolio.hidden && !worksHash.test(location.hash)) return;
    const visibleHash = localList && reel ? '#reel-' + (current + 1) : hash;
    const next = portfolio.hidden ? '' : visibleHash;
    if (next !== location.hash) {
      history.replaceState(history.state, '', location.href.split('#')[0] + next);
    }
  }

  function select(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      if (i === current) slide.dataset.position = 'active';
      else if (i === current - 1) slide.dataset.position = 'left';
      else if (i === current + 1) slide.dataset.position = 'right';
      else slide.dataset.position = i < current ? 'far-left' : 'far-right';
      slide.tabIndex = i === current ? 0 : -1;
      choices[i].setAttribute('aria-pressed', String(i === current));
    });
    count.textContent = number(current + 1) + ' / ' + number(slides.length);
    syncAddress();
  }

  function openFromHash() {
    const match = location.hash.match(worksHash);
    if (!match || portfolio.inert) return;
    intro.hidden = true;
    portfolio.hidden = false;
    if (localList) setView(location.hash.startsWith('#reel'));
    const requested = Number(match[1] || 1);
    select(requested <= slides.length ? requested - 1 : 0);
    title.focus({ preventScroll: true });
  }

  choices.forEach((choice, i) => {
    function openWork() {
      select(i);
      slides[i].click();
    }
    choice.addEventListener('click', openWork);
    if (reel) return;
    choice.addEventListener('focus', () => select(i));
    choice.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse' && i !== current) select(i);
    });

    let press;
    function moved(point) {
      return !press || point.identifier !== press.identifier ||
        Math.hypot(point.clientX - press.clientX, point.clientY - press.clientY) > 10;
    }
    choice.addEventListener('touchstart', event => {
      press = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    choice.addEventListener('touchmove', event => {
      if (moved(event.touches[0])) press = null;
    }, { passive: true });
    choice.addEventListener('touchcancel', () => { press = null; });
    choice.addEventListener('touchend', event => {
      if (!event.cancelable) return;
      event.preventDefault();
      const tap = !moved(event.changedTouches[0]);
      press = null;
      if (tap) openWork();
    }, { passive: false });
  });

  function bindCarousel() {
    // A card can still be offscreen when Tab focuses it during a slide change.
    function keepCentered() {
      if (reel && portfolio.scrollLeft) portfolio.scrollLeft = 0;
    }
    portfolio.addEventListener('focusin', keepCentered);
    portfolio.addEventListener('scroll', keepCentered, { passive: true });

    slides.forEach((slide, i) => {
      slide.addEventListener('click', event => {
        if (!reel || i === current) return;
        event.preventDefault();
        select(i);
      });
    });

    if (reel) track.style.touchAction = 'pan-y pinch-zoom';
    let touch;
    track.addEventListener('touchstart', event => {
      touch = reel && event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    track.addEventListener('touchcancel', () => { touch = null; });
    track.addEventListener('touchend', event => {
      if (!touch) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - touch.clientX;
      const dy = end.clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
      if (event.cancelable) event.preventDefault();
      select(current - Math.sign(dx));
    }, { passive: false });
  }

  bindCarousel();
  document.getElementById('prev').addEventListener('click', () => select(current - 1));
  document.getElementById('next').addEventListener('click', () => select(current + 1));
  document.addEventListener('keydown', event => {
    if (portfolio.hidden || portfolio.inert || event.defaultPrevented) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.key === 'Enter' && event.target === title) {
      event.preventDefault();
      if (!event.repeat) slides[current].click();
      return;
    }
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(current + step);
    if (choices.includes(event.target)) choices[current].focus({ preventScroll: true });
    if (slides.includes(event.target)) slides[current].focus({ preventScroll: true });
  });

  const visibility = new MutationObserver(syncAddress);
  const options = { attributes: true, attributeFilter: ['hidden', 'inert'] };
  visibility.observe(intro, options);
  visibility.observe(portfolio, options);
  window.addEventListener('hashchange', openFromHash);
  if (worksHash.test(location.hash)) openFromHash();
  else select(0);
})();


