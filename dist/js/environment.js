// One environment instance belongs to the mounted game.
export function createEnvironment({ GAME, game, viewport, logicalRect, lastAtOrBelow }) {
const journeyStops=[{min:0},{min:30},{min:60},{min:100},{min:150}];
const journeyColors=[
 ['#dbe1ff','#242f8c35','#24307955','#f2edff','#41368b','#b5a4ed','#33238f35'],
 ['#d0f7e9','#153e4335','#153e4355','#d0f7e9','#205b60','#a8e2cf','#153e4335'],
 ['#ffe9d6','#50213b35','#50213b55','#ffe9d6','#80394e','#ebac8f','#50213b35'],
 ['#e0f6ff','#182e4a35','#182e4a55','#e0f6ff','#285478','#9bcde6','#182e4a35'],
 ['#e9e3ff','#18142d35','#18142d55','#e9e3ff','#443764','#998abd','#18142d35']
];
const journeyProps=['operator','equation','shadow','tile','ink','edge','tile-shadow'];
const journeyLayers=[...document.querySelectorAll('.world-layer,.viewport-world')];
// Shared shape geometry interpolates with the existing color journey.
const shapeStops=[
 {a:[64,83,24,50,0],b:[96,12,78,50,0],fills:['#a9cbff20','#8dbaff1b'],outline:'#d5c4ff00',glow:'#9879e500'},
 {a:[105,94,25,50,0],b:[145,4,78,50,0],fills:['#86d8b238','#86d8b226'],outline:'#d5c4ff00',glow:'#9879e500'},
 {a:[105,94,25,27,35],b:[145,4,78,26,-35],fills:['#ffbd7e38','#ffbd7e26'],outline:'#d5c4ff00',glow:'#9879e500'},
 {a:[105,94,25,17,45],b:[145,4,78,12,45],fills:['#b2edff38','#b2edff26'],outline:'#d5c4ff00',glow:'#9879e500'},
 {a:[105,94,25,0,0],b:[145,4,78,0,0],fills:['#c3a7ff00','#c3a7ff00'],outline:'#d5c4ff38',glow:'#9879e516'}
];
function setJourneyShapes(i,j,t,target=game){
 const from=shapeStops[i],to=shapeStops[j];
 const mix=(a,b)=>t===0?a:`color-mix(in oklab, ${a} ${(1-t)*100}%, ${b} ${t*100}%)`;
 const keys=['size','x','y','radius','angle'],units=['px','%','%','%','deg'];
 for(const [index,side] of ['a','b'].entries()){
  keys.forEach((key,k)=>target.style.setProperty(`--journey-${key}-${side}`,`${from[side][k]+(to[side][k]-from[side][k])*t}${units[k]}`));
  target.style.setProperty(`--journey-fill-${side}`,mix(from.fills[index],to.fills[index]));
 }
 for(const key of ['outline','glow'])target.style.setProperty(`--journey-${key}`,mix(from[key],to[key]));
}

function applyJourneyWorld(s,target,layers){
 s=Math.min(s,journeyStops[journeyStops.length-1].min);
 const i=lastAtOrBelow(journeyStops,s);
 const j=Math.min(i+1,journeyStops.length-1);
 const t=i===j?0:(s-journeyStops[i].min)/(journeyStops[j].min-journeyStops[i].min);
 setJourneyShapes(i,j,t,target);
 // All earlier layers are opaque; only the next layer blends in. No background leaks through.
 for(const layer of layers){const k=Number(layer.dataset.world)-1;layer.style.setProperty('--journey-opacity',k<=i?1:k===j?t:0);}
 for(let k=0;k<journeyProps.length;k++){const a=journeyColors[i][k],b=journeyColors[j][k];target.style.setProperty('--journey-'+journeyProps[k],t===0?a:`color-mix(in oklab, ${a} ${(1-t)*100}%, ${b} ${t*100}%)`);}
}


const mix=(a,b,t)=>t===0?a:`color-mix(in oklab, ${a} ${(1-t)*100}%, ${b} ${t*100}%)`;
let visualStyle=null,lobbyDecor=null;
function prepare(type){
 visualStyle?.remove();visualStyle=null;lobbyDecor?.remove();lobbyDecor=null;
 if(type==='addition')return;
 const p=GAME.visual;game.setAttribute('aria-label',p.name+' game');game.querySelector('.home-screen .arcade-title').firstChild.textContent=p.name;
 let css=`.play-scene,.viewport.full::after{background:${gradient(p.colors[0])}}`;
 p.colors.slice(1).forEach((c,i)=>{css+=`.world-layer[data-world="${i+2}"],.viewport-world[data-world="${i+2}"]{background:${gradient(c)}}`});
 css+=`.journey-shape.a{aspect-ratio:var(--lab-aspect-a,1);border-width:var(--lab-border-a,2px);transition:background-color .65s ease,border-color .65s ease,border-radius .65s ease,width .65s ease,left .65s ease,top .65s ease,transform .65s ease,aspect-ratio .65s ease}.journey-shape.b{aspect-ratio:var(--lab-aspect-b,1);border-width:var(--lab-border-b,2px);transition:background-color .65s ease,border-color .65s ease,border-radius .65s ease,width .65s ease,left .65s ease,top .65s ease,transform .65s ease,aspect-ratio .65s ease}`;
 // Title stays in the starting world, independent of the lab's preview streak.
 const [dark,mid,light]=p.colors[0];
 game.dataset.identity=type;viewport.dataset.identity=type;
 css+=`.game[data-screen=home]{background:linear-gradient(165deg,${dark},${mid} 47%,${light})}.game[data-screen=home]::before{background:none}.viewport[data-screen=home]:not(.full){background:radial-gradient(ellipse 480px 430px at 50% 43%,${dark}75,transparent 100%),linear-gradient(180deg,#242338,#131320)}.viewport.full[data-screen=home]{background:linear-gradient(165deg,${dark},${light})}.home-ambient{background:radial-gradient(circle at 30% 10%,${light}50,transparent 38%)}.home-screen .arcade-title{text-shadow:0 5px 0 ${dark},0 8px 18px ${dark}60;white-space:nowrap;font-size:min(76px,${type==='multiplication'?9.5:type==='subtraction'?11:15}cqw)}.game.landscape .home-screen .arcade-title{font-size:min(56px,${type==='multiplication'?9.5:type==='subtraction'?11:15}cqw)}.home-screen .primary{color:${dark};box-shadow:0 5px 0 #d6a447,0 8px 16px ${dark}55}.home-screen .primary:active{box-shadow:0 1px 0 #d6a447}.lobby-decor{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;display:none}.game[data-screen=home] .lobby-decor{display:block}.lobby-decor svg{position:absolute;aspect-ratio:1;transform:translate(-50%,-50%);width:min(100px,22%);left:85%;top:17%;animation:journey-drift-a 17s ease-in-out infinite;animation-delay:-4s}.lobby-decor svg+svg{width:min(140px,29%);left:13%;top:76%;animation:journey-drift-b 23s ease-in-out infinite;animation-delay:-9s}.lobby-decor path{fill:${light}32;stroke:${type==='division'?light+'60':'none'};stroke-width:2;stroke-linejoin:round}`;
 const st=document.createElement('style');st.textContent=css;document.head.append(st);visualStyle=st;
 theme(type,0);morphShapes(type,0);
 const lobby=document.createElement('div');lobbyDecor=lobby;lobby.className='lobby-decor';lobby.setAttribute('aria-hidden','true');
 for(const side of ['a','b']){const svg=document.querySelector('.journey-shape.'+side+' svg').cloneNode(true);if(type==='multiplication'){svg.setAttribute('overflow','visible');svg.querySelector('path').setAttribute('transform','rotate(45 50 50)');}lobby.append(svg);}
 game.insertBefore(lobby,game.firstChild);
}
function gradient(c){return `radial-gradient(ellipse at 75% 14%,${c[2]}33,transparent 45%),linear-gradient(155deg,${c[0]},${c[1]} 49%,${c[2]})`}
function theme(type,s){
 applyJourneyWorld(s,game,journeyLayers);
 if(type==='addition')return;
 const p=GAME.visual,n=Math.min(s,150),i=lastAtOrBelow(journeyStops,n),j=Math.min(i+1,4),t=i===j?0:(n-journeyStops[i].min)/(journeyStops[j].min-journeyStops[i].min);
 const a=p.geometry[i],b=p.geometry[j],lerp=k=>a[k]+(b[k]-a[k])*t;
 for(const [idx,side] of ['a','b'].entries()){
  const v=(k,u)=>game.style.setProperty(`--journey-${k}-${side}`,u);
  v('size',lerp(idx)+'px');v('radius',lerp(idx+2)+'%');v('angle',(idx?-1:1)*lerp(4)+'deg');
  game.style.setProperty('--lab-aspect-'+side,lerp(5));
  game.style.setProperty('--lab-border-'+side,type==='division'?((i===4?3:6)+(j===4?3-(i===4?3:6):0)*t)+'px':'2px');
  v('fill',mix(p.colors[i][2]+(type==='division'?'09':i===4?'00':'36'),p.colors[j][2]+(type==='division'?'09':j===4?'00':'36'),t));
 }
 game.style.setProperty('--journey-outline',mix(p.colors[i][2]+(type==='division'||i===4?'68':'00'),p.colors[j][2]+(type==='division'||j===4?'68':'00'),t));
 game.style.setProperty('--journey-glow',mix(p.colors[i][2]+(i===4?'20':'00'),p.colors[j][2]+(j===4?'20':'00'),t));
 const light=c=>`color-mix(in srgb, white 86%, ${c} 14%)`;
 const tint=mix(p.colors[i][2],p.colors[j][2],t),dark=mix(p.colors[i][0],p.colors[j][0],t);
 const vars={operator:light(tint),equation:`color-mix(in srgb, ${dark} 22%, transparent)`,shadow:`color-mix(in srgb, ${dark} 34%, transparent)`,tile:light(tint),ink:dark,edge:`color-mix(in srgb, ${tint} 63%, white)`, 'tile-shadow':`color-mix(in srgb, ${dark} 25%, transparent)`};
 for(const [k,v] of Object.entries(vars))game.style.setProperty('--journey-'+k,v);
}

const shapeFamilies={addition:{tips:4,inner:.58,phase:0},subtraction:{tips:3,inner:.48,phase:-Math.PI/2},multiplication:{tips:4,inner:.38,phase:Math.PI/4},division:{tips:6,inner:.69,phase:0}};
function roundedBoundary(dx,dy,r){
 const c=50-r;let lo=0,hi=71;
 for(let k=0;k<15;k++){const d=(lo+hi)/2,x=Math.max(Math.abs(dx*d)-c,0),y=Math.max(Math.abs(dy*d)-c,0);if(x*x+y*y<=r*r)lo=d;else hi=d;}
 return lo;
}
function pointedBoundary(angle,f,side){
 const step=Math.PI/f.tips,phase=f.phase+(side==='b'?step/2:0),u=((angle-phase)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),k=Math.floor(u/step),local=u-k*step;
 const a=k%2?48*f.inner:48,b=k%2?48:48*f.inner;
 return a*b*Math.sin(step)/(b*Math.sin(step-local)+a*Math.sin(local));
}
function roundedPolygon(n,phase,cut){
 const vertices=Array.from({length:n},(_,k)=>[48*Math.cos(phase+k*2*Math.PI/n),48*Math.sin(phase+k*2*Math.PI/n)]);
 const towards=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
 const outline=[];
 for(let k=0;k<n;k++){
  const v=vertices[k],a=towards(v,vertices[(k+n-1)%n],cut),b=towards(v,vertices[(k+1)%n],cut);
  for(let q=0;q<=12;q++){const u=q/12,z=1-u;outline.push([z*z*a[0]+2*z*u*v[0]+u*u*b[0],z*z*a[1]+2*z*u*v[1]+u*u*b[1]]);}
 }
 return outline;
}
function polygonBoundary(dx,dy,outline){
 const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
 let best=Infinity;
 for(let k=0;k<outline.length;k++){
  const [x,y]=outline[k],next=outline[(k+1)%outline.length],ex=next[0]-x,ey=next[1]-y,den=cross(dx,dy,ex,ey);
  if(Math.abs(den)<1e-8)continue;
  const d=cross(x,y,ex,ey)/den,u=cross(x,y,dx,dy)/den;
  if(d>=0&&u>=-1e-7&&u<=1+1e-7)best=Math.min(best,d);
 }
 return Number.isFinite(best)?best:48;
}
function morphShapes(type,s){
 const n=Math.min(150,s),i=lastAtOrBelow(journeyStops,n),j=Math.min(i+1,4),t=i===j?0:(n-journeyStops[i].min)/(journeyStops[j].min-journeyStops[i].min);
 const weights=[0,0,.06,.36,1],w=weights[i]+(weights[j]-weights[i])*t,f=shapeFamilies[type];
 for(const side of ['a','b']){
  const r=Math.max(0,Math.min(50,parseFloat(game.style.getPropertyValue('--journey-radius-'+side))||0));
  const points=[];
  const cut=.24*(1-n/150)+.025*(n/150);
  const outline=type==='subtraction'?roundedPolygon(3,-Math.PI/2+(side==='b'?Math.PI:0),cut):type==='division'?roundedPolygon(6,0,cut):null;
  for(let k=0;k<120;k++){
   const angle=k*2*Math.PI/120,dx=Math.cos(angle),dy=Math.sin(angle),a=outline?polygonBoundary(dx,dy,outline):roundedBoundary(dx,dy,r),b=pointedBoundary(angle,f,side),d=a+(b-a)*w;
   points.push(`${(50+dx*d).toFixed(2)} ${(50+dy*d).toFixed(2)}`);
  }
  document.querySelector('.journey-shape.'+side+' path').setAttribute('d','M'+points.join(' L')+' Z');
 }
}

const worldMilestones=[150,300,600,900,1200,1800,2400,3600,4800];
function worldStart(k){return k<worldMilestones.length?worldMilestones[Math.max(0,k)]:4800+(k-8)*1200;}
function worldIndex(s){if(s>=4800)return 8+Math.floor((s-4800)/1200);return Math.max(0,worldMilestones.findLastIndex(n=>s>=n));}
// Versioned deterministic world recipes. No growing cache or per-world DOM.
const worldVersion=1;
const worldTypes=['addition','subtraction','multiplication','division'];
function worldRandom(type,k){let x=(Math.imul(k+1,0x9e3779b1)^Math.imul(worldTypes.indexOf(type)+1,0x85ebca6b)^worldVersion)>>>0;return ()=>{x=(x+0x6d2b79f5)>>>0;let z=x;z=Math.imul(z^(z>>>15),z|1);z^=z+Math.imul(z^(z>>>7),z|61);return ((z^(z>>>14))>>>0)/4294967296;};}
const lerp=(a,b,t)=>a+(b-a)*t;
const hue=(h,s,l)=>`hsl(${((h%360)+360)%360} ${s}% ${l}%)`;
const playScene=document.querySelector('.play-scene');
const cleanSilhouettes={
 addition:'M50 5 L64 36 L95 50 L64 64 L50 95 L36 64 L5 50 L36 36 Z',
 subtraction:'M50 6 L94 82 L6 82 Z',
 multiplication:'M50 5 L95 50 L50 95 L5 50 Z',
 division:'M50 5 L89 27.5 L89 72.5 L50 95 L11 72.5 L11 27.5 Z'
};
const extraShapes=Array.from({length:14},(_,i)=>{
 const ns='http://www.w3.org/2000/svg',el=document.createElementNS(ns,'svg'),group=document.createElementNS(ns,'g'),path=document.createElementNS(ns,'path');
 el.setAttribute('viewBox','0 0 100 100');el.setAttribute('aria-hidden','true');el.classList.add('journey-extra');group.append(path);el.append(group);playScene.append(el);
 el.style.setProperty('--extra-duration',(19+i*2)+'s');el.style.setProperty('--extra-delay',(-i*3)+'s');return el;
});
const clamp01=v=>Math.max(0,Math.min(1,v));
let lateScene=null,slotCache=null;
const compositionMode='hybrid';
const styleNames=['Sparse','Balanced','Clustered','Focal','Scattered','Orbital'];
function composition(type,k,slots,mode){
 const rng=worldRandom(type,3000000+k*3+['organic','composed','hybrid'].indexOf(mode));
 const style=mode==='organic'?4:Math.floor(rng()*styleNames.length);
 const max=Math.min(7,slots.length,3+Math.floor(Math.log2(Math.max(1,k+1))));
 const wanted=k===0?2:Math.min(max,[2,4,5,3,7,6][style]);
 const fx=rng(),fy=rng();
 const order=slots.map((p,i)=>{let x=p.x/p.w,y=p.y/p.h,score=rng();
 if(style===2)score+=1.4*(1-Math.abs(x-fx)-Math.abs(y-fy));if(style===3)score+=p.radius/35;if(style===5)score+=.8*Math.hypot(x-.5,y-.5);return {i,score};}).sort((a,b)=>b.score-a.score);
 const chosen=new Map(order.slice(0,wanted).map((v,i)=>[v.i,i]));
 return slots.map((p,i)=>{
  const rank=chosen.get(i),drift=mode==='composed'?4:Math.min(11,p.radius*.31),offset=Math.min(7,p.radius*.20),room=Math.max(6,p.radius-drift-offset-3),maxSize=Math.min(p.cap,room*2);
  const size=Math.min(maxSize,Math.max(12,maxSize*(style===3&&rank===0?1:.60+rng()*.4))),angle=(rng()-.5)*80,direction=rng()*Math.PI*2,shift=offset*rng();
  return {active:rank!==undefined?1:0,size,angle,x:p.x+Math.cos(direction)*shift,y:p.y+Math.sin(direction)*shift,drift,outline:type==='division'||rng()<.45,paint:16+rng()*14};
 });
}
function layoutLateShapes(){
 const hide=el=>{el.style.setProperty('--extra-opacity',0);el.dataset.active='false';};
 if(!lateScene||!['play','over'].includes(game.dataset.screen)){extraShapes.forEach(hide);return;}
 const {type,s,a,b,t,k}=lateScene,box=logicalRect(game),w=game.offsetWidth,h=game.offsetHeight,scale=box.width/w;
 if(!scale||!h)return;
 const selectors=game.dataset.screen==='play'?['.game-top','#equation','.answers','#directAnswer','#pauseRun']:['.over-title','.result-line','.initial-field','#confirmInitials','#shareButton','#skipScore'];
 const obstacles=selectors.flatMap(sel=>{const el=game.querySelector(sel);if(!el||el.hidden||!el.getClientRects().length)return [];const r=logicalRect(el);return [{l:(r.left-box.left)/scale-9,r:(r.right-box.left)/scale+9,t:(r.top-box.top)/scale-9,b:(r.bottom-box.top)/scale+12}];});
 const key=[type,w,h,game.dataset.screen,JSON.stringify(obstacles.map(o=>Object.values(o).map(v=>Math.round(v))))].join(':');
 let slots;
 if(slotCache?.key===key)slots=slotCache.slots;
 else{
  slots=[];const candidates=[],rng=worldRandom(type,72181),cap=Math.min(64,w*.18,h*.15);
  for(let i=0;i<320;i++)candidates.push({x:w*(.05+.90*rng()),y:h*(.05+.90*rng())});
  function clearance(p){let r=Math.min(p.x-8,w-p.x-8,p.y-8,h-p.y-8);for(const o of obstacles){const dx=Math.max(o.l-p.x,0,p.x-o.r),dy=Math.max(o.t-p.y,0,p.y-o.b);r=Math.min(r,Math.hypot(dx,dy));}for(const q of slots)r=Math.min(r,Math.hypot(p.x-q.x,p.y-q.y)-q.radius-7);return r;}
  for(let i=0;i<extraShapes.length;i++){
   let best=null;const target=Math.min(cap/2+16,i<3?43:34);
   for(const p of candidates){const r=Math.min(target,clearance(p));if(r<22)continue;const score=r+rng()*4;if(!best||score>best.score)best={...p,radius:r,score,w,h,cap};}
   if(!best)break;slots.push(best);
  }
  slotCache={key,slots};
 }
 const from=composition(type,k,slots,compositionMode),to=composition(type,k+1,slots,compositionMode);
 const initial=clamp01((s-190)/110),u=t*t*(3-2*t),out=clamp01(1-u*2),incoming=clamp01(u*2-1);
 const tint=(recipe,amount)=>`color-mix(in srgb, ${recipe.accent} ${amount}%, transparent)`;
 extraShapes.forEach((el,i)=>{
  if(i>=slots.length){hide(el);return;}
  const p=slots[i],x=from[i],y=to[i],opacity=initial*(x.active&&y.active?1:x.active?out:y.active?incoming:0),v=key=>lerp(x[key],y[key],u),size=v('size'),drift=v('drift');
  const fill=(r,z)=>tint(r,z.outline?0:z.paint),stroke=(r,z)=>tint(r,z.outline?42:12);
  el.style.setProperty('--extra-x',v('x')+'px');el.style.setProperty('--extra-y',v('y')+'px');el.style.setProperty('--extra-size',size+'px');el.style.setProperty('--extra-angle',v('angle')+'deg');
  el.style.setProperty('--extra-dx',drift+'px');el.style.setProperty('--extra-dy',(drift*.8)+'px');
  el.style.setProperty('--extra-fill',mix(fill(a,x),fill(b,y),u));el.style.setProperty('--extra-outline',mix(stroke(a,x),stroke(b,y),u));
  el.style.setProperty('--extra-opacity',opacity);el.dataset.active=String(opacity>0);el.dataset.radius=String(p.radius);el.dataset.slotX=String(p.x);el.dataset.slotY=String(p.y);
  el.querySelector('path').setAttribute('d',cleanSilhouettes[type]);
 });
}

function recipe(type,k){
 const rng=worldRandom(type,k),h=(k*137.507764+worldTypes.indexOf(type)*83+20*rng())%360;
 const shift=(rng()>.5?1:-1)*(18+42*rng()),sat=43+22*rng(),l=17+10*rng();
 const dark=hue(h,sat,l),mid=hue(h+shift*.55,sat+5,l+13),light=hue(h+shift,sat+8,l+29),accent=hue(h+shift+24,68,76);
 const color=(c,a)=>`color-mix(in srgb, ${c} ${a}%, transparent)`;
 const ui={operator:`color-mix(in srgb, white 86%, ${light} 14%)`,equation:color(dark,24),shadow:color(dark,36),tile:`color-mix(in srgb, white 85%, ${light} 15%)`,ink:dark,edge:`color-mix(in srgb, ${light} 62%, white)`, 'tile-shadow':color(dark,27)};
 const particles=Array.from({length:2+Math.min(4,Math.floor(k/2))},()=>`radial-gradient(circle at ${Math.floor(rng()*100)}% ${Math.floor(rng()*100)}%,${color(accent,46)} 0 1px,transparent 2px)`);
 const bg=`${particles.join(',')},radial-gradient(ellipse at 75% 14%,${color(accent,14)},transparent 45%),linear-gradient(155deg,${dark},${mid} 49%,${light})`;
 return {ui,accent,bg};
}
// Capture the exact approved end of the handcrafted journey as the first anchor.
let baseline;
function captureBaseline(){
 const prop=k=>game.style.getPropertyValue('--journey-'+k);
 return {ui:Object.fromEntries(journeyProps.map(k=>[k,prop(k)])),accent:({addition:'#d5c4ff',subtraction:'#71415a',multiplication:'#435b91',division:'#697989'})[GAME.id],bg:getComputedStyle(document.querySelector('.world-layer[data-world="5"]')).backgroundImage,outerBg:getComputedStyle(document.querySelector('.viewport-world[data-world="5"]')).backgroundImage};
}
const proceduralLayers=['.play-scene','#viewport'].map((sel,i)=>{const parent=document.querySelector(sel),base=parent.querySelector('[data-world="5"]'),top=document.createElement('div');top.className=i?'viewport-world':'world-layer';top.dataset.procedural='true';top.setAttribute('aria-hidden','true');parent.insertBefore(top,base.nextSibling);return {base,top};});
function procedural(type,s){
 const originalShapes=document.querySelectorAll('.journey-shape');
 if(s<=150){
  for(const {base,top} of proceduralLayers){base.style.removeProperty('background');top.style.setProperty('--journey-opacity',0);top.style.removeProperty('background');}
  originalShapes.forEach(el=>el.style.removeProperty('opacity'));lateScene=null;
  return;
 }
 if(!baseline)baseline=captureBaseline();
 const k=worldIndex(s),t=(s-worldStart(k))/(worldStart(k+1)-worldStart(k)),a=k===0?baseline:recipe(type,k),b=recipe(type,k+1);
 for(const [i,{base,top}] of proceduralLayers.entries()){base.style.background=i&&k===0?a.outerBg:a.bg;top.style.background=b.bg;top.style.setProperty('--journey-opacity',t);}
 for(const key of journeyProps)game.style.setProperty('--journey-'+key,mix(a.ui[key],b.ui[key],t));
 // Handcrafted geometry ends before the reserved-slot artwork appears; never crossfade overlapping silhouettes.
 originalShapes.forEach(el=>el.style.opacity=String(1-clamp01((s-150)/40)));
 lateScene={type,s,a,b,t,k};
}


let environmentScore=-1;
function setJourneyWorld(s){if(s===environmentScore)return;environmentScore=s;theme(GAME.id,s);morphShapes(GAME.id,s);procedural(GAME.id,s);}


function selectEnvironment(next){
 GAME=next;baseline=null;slotCache=null;lateScene=null;environmentScore=-1;
 for(const key of [...game.style])if(key.startsWith('--journey-')||key.startsWith('--lab-'))game.style.removeProperty(key);
 for(const {base,top} of proceduralLayers){base.style.removeProperty('background');top.style.removeProperty('background');top.style.setProperty('--journey-opacity',0);}
 document.querySelectorAll('.journey-shape').forEach(el=>el.style.removeProperty('opacity'));
 game.setAttribute('aria-label',GAME.name+' game');document.querySelector('.home-screen .arcade-title').firstChild.textContent=GAME.name;
 if(GAME.id==='addition'){delete game.dataset.identity;delete viewport.dataset.identity;}
 prepare(GAME.id);setJourneyWorld(0);layoutLateShapes();
}
return { prepare, selectEnvironment, setJourneyWorld, layoutLateShapes, roundedPolygon, roundedBoundary };
}
