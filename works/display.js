(() => {
  const logo = document.querySelector('.logo canvas');
  const ctx = logo.getContext('2d');
  // Pixel outlines for the four Cyrillic letters.
  const glyphs = [
    [
      '111000111', '111000111', '111001111', '111011111', '111111111',
      '111110111', '111100111', '111000111', '111000111'
    ],
    [
      '111111110', '111111111', '111000111', '111000111', '111111110',
      '111000111', '111000111', '111111111', '111111110'
    ],
    [
      '001111100', '011111110', '111000111', '111000111', '111111111',
      '111111111', '111000111', '111000111', '111000111'
    ],
    [
      '111000111', '111000111', '111000111', '111111111', '111111111',
      '111000111', '111000111', '111000111', '111000111'
    ]
  ];
  function stamp(ink, shift) {
    ctx.fillStyle = ink;
    glyphs.forEach((letter, index) => {
      letter.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '1') ctx.fillRect((index * 10 + x) * 9 + shift, y * 11 + shift, 9, 11);
        }
      });
    });
  }
  stamp('#ffaf34', 13);
  stamp('#7b3b0d', 10);
  stamp('#ffac2b', 6);
  stamp('#7e400d', 4);
  const gold = ctx.createLinearGradient(0, 0, 0, 102);
  gold.addColorStop(0, '#ffcb5b');
  gold.addColorStop(1, '#ff9915');
  stamp(gold, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(86,35,0,.54)';
  for (let y = 9; y < 112; y += 11) ctx.fillRect(0, y, 380, 2);

  const prompt = document.getElementById('prompt');
  const start = document.getElementById('start');
  const reply = document.getElementById('reply');
  const intro = document.getElementById('intro');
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
    if (reduced.matches || document.activeElement === prompt || intro.hidden) {
      showHint();
      return;
    }
    const label = placeholder();
    prompt.placeholder = label.slice(0, ++typed);
    if (typed < label.length) timer = setTimeout(typeHint, 43);
  }
  if (reduced.matches) showHint();
  else timer = setTimeout(typeHint, 920);
  narrow.addEventListener('change', showHint);
  prompt.addEventListener('focus', showHint);

  const answers = new Map([
    ['обо мне', 'Я Иван. Рисую макеты и вручную создаю сайты.'],
    ['подход', 'Сначала разбираюсь в задаче, потом делаю набросок и прорабатываю детали.'],
    ['контакты', 'Контакты появятся здесь позже.'],
    ['помощь', 'Команды: работы, подход, обо мне, контакты, очистить.'],
    ['привет', 'Привет! Я Иван. Нажми пробел, чтобы войти в кинозал.'],
    ['очистить', '']
  ]);
  document.getElementById('command').addEventListener('submit', event => {
    event.preventDefault();
    const command = prompt.value.trim().toLowerCase().replace(/\s+/g, ' ');
    prompt.value = '';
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
      reply.textContent = '';
      prompt.blur();
    } else if (event.key.length === 1 && event.key !== ' ' && !event.isComposing && document.activeElement !== prompt) {
      prompt.focus({ preventScroll: true });
    }
  });
})();

