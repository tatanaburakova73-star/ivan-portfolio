'use strict';
(async () => {
  if(window.mapsReady)await window.mapsReady;
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const data = [
    {name:'Солнце', map:'sun', category:'Звезда', diameter:'1 400 000 км', distance:'99,8 %', year:'230 млн лет',
      text:'Свет от Солнца идёт до Земли чуть больше восьми минут. Его внешняя атмосфера, корона, в сотни раз горячее видимой поверхности.',
      tint:[1,.62,.18],rim:[1,.49,.12],speed:.025,mini:31},
    {name:'Меркурий', map:'mercury', category:'Земная группа', diameter:'4 879 км', distance:'57,9 млн км', year:'88 суток',
      text:'С самой маленькой планеты можно увидеть двойной восход. В некоторых местах Солнце поднимается, уходит за горизонт и снова восходит.',
      tint:[.64,.62,.60],rim:[.34,.33,.31],mini:17},
    {name:'Венера', map:'venus_atmosphere', category:'Земная группа', diameter:'12 104 км', distance:'108,2 млн км', year:'224,7 суток',
      text:'Под плотными облаками скрывается самая горячая планета системы. Венера вращается в обратную сторону, и Солнце здесь восходит на западе.',
      tint:[.88,.59,.32],rim:[1,.65,.25],speed:-.035,mini:24},
    {name:'Земля', map:'earth_daymap', category:'Земная группа', diameter:'12 756 км', distance:'149,6 млн км', year:'365,25 суток',
      text:'Вода покрывает около 71 % поверхности Земли. Над океанами плывут облака, а на ночной стороне видны огни городов.',
      tint:[.13,.36,.83],rim:[.18,.55,1],tilt:-.409,speed:.063,mini:26},
    {name:'Марс', map:'mars', category:'Земная группа', diameter:'6 792 км', distance:'228 млн км', year:'687 суток',
      text:'Ржавый оттенок Марсу придают оксиды железа в пыли. Вдоль экватора почти на четыре тысячи километров тянутся Долины Маринер.',
      tint:[.82,.35,.17],rim:[.98,.49,.24],tilt:-.43,mini:21},
    {name:'Юпитер', map:'jupiter', category:'Газовый гигант', diameter:'142 984 км', distance:'778,5 млн км', year:'11,86 года',
      text:'Большое Красное Пятно на Юпитере — гигантский вихрь. Он шире Земли и бушует в полосатой атмосфере уже несколько столетий.',
      tint:[.85,.68,.52],rim:[.8,.65,.5],tilt:-.057,speed:.083,mini:33},
    {name:'Сатурн', map:'saturn', category:'Газовый гигант', diameter:'120 536 км', distance:'1 432 млн км', year:'29,45 года',
      text:'Кольца Сатурна состоят из миллиардов обломков льда и камня. Одни размером с пылинку, другие сопоставимы с горами.',
      tint:[.89,.79,.53],rim:[.88,.74,.5],tilt:.366,speed:.075,mini:26},
    {name:'Уран', map:'uranus', category:'Ледяной гигант', diameter:'51 118 км', distance:'2 867 млн км', year:'84 года',
      text:'Ось Урана наклонена почти на 98 градусов. Планета словно катится по орбите на боку, а полярный день длится около 42 земных лет.',
      tint:[.43,.88,.94],rim:[.38,.95,1],tilt:-1.707,speed:.06,mini:24},
    {name:'Нептун', map:'neptune', category:'Ледяной гигант', diameter:'49 528 км', distance:'4 515 млн км', year:'164,8 года',
      text:'На самой далёкой планете дуют самые быстрые ветры Солнечной системы. Они разгоняют облака метана до двух тысяч километров в час.',
      tint:[.12,.28,.97],rim:[.20,.46,1],tilt:-.49,speed:.064,mini:24}
  ];
  const from = new URLSearchParams(location.search).get('from')==='list'?'list':'reel';
  $('return').href=from+'.html#works-2';
  $('forward').href='orvyn.html?from='+from;
  let current=-1, zoom=1, playing=!reduced.matches, warning=false;
  const rail=$('route'), detail=$('detail'), overview=$('home'), space=$('universe');
  const icon = (id,name) => {const use=$(id).querySelector('use');use.setAttribute('href','#'+name);use.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href','#'+name)};
  const title = (id,text) => {$(id).title=text;$(id).setAttribute('aria-label',text)};
  const buttons = [{name:'Обзор'},...data].map((item,i)=>{
    const button=document.createElement('button');
    button.type='button';
    const mini=document.createElement('span');
    mini.className='mini '+(item.map||'');
    mini.setAttribute('aria-hidden','true');
    if(i){
      mini.style.setProperty('--image','url("maps/'+item.map+'.lite.jpg")');
      mini.style.setProperty('--size',item.mini+'px');
      mini.append(document.createElement('i'));
    }else{
      mini.innerHTML='<svg><use href="#grid"/></svg>';
    }
    button.append(mini,item.name);
    button.addEventListener('click',()=>select(i-1));
    rail.append(button);
    return button;
  });
  const scene=createAtlasScene(data,(message,isFallback)=>{
    $('message').textContent=message;
    $('message').hidden=!message;
    warning=isFallback;
    if(isFallback){
      document.body.classList.add('still');
      $('motion').hidden=true;$('dragInfo').hidden=true;
      $('hint').textContent=current===-1?'Выберите планету':'';
      $('zoom').hidden=current===-1;
    }
  },reduced);
  function refreshZoom(){
    $('near').disabled=zoom>=1.8;
    $('far').disabled=zoom<=.72;
  }
  function select(index,initial=false){
    index=index>=data.length?-1:index< -1?data.length-1:index;
    const item=data[index];
    const fromOverview=current<0;
    const focused=!!item;
    const needsFocus = (focused && document.activeElement===$('launch')) || (!focused && document.activeElement===$('overview'));
    current=index;zoom=1;
    document.body.classList.remove('magnified');
    document.body.classList.toggle('focused',focused);
    detail.hidden=!focused;overview.hidden=focused;
    $('zoom').hidden=!focused;
    $('hint').textContent=focused?(warning?'':'Перетащите, чтобы вращать'):'Выберите планету';
    if(focused){
      $('category').textContent=index===0?item.category:'0'+index+' / 08  ·  '+item.category;
      $('name').textContent=item.name;
      $('description').textContent=item.text;
      $('diameter').textContent=item.diameter;
      $('measure').textContent=index?'До Солнца':'Доля массы';
      $('distance').textContent=item.distance;
      $('period').textContent=index?'Длина года':'Оборот в Галактике';
      $('year').textContent=item.year;
    }
    document.title=(focused?item.name:'Солнечная система')+' · Орбита';
    buttons.forEach((button,i)=>button.setAttribute('aria-current',String(i===index+1)));
    const active=buttons[index+1];
    const left=active.offsetLeft+active.offsetWidth/2-rail.clientWidth/2;
    try{rail.scrollTo({left,behavior:initial||reduced.matches?'auto':'smooth'})}catch{rail.scrollLeft=left}
    refreshZoom();
    if(initial)return;
    if(needsFocus)active.focus({preventScroll:true});
    scene.flyTo(index);
    if(!reduced.matches){
      const panel=focused?detail:overview;
      if(typeof panel.getAnimations==='function')panel.getAnimations().forEach(animation=>animation.cancel());
      const delay=scene.fallback?0:fromOverview?680:focused?370:940;
      if(typeof panel.animate==='function')panel.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:410,delay,fill:'backwards'});
    }
  }
  function changeZoom(value) {
    if(current<0)return;
    const next=Math.max(.72,Math.min(1.8,value));
    if(next===zoom)return;
    zoom=next;
    document.body.classList.toggle('magnified',zoom>1.17);
    scene.flyTo(current,zoom);refreshZoom();
  }
  function playMotion(value){
    playing=value;
    icon('motion',playing?'pause':'play');
    title('motion',playing?'Остановить вращение':'Продолжить вращение');
    scene.setPlaying(playing);
  }
  const goBack=()=>select(-1);
  $('brand').onclick=goBack;
  $('launch').onclick=()=>select(0);
  $('overview').onclick=goBack;
  $('prev').onclick=()=>select(current-1);
  $('next').onclick=()=>select(current+1);
  $('motion').onclick=()=>playMotion(!playing);
  $('near').onclick=()=>changeZoom(zoom+.18);
  $('far').onclick=()=>changeZoom(zoom-.18);
  const about=$('about');
  function openHelp(){
    if(typeof about.showModal==='function'){about.showModal();return}
    about.classList.add('dialog-fallback');about.setAttribute('open','');$('dismiss').focus();
  }
  function closeHelp(){
    if(typeof about.close==='function'&&!about.classList.contains('dialog-fallback'))about.close();
    else{about.removeAttribute('open');about.classList.remove('dialog-fallback')}
    $('help').focus();
  }
  $('help').onclick=openHelp;
  $('dismiss').onclick=closeHelp;
  about.addEventListener('click',event=>{
    if(event.target!==about)return;
    const rect=about.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeHelp();
  });
  const motionChange=()=>playMotion(!reduced.matches);
  if(typeof reduced.addEventListener==='function')reduced.addEventListener('change',motionChange);
  else if(typeof reduced.addListener==='function')reduced.addListener(motionChange);
  const fullElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const enterFull=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
  const exitFull=document.exitFullscreen||document.webkitExitFullscreen;
  $('fullscreen').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled)||!enterFull||!exitFull;
  $('fullscreen').onclick=async()=>{
    try {
      if(fullElement())await exitFull.call(document);
      else await enterFull.call(document.documentElement);
    }catch{ $('fullscreen').hidden=true }
  };
  function fullChange(){
    const full=!!fullElement();
    icon('fullscreen',full?'shrink':'expand');
    title('fullscreen',full?'Выйти из полноэкранного режима':'На весь экран');
  }
  document.addEventListener('fullscreenchange',fullChange);
  document.addEventListener('webkitfullscreenchange',fullChange);
  let audio,gain;
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  $('sound').hidden=!AudioEngine;
  $('sound').onclick=async()=>{
    if(!audio){
      try{audio=new AudioEngine()}catch{$('sound').hidden=true;return}
      gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination);
      // Slowly beating fifths, generated on this device only after a click.
      for(const frequency of [55,82.4,110,110.17,164.81,220.3]){
        const osc=audio.createOscillator(),level=audio.createGain();
        osc.frequency.value=frequency;
        level.gain.value=frequency>120 ? .065:.105;
        osc.connect(level);level.connect(gain);osc.start();
      }
    }
    const on=$('sound').getAttribute('aria-pressed')!=='true';
    $('sound').setAttribute('aria-pressed',String(on));
    if(on&&typeof audio.resume==='function'){try{await audio.resume()}catch{$('sound').setAttribute('aria-pressed','false');return}}
    gain.gain.setTargetAtTime(on ? .32:0,audio.currentTime,on ? .72:.1);
  };
  document.addEventListener('visibilitychange',()=>{
    if(!audio)return;
    if(document.hidden&&typeof audio.suspend==='function')Promise.resolve(audio.suspend()).catch(()=>{});
    else if($('sound').getAttribute('aria-pressed')==='true'&&typeof audio.resume==='function')Promise.resolve(audio.resume()).catch(()=>{});
  });
  $('targets').addEventListener('click',event=>{
    const target=event.target.closest('.target');
    if(target)select(Number(target.dataset.id));
  });
  space.addEventListener('wheel',event=>{
    if(current<0||event.ctrlKey)return;
    event.preventDefault();
    changeZoom(zoom*Math.exp(-Math.sign(event.deltaY)*.095));
  },{passive:false});
  const pointers=new Map();
  function distance(){
    const [a,b]=[...pointers.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  space.addEventListener('pointerdown',event=>{
    if(current<0||event.button!==0)return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    try{if(space.setPointerCapture)space.setPointerCapture(event.pointerId)}catch{}
  });
  space.addEventListener('pointermove',event=>{
    const last=pointers.get(event.pointerId);
    if(!last||current<0)return;
    const pinch=pointers.size===2?distance():0;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch>0)changeZoom(zoom*distance()/pinch);
    else if(pointers.size===1)scene.rotate(event.clientX-last.x,event.clientY-last.y);
  });
  for(const key of ['pointercancel','lostpointercapture','pointerup'])space.addEventListener(key,e=>pointers.delete(e.pointerId));
  // Touch fallback on older engines without Pointer Events.
  if(!window.PointerEvent){
    let touches=[];
    const points=event=>Array.from(event.touches,point=>({x:point.clientX,y:point.clientY}));
    space.addEventListener('touchstart',event=>{if(current>=0)touches=points(event)},{passive:true});
    space.addEventListener('touchmove',event=>{
      if(current<0||!touches.length)return;
      const next=points(event);
      if(next.length===1&&touches.length===1)scene.rotate(next[0].x-touches[0].x,next[0].y-touches[0].y);
      else if(next.length===2&&touches.length===2){
        const span=pair=>Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y);
        if(span(touches)>0)changeZoom(zoom*span(next)/span(touches));
      }
      touches=next;
      if(event.cancelable)event.preventDefault();
    },{passive:false});
    for(const type of ['touchend','touchcancel'])space.addEventListener(type,event=>{touches=points(event)},{passive:true});
  }
  document.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    if(about.hasAttribute('open')){
      if(event.key==='Escape'&&about.classList.contains('dialog-fallback')){event.preventDefault();closeHelp()}
      return;
    }
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
      event.preventDefault();
      select(current+(event.key==='ArrowRight'?1:-1));
      if(rail.contains(document.activeElement))buttons[current+1].focus({preventScroll:true});
    }else if(event.key==='Escape'&&!fullElement()){
      if(current<0)$('return').click();else goBack();
    }else if(event.key==='+'||event.key==='=')changeZoom(zoom+.18);
    else if(event.key==='-')changeZoom(zoom-.18);
    else if(event.key==='Home')goBack();
    else if(/^[0-8]$/.test(event.key))select(Number(event.key));
  });
  select(-1,true);
  playMotion(playing);
})();