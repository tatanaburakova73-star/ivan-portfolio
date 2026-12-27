'use strict';
// A single perspective camera moves between the real positions of the meshes.
// The overview is art-directed, with compressed distances and enlarged rocky worlds.
function createAtlasScene(data, report, reduced) {
  const canvas = document.querySelector('#cosmos');
  const targets = document.querySelector('#targets');
  const stars = document.querySelector('#stars');
  const still = document.querySelector('#still');
  const host = document.querySelector('#universe');
  const clamp = (v, min=0, max=1) => Math.min(max,Math.max(min,v));
  const mix = (a,b,f) => a+(b-a)*f;
  const smooth = t => t*t*(3-2*t);
  const TAU = Math.PI*2;
  const labels = data.map((item, index) => {
    const target = document.createElement('div');
    target.className = 'target';
    target.dataset.id = index;
    if(index) {
      const label = document.createElement('span');
      label.textContent = item.name;
      target.append(label);
    }
    targets.append(target);
    return target;
  });
  const shaderVertex = `
    varying vec2 tex;
    varying vec3 normalView;
    varying vec3 viewDir;
    void main() {
      tex=uv;
      normalView=normalMatrix*normal;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      viewDir=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`;
  const shaderFragment = `
    varying vec2 tex;
    varying vec3 normalView;
    varying vec3 viewDir;
    uniform sampler2D surface;
    uniform vec3 rim;
    uniform vec3 lightDir;
    uniform vec3 tint;
    uniform float time;
    uniform float opacity;
    uniform float loaded;
    #ifdef EARTH
      uniform sampler2D night;
      uniform sampler2D clouds;
    #endif
    void main() {
      vec3 n=normalize(normalView);
      vec3 toEye=normalize(viewDir);
      vec3 light=normalize(lightDir);
      vec3 base=mix(tint,texture2D(surface,tex).rgb,loaded);
      float mu=max(0.,dot(n,toEye));
      float side=dot(n,light);
      float daylight=smoothstep(-.095,.43,side);
      #ifdef SUN
        float plasma=texture2D(surface,tex*vec2(2.,1.5)+vec2(.004*time,.02)).r;
        vec3 col=base*vec3(1.33,1.14,.91)+vec3(.16,.065,.01)*plasma;
        col=mix(col,vec3(1.,.51,.075),.51*pow(1.-mu,2.));
        col+=vec3(.12,.22,.07)*pow(1.-mu,16.);
      #else
        vec3 col=base*(vec3(.077,.086,.117)+(.48*daylight+.61*pow(max(0.,side),.6))*vec3(1.06,1.02,1.));
        col+=vec3(.014,.019,.034)*(1.-daylight);
        #ifdef EARTH
          vec3 lights=texture2D(night,tex).rgb;
          float cloud=texture2D(clouds,tex+vec2(time*.00125,0.)).r;
          float ocean=smoothstep(.04,.28,base.b-base.r);
          float spec=pow(max(0.,dot(n,normalize(light+toEye))),45.)*ocean;
          col+=lights*vec3(1.27,1.13,.91)*(1.-daylight)+vec3(.38,.47,.54)*spec;
          col=mix(col,vec3(1.09,1.1,1.12)*(.095+.9*daylight),cloud*.91);
        #endif
        float fresnel=pow(1.-mu,3.8);
        col+=rim*(fresnel*(.14+.87*daylight)+.115*pow(1.-mu,1.65)*daylight);
      #endif
      gl_FragColor=vec4(col,opacity);
    }`;
  const ringFragment = `
    varying vec2 tex;
    uniform sampler2D rings;
    uniform float opacity;
    uniform vec3 lightDir;
    varying vec3 viewDir;
    uniform vec3 origin;
    uniform float radius;
    void main() {
      vec4 rock=texture2D(rings,tex);
      vec3 p=(-viewDir-origin)/radius;
      vec3 light=normalize(lightDir);
      float d=length(p+light*max(0.,-dot(light,p)));
      float shadow=smoothstep(.92,1.04,d);
      gl_FragColor=vec4(rock.rgb*vec3(1.2,1.15,1.1)*(.18+.82*shadow),rock.a*opacity);
    }`;
  const hazeFragment = `
    varying vec2 tex;
    uniform vec3 tint;
    uniform float opacity;
    uniform float time;
    uniform float scale;
    void main() {
      vec2 p=tex*2.-1.;
      float d=length(p)*scale;
      float f=max(0.,d-.99);
      float alpha=(.31*exp(-f*13.)+.08*exp(-f*5.))*smoothstep(.88,1.02,d);
      #ifdef SUN
        float a=atan(p.y,p.x);
        float rays=sin(39.*a+time*.3+sin(25.*a-time*.24))*cos(57.*a+f*3.+time*.22);
        rays+=.47*sin(89.*a-time*.23)+.35*sin(237.*a+time*.32)+.28*cos(21.*a+time*.1);
        alpha=.74*exp(-f*9.)+.36*exp(-f*2.7)+.21*exp(-f*1.1);
        alpha*=1.+.19*rays*exp(-f*2.);
        alpha*=smoothstep(.76,1.,d);
      #endif
      gl_FragColor=vec4(tint,alpha*opacity*(1.-smoothstep(.76*scale,scale,d)));
    }`;
  let renderer, camera, scene, T, sphere, detailSphere;
  const economy=matchMedia('(pointer:coarse)').matches ||
    (navigator.deviceMemory && navigator.deviceMemory<=4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency<=4) ||
    !!(navigator.connection && navigator.connection.saveData);
  const lite=file=>file.replace(/\.jpg$/,'.lite.jpg');
  const recentDetails=[];
  let lastDraw=0, deviceRatio=0;
  let width, height, portrait, coords, fallback=false, current=-1, zoom=1, elapsed=0;
  let previous=0, flight, motion=!reduced.matches, raf=0;
  const objects=[], textures=new Map();
  let imagesDone=0, totalMaps=0, failed=0;
  const skyImage = new Image();
  skyImage.onload=()=>{if(width) drawSky()};
  skyImage.src='solar/maps/stars_milky_way.lite.jpg';
  function drawSky() {
    const ratio=Math.min(economy?1.25:1.75,window.devicePixelRatio || 1,Math.sqrt((economy?1200000:2200000)/(width*height)));
    stars.width=Math.ceil(width*ratio);
    stars.height=Math.ceil(height*ratio);
    const ctx=stars.getContext('2d',{alpha:false});
    if(!ctx)return;
    ctx.scale(ratio,ratio);
    ctx.fillStyle='#03060d';
    ctx.fillRect(0,0,width,height);
    if(skyImage.naturalWidth){
      ctx.save();
      ctx.translate(width*.47,height*.49);
      ctx.rotate(portrait?-.9:-.46);
      const span=Math.max(width*1.4,height*2);
      ctx.globalAlpha=.38;
      ctx.drawImage(skyImage,-span*.5,-span*.25,span,span*.5);
      ctx.restore();
    }
    let seed=7623;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    function glow(x,y,r,color) {
      const grad=ctx.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,color);
      grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=grad;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    ctx.globalCompositeOperation='lighter';
    glow(.71*width,.37*height,width*.57,'rgba(58,94,152,.22)');
    glow(.41*width,.59*height,height*.53,'rgba(96,65,58,.15)');
    glow(.95*width,.72*height,height*.64,'rgba(21,51,93,.15)');
    for(let i=0;i<Math.min(economy?2100:4200,Math.max(740,width*height/575));i++){
      const x=random()*width,y=random()*height;
      const mag=Math.pow(random(),6);
      ctx.fillStyle='rgba(201,221,255,'+(.15+mag*.77)+')';
      ctx.beginPath();ctx.arc(x,y,.23+mag*.82,0,TAU);ctx.fill();
      if(mag>.89)glow(x,y,3+random()*5,random()>.5?'#87bfff61':'#fee2c348');
    }
    if(!coords)return;
    const sun=coords[0];
    const [ox,oy]=[sun.x,sun.y];
    // Keplerian ellipses seen at an angle. Each path passes through its world.
    const tilt=portrait?-.78:-.255, squash=portrait ? .61:.56;
    const radii=coords.map(({x,y})=>Math.hypot((x-ox)*Math.cos(tilt)+(y-oy)*Math.sin(tilt),
      (-(x-ox)*Math.sin(tilt)+(y-oy)*Math.cos(tilt))/squash));
    ctx.save();ctx.translate(ox,oy);ctx.rotate(tilt);
    ctx.lineWidth=.85;
    for(const radius of radii.slice(1)){
      ctx.strokeStyle='rgba(191,205,234,.205)';
      ctx.beginPath();ctx.ellipse(0,0,radius,radius*squash,0,0,TAU);ctx.stroke();
    }
    const beltRadius=mix(radii[4],radii[5],.42);
    for(let i=0;i<(economy?1600:portrait?2100:4000);i++){
      const a=random()*TAU,r=beltRadius*(1+(random()+random()-1)*.063);
      const x=r*Math.cos(a),y=r*Math.sin(a)*squash;
      const sz=.35+Math.pow(random(),4)*1.3;
      ctx.fillStyle='rgba(224,205,180,'+(.08+random()*.46)+')';
      ctx.fillRect(x,y,sz,sz*.93);
    }
    ctx.restore();
    ctx.globalCompositeOperation='source-over';
    const fade=ctx.createLinearGradient(0,0,portrait?0:width*.46,portrait?height*.6:0);
    fade.addColorStop(0,'rgba(3,6,12,.76)');fade.addColorStop(1,'rgba(3,6,12,0)');
    ctx.fillStyle=fade;ctx.fillRect(0,0,width,height);
  }
  // The overview uses small power-of-two maps. Full surfaces are requested
  // only on focus, with separate pre-generated data scripts for file:// origins.
  function mapSource(file) {
    if(location.protocol!=='file:')return Promise.resolve('solar/maps/'+file);
    if(window.LOCAL_MAPS && window.LOCAL_MAPS[file])return Promise.resolve(window.LOCAL_MAPS[file]);
    return new Promise(done=>{
      const script=document.createElement('script');
      script.src='solar/offline/'+file+'.js';
      script.onload=()=>{done(window.LOCAL_MAPS && window.LOCAL_MAPS[file]);script.remove()};
      script.onerror=()=>{done(null);script.remove()};
      document.head.append(script);
    });
  }
  function map(file,onLoad,detail=false) {
    const cached=textures.get(file);
    if(cached){
      if(onLoad){
        if(cached.state==='ready')onLoad(cached.texture);
        else if(cached.state==='pending')cached.callbacks.push(onLoad);
      }
      return cached.texture;
    }
    const tex=new T.Texture();
    // Same wrapping/filtering as TextureLoader; lite images are power-of-two.
    tex.wrapS=file.endsWith('.png')?T.ClampToEdgeWrapping:T.RepeatWrapping;
    // Saturn's ring strip is non-power-of-two; keep it WebGL 1 compatible.
    if(file.endsWith('.png')){tex.generateMipmaps=false;tex.minFilter=T.LinearFilter}
    tex.anisotropy=Math.min(economy?2:4,renderer.capabilities.getMaxAnisotropy());
    const entry={texture:tex,state:'pending',callbacks:onLoad?[onLoad]:[],detail,discarded:false};
    textures.set(file,entry);
    totalMaps++;
    const finish = error => {
      if(entry.state!=='pending')return;
      entry.state=error?'error':'ready';
      if(error&&!entry.discarded)failed++;
      imagesDone++;
      if(location.protocol==='file:'&&window.LOCAL_MAPS)delete window.LOCAL_MAPS[file];
      if(!error&&!entry.discarded)entry.callbacks.forEach(cb=>cb(tex));
      entry.callbacks.length=0;
      if(fallback)return;
      if(imagesDone===totalMaps)
        report(failed?'Не все карты загружены. Показаны доступные текстуры.':'',false);
      else report('Загрузка карт  '+Math.round(100*imagesDone/totalMaps)+'%',false);
      requestDraw();
    };
    mapSource(file).then(source=>{
      if(entry.discarded){finish(false);return}
      if(!source){finish(true);return}
      new T.ImageLoader().load(source,img=>{
        if(!entry.discarded){tex.image=img;tex.needsUpdate=true}
        finish(false);
      },undefined,()=>finish(true));
    },()=>finish(true));
    return tex;
  }
  function fullMaps(index){
    if(index<0)return {};
    const item=data[index];
    return index===3
      ? {surface:item.map+'.jpg',night:'earth_nightmap.jpg',clouds:'earth_clouds.jpg'}
      : {surface:item.map+'.jpg'};
  }
  function restoreOverview(index){
    const entry=objects[index];
    if(!entry)return;
    for(const key of Object.keys(entry.base))entry.uniforms[key].value=entry.base[key];
    entry.body.geometry=sphere;
  }
  function loadDetail(index){
    const entry=objects[index];
    if(!entry)return;
    if(!detailSphere)detailSphere=new T.SphereGeometry(1,economy?64:96,economy?40:64);
    entry.body.geometry=detailSphere;
    const existing=recentDetails.indexOf(index);
    if(existing>=0)recentDetails.splice(existing,1);
    recentDetails.unshift(index);
    recentDetails.length=Math.min(2,recentDetails.length);
    // Keep at most the two most recently explored planets' high-resolution maps.
    const retain=new Set();
    recentDetails.forEach(i=>Object.values(fullMaps(i)).forEach(file=>retain.add(file)));
    for(const [file,cached] of textures){
      if(cached.detail&&!retain.has(file)){
        cached.discarded=true;
        cached.callbacks.length=0;
        cached.texture.dispose();
        textures.delete(file);
      }
    }
    for(const [key,file] of Object.entries(fullMaps(index))){
      map(file,texture=>{
        if(!fallback&&current===index){
          entry.uniforms[key].value=texture;
          requestDraw();
        }
      },true);
    }
  }
  function color(rgb){return new T.Vector3(...rgb)}
  function mesh(item,index) {
    const group=new T.Group();
    const axis=new T.Group();
    const surface=map(lite(item.map+'.jpg'));
    const base={surface};
    const lightDir=new T.Vector3();
    const opacity={value:1},time={value:0};
    const uniforms={surface:{value:surface},rim:{value:color(item.rim)},lightDir:{value:lightDir},
      opacity,time,loaded:{value:0},tint:{value:color(item.tint)}};
    if(index===3){
      uniforms.night={value:base.night=map(lite('earth_nightmap.jpg'))};
      uniforms.clouds={value:base.clouds=map(lite('earth_clouds.jpg'))};
    }
    const mat=new T.ShaderMaterial({
      vertexShader:shaderVertex,fragmentShader:shaderFragment,uniforms,
      defines:index===0?{SUN:1}:index===3?{EARTH:1}:{},
      transparent:true
    });
    const body=new T.Mesh(sphere,mat);
    body.rotation.y=index===3?-1.3:1;
    body.renderOrder=1;
    axis.add(body); group.add(axis);
    axis.rotation.z=item.tilt||0;
    const scale=index===0?3.7:1.55;
    const glow=new T.Mesh(new T.PlaneGeometry(scale*2,scale*2),new T.ShaderMaterial({
      vertexShader:shaderVertex,fragmentShader:hazeFragment,defines:index===0?{SUN:1}:{},
      uniforms:{time,opacity,scale:{value:scale},tint:{value:color(index===0?[1,.34,.055]:item.rim)}},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false
    }));
    group.add(glow);
    glow.renderOrder=0;
    let ring;
    if(index===6){
      const shape=new T.RingGeometry(1.19,2.28,economy?112:160,1);
      const position=shape.attributes.position;
      for(let j=0;j<position.count;j++){
        const d=Math.hypot(position.getX(j),position.getY(j));
        shape.attributes.uv.setXY(j,(d-1.19)/1.09,.5);
      }
      const ringMat=new T.ShaderMaterial({vertexShader:shaderVertex,fragmentShader:ringFragment,
        side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{
          rings:{value:map('saturn_ring_alpha.png')},lightDir:{value:lightDir},opacity,origin:{value:new T.Vector3()},radius:{value:1}
        }});
      ring=new T.Mesh(shape,ringMat);
      ring.rotation.x=Math.PI*.5;
      ring.renderOrder=2;
      axis.add(ring);
      axis.rotation.order='ZXY';
      axis.rotation.x=.30;
    }
    return {group,axis,body,uniforms,base,glow,ring,angle:body.rotation.y};
  }
  let moon;
  function enableFallback(){
    if(fallback)return;
    targets.style.opacity='1';
    fallback=true;
    motion=false;flight=null;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    canvas.hidden=true;still.hidden=false;
    try{if(renderer)renderer.dispose()}catch{}
    const content=data.map(item=>{
      const img=new Image();
      img.src='solar/stills/'+item.map+'.lite.png';
      img.dataset.detailSrc='solar/stills/'+item.map+'.png';
      img.decoding='async';
      img.alt='';
      return img;
    });
    still.textContent="";
    still.append(...content);
    report('Режим без WebGL',true);
    if(width)layout(true);
  }
  function init() {
    try{
      T=window.THREE;
      if(!T||(location.protocol==='file:'&&!window.LOCAL_MAPS))return enableFallback();
      renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!economy,powerPreference:economy?'low-power':'default'});
      renderer.setClearColor(0,0);
      camera=new T.PerspectiveCamera(29,1,.05,580);
      scene=new T.Scene();
      sphere=new T.SphereGeometry(1,economy?32:48,economy?20:32);
      data.forEach((item,i)=>{const entry=mesh(item,i);objects.push(entry);scene.add(entry.group)});
      moon=mesh({map:'moon',rim:[.21,.23,.26],tint:[.55,.54,.52]},9);
      scene.add(moon.group);
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();enableFallback()});
    }catch(error){console.warn('3D unavailable',error);enableFallback()}
  }
  const initialDepth=130;
  const vertical=2*Math.tan(29*Math.PI/360);
  function arrange(){
    const pos=portrait?
      [[-.057,.848,.215],[.166,.761,.026],[.28,.701,.044],[.379,.636,.055],[.475,.577,.034],[.592,.475,.103],[.701,.350,.068],[.826,.245,.046],[.915,.169,.04]]:
      [[-.038,.844,.184],[.199,.711,.015],[.279,.662,.023],[.364,.603,.0305],[.449,.527,.018],[.566,.465,.064],[.727,.339,.042],[.861,.257,.027],[.943,.194,.024]];
    return pos.map(([u,v,f],i)=>{
      const x=u*width, y=v*height;
      const r=f*Math.min(width,portrait?height*.62:height*1.72);
      const depth=initialDepth+5*(i-4);
      const px=vertical*depth/height;
      const world=[(x-width/2)*px,(height/2-y)*px,initialDepth-depth];
      return {x,y,r,world,size:r*px};
    });
  }
  function focusPoint(index, closeUp){
    if(index<0)return {cam:[0,0,initialDepth],x:0,y:0,r:0};
    const saturn=index===6;
    let x,y,r;
    if(portrait){
      const detail=document.querySelector('#detail');
      const top=document.querySelector('header').getBoundingClientRect().bottom+6;
      const bottom=detail.hidden ? height*.49:detail.getBoundingClientRect().top-10;
      y=(top+bottom)*.5;
      x=width*.493;
      r=Math.min(width*(saturn ? .19:.327),Math.max(46,(bottom-top)*.455));
    } else {
      x=width*.677;
      y=height*.451;
      r=Math.min(height*.308,width*(saturn ? .119:.222));
    }
    r*=closeUp;
    const {size,world}=coords[index];
    const px=size/r;
    const cam=[world[0]-(x-width*.5)*px,world[1]-(height*.5-y)*px,world[2]+height*px/vertical];
    return {cam,x,y,r};
  }
  function showStill(){
    if(!fallback)return;
    stars.style.transform="";
    const point=focusPoint(current,zoom);
    [...still.children].forEach((img,i)=>{
      img.hidden=current!==-1&&current!==i;
      if(current===i&&img.dataset.detailSrc){
        const full=img.dataset.detailSrc;delete img.dataset.detailSrc;
        img.onerror=()=>{img.onerror=null;img.src='solar/stills/'+data[i].map+'.lite.png'};
        img.src=full;
      }
      const {x,y,r}=current===-1?coords[i]:point;
      img.style.cssText='left:'+x+'px;top:'+y+'px;width:'+r*(i===6?4.7:2.5)+'px';
    });
    stars.style.opacity=current<0?'1':'.4';
  }
  function layout(force=false){
    const w=host.clientWidth,h=host.clientHeight,ratio=window.devicePixelRatio||1;
    if(!w||!h)return;
    if(!force&&w===width&&h===height&&ratio===deviceRatio)return;
    width=w;height=h;deviceRatio=ratio;
    portrait=window.matchMedia('(max-aspect-ratio:11/10)').matches;
    coords=arrange();
    labels.forEach((element,i)=>{
      const {x,y,r}=coords[i];
      const size=Math.max(42,r*2+10);
      element.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;height:'+size+'px;--radius:'+r+'px';
    });
    drawSky();
    if(fallback){showStill();return}
    renderer.setPixelRatio(Math.min(deviceRatio,economy?1.25:1.65,Math.sqrt((economy?1400000:2400000)/(width*height))));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    coords.forEach(({world,size},i)=>{
      const entry=objects[i];
      entry.group.position.set(...world);
      entry.group.scale.setScalar(size);
    });
    flight=null;
    camera.position.set(...focusPoint(current,zoom).cam);
   
    requestDraw();
  }
  function flyTo(index,closeUp=1){
    const from=current;
    current=index;zoom=closeUp;
    targets.hidden=index>=0;
    if(fallback){
      targets.style.opacity='1';
      showStill();
      if(index>=0&&!reduced.matches&&still.children[index]&&typeof still.children[index].animate==='function')still.children[index].animate([{opacity:0,scale:'.88'},{opacity:1,scale:'1'}],{duration:380});
      return;
    }
    if(from!==index){
      if(from>=0)restoreOverview(from);
      if(index>=0)loadDetail(index);
    }
    const to=focusPoint(index,zoom).cam;
    const changing=from!==index;
    const focus=index>=0?index:from;
    const origin=focus>=0?coords[focus].world:[0,0,0];
    const distance=point=>Math.max(.05,point[2]-origin[2]);
    const start=camera.position.toArray();
    const across=changing&&from>=0&&index>=0;
    flight={from,to,start,at:performance.now(),duration:reduced.matches?0:changing?(across?1430:1540):240,
      across,changing,origin,startZoom:distance(start),endZoom:distance(to),
      opacities:objects.map(o=>o.uniforms.opacity.value)};
   
    requestDraw();
  }
  // Zoom exponentially to keep a small rocky planet readable throughout the approach.
  function moveCamera(f){
    const {from,to,start,across,origin,startZoom,endZoom}=flight;
    const t=smooth(f);
    if(across){
      const p=clamp((t-.05)/.90);
      const lead=4*t*(1-t)*Math.min(110,40+Math.abs(from-current)*13);
      camera.position.set(mix(start[0],to[0],p),mix(start[1],to[1],p)+lead*.115,mix(start[2],to[2],t)+lead);
    }else{
      // Pan independently from the zoom, leaving room for the incoming facts.
      const distance=startZoom*Math.pow(endZoom/startZoom,t);
      const pan=from<0?smooth(clamp(f*1.52)):current<0?smooth(clamp((f-.28)/.72)):t;
      const offset=axis=>mix((start[axis]-origin[axis])/startZoom,(to[axis]-origin[axis])/endZoom,pan);
      camera.position.set(origin[0]+offset(0)*distance,origin[1]+offset(1)*distance,origin[2]+distance);
    }
  }
  function render(now){
    raf=0;
    if(fallback||document.hidden)return;
    // Avoid full-speed 120/144 Hz work on the overview or constrained GPUs.
    const interval=1000/(flight||current>=0?(economy?40:60):30);
    if((motion||flight)&&lastDraw&&now-lastDraw<interval-3){requestDraw();return}
    lastDraw=now;
    const dt=Math.min(.09,(now-previous)/1000);
    previous=now;
    if(motion)elapsed+=dt;
    const progress=flight&&flight.duration?clamp((now-flight.at)/flight.duration):1;
    if(flight)moveCamera(progress);
    const arriving=current>=0;
    const mixFocus=flight&&flight.changing?(flight.across?1:arriving?smooth(progress):1-smooth(progress)):arriving?1:0;
    // Subtle background parallax guides the eye along the flight path.
    const u=clamp(camera.position.x/(vertical*initialDepth*width/height),-.55,.55);
    const v=clamp(camera.position.y/(vertical*initialDepth),-.55,.55);
    const excursion=flight&&flight.changing?Math.sin(progress*Math.PI):0;
    stars.style.transform='translate3d('+(-u*12*mixFocus)+'%,'+(v*12*mixFocus)+'%,0) scale('+(1+.21*mixFocus+excursion*.12)+')';
    stars.style.opacity=String(1-.65*mixFocus+excursion*.095);
    // Fade distant bodies before the camera passes their orbital plane.
    objects.forEach((entry,i)=>{
      const active=i===current;
      const {group,body,uniforms,glow,ring}=entry;
      const end=active||current<0?1:0;
      let opacity=end;
      if(flight){
        const prev=flight.opacities[i];
        const weight=!end?clamp(progress/(flight.across ? .49:.34)):active?clamp(progress*3):clamp((progress-.64)/.36);
        opacity=mix(prev,end,smooth(weight));
      }
      uniforms.opacity.value=opacity;
      group.visible=opacity>.001&&camera.position.z>group.position.z;
      if(!group.visible)return;
      const pulse=active?mixFocus:0;
      uniforms.time.value=elapsed;
      uniforms.loaded.value=uniforms.surface.value.image?1:0;
      const light=uniforms.lightDir.value;
      light.set(-.84,mix(-.29,.43,pulse),mix(.34,.58,pulse)).normalize();
      if(motion)entry.angle+=dt*(data[i].speed||.052);
      body.rotation.y=entry.angle;
      glow.quaternion.copy(camera.quaternion);
      if(ring){
        const pos=ring.material.uniforms.origin.value;
        // Shadow coordinates are in planet radii, independent of camera zoom.
        pos.copy(group.position).sub(camera.position);
        ring.material.uniforms.radius.value=group.scale.x;
      }
    });
    const earth=objects[3];
    const moonProgress=flight?.changing?progress:1;
    moon.group.visible=current===3&&moonProgress>.5;
    if(moon.group.visible){
      const a=elapsed*.10+.62;
      const s=earth.group.scale.x;
      moon.group.position.copy(earth.group.position).add(new T.Vector3(1.27*Math.cos(a),.73*Math.cos(a)+.19*Math.sin(a),.95*Math.sin(a)).multiplyScalar(s));
      moon.group.scale.setScalar(s*.177);
      moon.body.rotation.y=-a;
      moon.uniforms.opacity.value=smooth((moonProgress-.5)*2);
      moon.uniforms.loaded.value=moon.uniforms.surface.value.image?1:0;
      moon.uniforms.lightDir.value.copy(earth.uniforms.lightDir.value);
    }
    try{renderer.render(scene,camera)}catch(error){console.warn("3D render unavailable",error);enableFallback();return}
    if(!arriving)targets.style.opacity=String(smooth(clamp((progress-.8)*5)));
    if(progress>=1)flight=null;
    if(motion||flight)requestDraw();
  }
  function requestDraw(){
    if(!raf&&!fallback&&!document.hidden)raf=requestAnimationFrame(render);
  }
  function rotate(dx,dy){
    if(fallback||current<0)return;
    const entry=objects[current];
    entry.angle+=dx*.009;
    entry.axis.rotation.x=clamp(entry.axis.rotation.x+dy*.007,-1.34,1.34);
    requestDraw();
  }
  init();
  layout();
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>layout()).observe(host);
  else window.addEventListener('resize',()=>layout());
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>layout(true));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}
    else{previous=performance.now();lastDraw=0;requestDraw()}
  });
  return {flyTo, rotate, layout, setPlaying(play){motion=play&&!fallback;requestDraw()},
    get fallback(){return fallback}};
}
