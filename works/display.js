(() => {
  const logo = document.querySelector('.logo canvas');
  const ctx = logo?.getContext('2d');
  if (ctx) {
  // Custom pixel wordmark: keep the exact display spelling RaigeR.
  const R = [
    '11111100','11111110','11000110','11000110','11111110',
    '11111000','11001100','11000110','11000011','00000000','00000000'
  ];
  const glyphs = [
    R,
    ['00000000','00000000','00111100','01111110','00000110','00111110','01100110','01100110','00111111','00000000','00000000'],
    ['110','110','000','110','110','110','110','110','110','000','000'],
    ['00000000','00000000','00111110','01100110','11000110','11000110','11000110','01111110','00000110','01100110','00111100'],
    ['00000000','00000000','00111100','01100110','11000110','11111110','11000000','01100000','00111110','00000000','00000000'],
    R
  ];
  const cellX = 9, cellY = 10, depth = 13;
  const columns = glyphs.reduce((sum, letter) => sum + letter[0].length, 0) + glyphs.length - 1;
  logo.width = columns * cellX + depth;
  logo.height = 11 * cellY + depth;
  function stamp(ink, shift) {
    ctx.fillStyle = ink;
    let offset = 0;
    glyphs.forEach(letter => {
      letter.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '1') ctx.fillRect((offset + x) * cellX + shift, y * cellY + shift, cellX, cellY);
        }
      });
      offset += letter[0].length + 1;
    });
  }
  stamp('#ffaf34', 13);
  stamp('#7b3b0d', 10);
  stamp('#ffac2b', 6);
  stamp('#7e400d', 4);
  const gold = ctx.createLinearGradient(0, 0, 0, 110);
  gold.addColorStop(0, '#ffcb5b');
  gold.addColorStop(1, '#ff9915');
  stamp(gold, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(86,35,0,.54)';
  for (let y = 8; y < logo.height; y += cellY) ctx.fillRect(0, y, logo.width, 2);

  } else if (logo) {
    const fallback = document.createElement('span');
    fallback.className = 'logo-fallback';
    fallback.textContent = 'RaigeR';
    logo.replaceWith(fallback);
  }

  const prompt = document.getElementById('prompt');
  const start = document.getElementById('start');
  const reply = document.getElementById('reply');
  const intro = document.getElementById('intro');
  const form = document.getElementById('command');
  const empty = () => { form.dataset.empty = String(!prompt.value); };
  prompt.addEventListener('input', empty);
  empty();
  const hint = 'Введи «работы», «подход», «обо мне» или «контакты»';
  const compactHint = 'Введи «работы» или «обо мне»';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 700px), (max-height: 580px)');
  const placeholder = () => narrow.matches ? compactHint : hint;
  let typed = 0;
  let timer;
  function showHint() {
    clearTimeout(timer);
    prompt.placeholder = placeholder();
  }
  function typeHint() {
    if (reduced.matches || document.hidden || document.activeElement === prompt || intro.hidden) {
      showHint();
      return;
    }
    const label = placeholder();
    prompt.placeholder = label.slice(0, typed += 2);
    if (typed < label.length) timer = setTimeout(typeHint, 78);
  }
  if (reduced.matches) showHint();
  else timer = setTimeout(typeHint, 920);
  const watchMedia = (query, fn) => query.addEventListener ? query.addEventListener('change', fn) : query.addListener?.(fn);
  watchMedia(narrow, showHint);
  watchMedia(reduced, showHint);
  document.addEventListener('visibilitychange', () => { if (document.hidden) showHint(); });
  new MutationObserver(() => { if (intro.hidden) showHint(); }).observe(intro, { attributes: true, attributeFilter: ['hidden'] });
  prompt.addEventListener('focus', showHint);

  const answers = new Map([
    ['обо мне', 'Я RaigeR. Рисую макеты и вручную создаю сайты.'],
    ['подход', 'Сначала разбираюсь в задаче, потом делаю набросок и прорабатываю детали.'],
    ['контакты', 'Контакты появятся здесь позже.'],
    ['помощь', 'Команды: работы, подход, обо мне, контакты, очистить.'],
    ['привет', 'Привет! Я RaigeR. Нажми пробел, чтобы войти в кинозал.'],
    ['очистить', '']
  ]);
  document.getElementById('command').addEventListener('submit', event => {
    event.preventDefault();
    const command = prompt.value.trim().toLowerCase().replace(/\s+/g, ' ');
    prompt.value = '';
    empty();
    if (command === 'работы' || command === 'портфолио' || command === 'кинозал') {
      prompt.blur();
      start.click();
      return;
    }
    reply.textContent = answers.get(command) ?? answers.get('помощь');
  });
  document.addEventListener('keydown', event => {
    if (intro.hidden || intro.inert || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      prompt.value = '';
      empty();
      reply.textContent = '';
      prompt.blur();
    } else if (event.key.length === 1 && event.key !== ' ' && !event.isComposing && document.activeElement !== prompt) {
      prompt.focus({ preventScroll: true });
    }
  });
})();

