(() => {
  const prompt=document.getElementById('prompt'),start=document.getElementById('start');
  const reply=document.getElementById('reply'),intro=document.getElementById('intro'),form=document.getElementById('command');
  const contacts=document.getElementById('contacts'),card=document.getElementById('contact-card'),close=document.getElementById('close-contact');
  const narrow=matchMedia('(max-width:700px),(max-height:580px)');
  function hint(){prompt.placeholder=narrow.matches?'Команда: помощь':'Команда: работы, контакты, помощь'}
  hint();if(narrow.addEventListener)narrow.addEventListener('change',hint);else narrow.addListener?.(hint);
  function showContact(){reply.textContent='';card.hidden=false;contacts.setAttribute('aria-expanded','true');close.focus({preventScroll:true});}
  function closeContact(restore=true){if(card.hidden)return;card.hidden=true;contacts.setAttribute('aria-expanded','false');if(restore)contacts.focus({preventScroll:true});}
  contacts.addEventListener('click',()=>card.hidden?showContact():closeContact());
  close.addEventListener('click',()=>closeContact());
  intro.addEventListener('raiger:close-contact',()=>closeContact(false));
  const answers=new Map([
    ['обо мне','Я RaigeR. Занимаюсь веб-дизайном, разработкой и 3D motion.'],
    ['подход','От идеи и наброска к деталям и интерактивной реализации.'],
    ['помощь','Команды: работы, подход, обо мне, контакты, очистить.'],
    ['привет','Привет! Я RaigeR. Войди в кинозал, чтобы посмотреть работы.'],
    ['очистить','']
  ]);
  form.addEventListener('submit',event=>{
    event.preventDefault();const command=prompt.value.trim().toLowerCase().replace(/\s+/g,' ');prompt.value='';
    if(['работы','портфолио','кинозал'].includes(command)){reply.textContent='';prompt.blur();start.click();return;}
    if(command==='контакты'){prompt.blur();showContact();return;}
    closeContact(false);reply.textContent=answers.get(command)??answers.get('помощь');
  });
  document.addEventListener('keydown',event=>{
    if(intro.hidden||intro.inert||event.ctrlKey||event.altKey||event.metaKey||event.isComposing)return;
    if(event.key==='Escape'){if(!card.hidden){event.preventDefault();closeContact();return;}prompt.value='';reply.textContent='';prompt.blur()}
    else if(event.key.length===1&&event.key!==' '&&card.hidden&&document.activeElement!==prompt&&!event.target.closest?.('button,a,textarea,select,[contenteditable]'))prompt.focus({preventScroll:true});
  });
})();

(() => {
  const intro=document.getElementById('intro'),scene=document.getElementById('scene'),screen=document.getElementById('screen');
  const contactCard=document.getElementById('contact-card');
  const phosphor=screen.querySelector('.phosphor'),start=document.getElementById('start'),portfolio=document.getElementById('portfolio');
  const title=document.getElementById('title'),back=document.getElementById('back'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  // The picture type hint handles older Safari; also recover from a decoder or network error.
  const room=document.getElementById('room');
  function recoverHero(){
    if(/\.avif(?:$|[?#])/i.test(room.currentSrc||'')){
      room.closest('picture').querySelectorAll('source[type="image/avif"]').forEach(source=>source.remove());
      room.src=room.getAttribute('src');
    }
  }
  room.addEventListener('error',recoverHero);
  if(room.complete&&!room.naturalWidth)recoverHero();
  // The hero is the only eager view. Load the cinema on actual intent or a direct gallery URL.
  const galleryHash=/^#(?:works|reel)(?:-[123])?$/;
  let galleryPromise=null;
  function ensureGallery(){
    if(galleryPromise)return galleryPromise;
    const css=document.createElement('link'),script=document.createElement('script');
    css.rel='stylesheet';css.href=new URL('gallery.css',document.baseURI).href;
    script.src=new URL('browse.js',document.baseURI).href;script.async=true;
    function load(node,name){return new Promise((resolve,reject)=>{
      node.addEventListener('load',resolve,{once:true});
      node.addEventListener('error',()=>reject(new Error(name)),{once:true});
      document.head.append(node);
    })}
    // Fetch both files concurrently. The controller registers an initializer, so it
    // cannot reveal or bind the cinema before the stylesheet and script both finish.
    galleryPromise=Promise.all([load(css,'gallery stylesheet'),load(script,'gallery controller')]).then(()=>{
      const init=window.__raigerGalleryInit;
      if(typeof init!=='function')throw new Error('gallery controller not available');
      delete window.__raigerGalleryInit;init();
    }).catch(error=>{css.remove();script.remove();delete window.__raigerGalleryInit;galleryPromise=null;throw error});
    return galleryPromise;
  }
  const reportFailure=()=>{document.getElementById('reply').textContent='Не удалось загрузить кинозал. Нажмите ещё раз.'};
  const prepare=()=>{if(!intro.hidden&&!document.hidden)ensureGallery().catch(()=>{})};
  start.addEventListener('pointerenter',prepare,{once:true});
  start.addEventListener('focusin',prepare,{once:true});
  function openDeepLink(){
    if(!galleryHash.test(location.hash))return;
    document.documentElement.classList.add('gallery-pending');
    ensureGallery().catch(()=>{intro.hidden=false;portfolio.hidden=true;reportFailure();try{history.replaceState(history.state,'',location.href.split('#')[0])}catch{}}).finally(()=>document.documentElement.classList.remove('gallery-pending'));
  }
  window.addEventListener('pagereveal',event=>{
    const transition=event.viewTransition;
    if(!transition||(!galleryHash.test(location.hash)&&portfolio.hidden)||typeof transition.skipTransition!=='function')return;
    if(transition.ready&&typeof transition.ready.catch==='function')transition.ready.catch(()=>{});
    transition.skipTransition();
  });
  openDeepLink();window.addEventListener('hashchange',()=>{if(!galleryPromise&&galleryHash.test(location.hash))openDeepLink()});
  let transitioning=false;
  const flight=1120,fade=280,total=flight+fade;
  // The actual glass bounds are the flight target. It works for both responsive compositions.
  function geometry(){
    const frame=intro.getBoundingClientRect(),glass=screen.getBoundingClientRect(),bounds=scene.getBoundingClientRect();
    const x=glass.left+glass.width/2,y=glass.top+glass.height/2;
    return {origin:[x-bounds.left,y-bounds.top],dx:frame.left+frame.width/2-x,dy:frame.top+frame.height/2-y,zoom:Math.max(frame.width/Math.max(1,glass.width),frame.height/Math.max(1,glass.height))*1.025};
  }
  function flightKeys(g){
    const keys=[];
    for(let i=0;i<=12;i++){
      const p=i/12,e=(1-Math.cos(Math.PI*p))/2,s=g.zoom**e;
      keys.push({offset:p*flight/total,transform:`translate3d(${g.dx*e}px,${g.dy*e}px,0) scale(${s})`});
    }
    keys.push({...keys[keys.length-1],offset:1});return keys;
  }
  function fly(entering){
    if(!scene.animate||!intro.animate||!phosphor.animate)return Promise.resolve();
    const g=geometry();scene.style.transformOrigin=`${g.origin[0]}px ${g.origin[1]}px`;
    const options={duration:total,fill:'both',easing:'linear',direction:entering?'normal':'reverse'};
    const animations=[];let settled=false,timer;
    return new Promise(resolve=>{
      const watch=()=>{if(reduced.matches||document.hidden)finish()};
      const resize=()=>finish();
      function finish(){if(settled)return;settled=true;clearTimeout(timer);document.removeEventListener('visibilitychange',watch);window.removeEventListener('resize',resize);reduced.removeEventListener?.('change',watch);reduced.removeListener?.(watch);animations.forEach(a=>a.cancel());resolve()}
      try{
        scene.style.willChange='transform';intro.style.willChange='opacity';phosphor.style.willChange='opacity';
        animations.push(scene.animate(flightKeys(g),options));
        animations.push(intro.animate([{opacity:1,offset:0},{opacity:1,offset:.80},{opacity:0,offset:1}],options));
        const portrait=matchMedia('(max-aspect-ratio:4/5)').matches;
        animations.push(phosphor.animate([{opacity:1,offset:0},{opacity:1,offset:portrait ? .34 : .53},{opacity:0,offset:portrait ? .65 : .80},{opacity:0,offset:1}],options));
        document.addEventListener('visibilitychange',watch);window.addEventListener('resize',resize,{once:true});if(reduced.addEventListener)reduced.addEventListener('change',watch);else reduced.addListener?.(watch);
        timer=setTimeout(finish,total+250);Promise.all(animations.map(a=>a.finished)).then(finish,finish);
      }catch{finish()}
    });
  }
  async function transition(entering){
    if(transitioning||entering===intro.hidden)return;
    transitioning=true;
    if(entering){
      start.setAttribute('aria-busy','true');
      try{await ensureGallery()}catch{reportFailure();start.removeAttribute('aria-busy');transitioning=false;return;}
      start.removeAttribute('aria-busy');
      if(intro.hidden){transitioning=false;return;}
    }
    intro.dispatchEvent(new Event('raiger:close-contact'));intro.inert=true;portfolio.inert=true;intro.hidden=false;portfolio.hidden=false;
    portfolio.scrollTop=0;try{window.scrollTo(0,0)}catch{}
    try{if(!reduced.matches){document.body.classList.add('entering');await fly(entering)}}
    finally{
      intro.hidden=entering;portfolio.hidden=!entering;document.body.classList.remove('entering');
      for(const element of [intro,scene,phosphor])for(const property of ['opacity','transform','transform-origin','will-change'])element.style.removeProperty(property);
      intro.inert=false;portfolio.inert=false;transitioning=false;(entering?title:start).focus({preventScroll:true});
    }
  }
  start.addEventListener('click',()=>transition(true));
  screen.addEventListener('click',event=>{if(contactCard.hidden&&!event.target.closest('button,input,form,output,a,textarea,select,#contact-card'))transition(true)});
  back.addEventListener('click',()=>transition(false));
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.metaKey||event.altKey||event.ctrlKey||event.isComposing)return;
    if(event.key==='Escape'&&!portfolio.hidden){event.preventDefault();if(!event.repeat)transition(false);return}
    const space=event.code==='Space'||event.key===' ';
    if(intro.hidden||!contactCard.hidden||(!space&&event.key!=='Enter'))return;
    if(event.target instanceof HTMLInputElement){if(!space||event.target.value!=='')return}
    else if(event.target.closest?.('button,a,textarea,select,[contenteditable]'))return;
    event.preventDefault();if(!event.repeat)transition(true);
  });
})();
