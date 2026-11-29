import { GAME_CATALOG, GAMES, GAME, selectGame } from './config.js?v=p425';
import { questionFormat, subtractionNegativeRate, subtractionNegativeRange, lastAtOrBelow, difficultyFor, validPair, choosePair, additionChoices, answerChoices, exactRange, exactChoices, sample, resultFor, toQuestion, serializeQuestion, parseQuestion } from './math.js?v=p425';
import { createEnvironment } from './environment.js?v=p443';

// The DOM is static; all IDs exist before this script runs.
const elements=new Map([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const $=id=>elements.get(id);

const buttons=[...document.querySelectorAll('.answer')];
const keys=[...document.querySelectorAll('.keypad-key')];
const viewport=$('viewport'),fitArea=$('fitArea'),game=$('game');
const shortLandscape=matchMedia('(orientation: landscape) and (max-height: 539px)');
// Geometry calculations use logical portrait axes even when the root is rotated.
function logicalRect(target){
 const r=target.getBoundingClientRect();
 return shortLandscape.matches?{left:r.top,right:r.bottom,top:-r.right,bottom:-r.left,width:r.height,height:r.width}:r;
}
let afterFit=()=>{};
let fitFrame=0;
let lastFitSignature='';
function scheduleFit(){
  if(!fitFrame)fitFrame=requestAnimationFrame(()=>{fitFrame=0;fitGame();afterFit()});
}
function fitGame(){
  const vv=window.visualViewport;
  viewport.style.height=shortLandscape.matches?document.body.clientHeight+'px':vv?vv.height+'px':'';
  viewport.style.top=shortLandscape.matches?'0px':vv?vv.offsetTop+'px':'';
  const w=viewport.clientWidth,h=viewport.clientHeight;
  const signature=[w,h,game.dataset.screen,$('overScreen').classList.contains('qualifying'),$('restartRun').hidden].join(':');
  if(signature===lastFitSignature)return;
  // All playable layouts use the established portrait-style single column.
  const wide=w>h&&h>=540;
  const full=w<=600||(wide&&(w<=1200||matchMedia("(pointer:coarse)").matches));
  viewport.classList.toggle('full',full);
  const aw=fitArea.clientWidth,ah=fitArea.clientHeight;
  if(!aw||!ah)return;
  lastFitSignature=signature;
  const minW=320,minH=game.dataset.screen==='play'?520:580;
  // Full-bleed stages must fill both axes even when minimum content height
  // requires downscaling. Expand the logical stage before applying the scale.
  const fullScale=Math.min(1,aw/minW,ah/minH);
  const width=full?aw/fullScale:Math.max(minW,Math.min(aw,480));
  const widthScale=Math.min(1,aw/width);
  const height=full?ah/fullScale:Math.max(minH,Math.min(ah,680));
  const scale=full?fullScale:Math.min(widthScale,ah/height,1);
  game.style.width=width+'px';game.style.height=height+'px';game.style.setProperty('--scale',scale);
  game.classList.toggle('full',full);game.classList.remove('landscape');game.classList.toggle('wide-screen',full&&wide);
  game.classList.toggle('narrow',width<=360);game.classList.toggle('compact',height<=580);
}
// Safe-area padding stays inside the game, including when the stage is scaled.
for(const edge of ['top','right','bottom','left'])game.style.setProperty('--safe-'+edge,'env(safe-area-inset-'+edge+', 0px)');
if('ResizeObserver' in window)new ResizeObserver(scheduleFit).observe(viewport);
window.addEventListener('resize',scheduleFit);
window.visualViewport?.addEventListener('resize',scheduleFit);
window.visualViewport?.addEventListener('scroll',scheduleFit);
fitGame();

// Original, synthesized arcade cues. No files, network requests, or looping music.
const SOUND_KEY='addition.arcade.sound.v1';
const AudioEngine=window.AudioContext||window.webkitAudioContext;
const soundToggle=$('soundToggle');
let soundEnabled=true,audioCtx=null,master=null,audioVersion=0;
const MASTER_LEVEL=.36,activeNotes=new Map();
try{soundEnabled=localStorage.getItem(SOUND_KEY)!=='off'}catch{}
function syncSound(){soundToggle.hidden=!AudioEngine;soundToggle.setAttribute('aria-pressed',String(soundEnabled));soundToggle.title=soundEnabled?'Mute sound':'Unmute sound'}
function audioReady(){
  if(!soundEnabled||!AudioEngine)return false;
  try{
    if(!audioCtx||audioCtx.state==='closed'){
      audioCtx=new AudioEngine();master=audioCtx.createGain();master.gain.value=MASTER_LEVEL;master.connect(audioCtx.destination);
    }
    if(audioCtx.state!=='running')return audioCtx.resume().then(()=>audioCtx.state==='running').catch(()=>false);
    return true;
  }catch{return false}
}
// One shared voice palette. A short release prevents audible cue overlap.
function stopAudio(){
  audioVersion++;
  if(!audioCtx)return;
  const now=audioCtx.currentTime;
  for(const [o,{gain,start,end}] of activeNotes){
    try{
      if(now<start||now>=end){o.stop(now);continue;}
      if(typeof gain.cancelAndHoldAtTime==='function')gain.cancelAndHoldAtTime(now);
      else{const level=Math.max(.0001,gain.value);gain.cancelScheduledValues(now);gain.setValueAtTime(level,now);}
      gain.setTargetAtTime(.0001,now,.0025);o.stop(Math.min(end,now+.012));
    }catch{}
  }
}
function note(t,f,d,level,finish=f,type='triangle'){
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(finish!==f)o.frequency.exponentialRampToValueAtTime(finish,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(master);activeNotes.set(o,{gain:g.gain,start:t,end:t+d+.006});
  o.onended=()=>{activeNotes.delete(o);o.disconnect();g.disconnect()};o.start(t);o.stop(t+d+.006);
}
// All cues synthesized locally. Correct feedback fits inside the 160ms answer cadence.
const cues={
  start:[[0,523.25,.075,.12],[.058,783.99,.105,.10]],
  correct:[[0,659.25,.052,.13],[.045,880,.072,.105]],
  wrong:[[0,392,.145,.115,293.66,'sine']],
  high:[[0,523.25,.085,.12],[.075,659.25,.09,.12],[.15,783.99,.10,.12],[.235,1046.50,.145,.105,1046.50,'sine']],
  save:[[0,659.25,.065,.10],[.05,783.99,.09,.09]],
  on:[[0,659.25,.075,.10]],
};
function playCue(name){
  if(!soundEnabled||!AudioEngine||document.hidden||!cues[name])return;
  stopAudio();
  const version=audioVersion,requested=performance.now(),ready=audioReady();
  const fire=ok=>{if(!ok||!soundEnabled||version!==audioVersion||document.hidden||performance.now()-requested>180)return;
    try{const t=audioCtx.currentTime+.004;for(const [delay,f,d,level,finish,type] of cues[name])note(t+delay,f,d,level,finish??f,type||'triangle')}catch{}
  };
  if(ready===true)fire(true);else if(ready)ready.then(fire);
}
soundToggle.addEventListener('click',()=>{
  soundEnabled=!soundEnabled;stopAudio();
  try{localStorage.setItem(SOUND_KEY,soundEnabled?'on':'off')}catch{}
  if(master&&audioCtx){master.gain.cancelScheduledValues(audioCtx.currentTime);master.gain.setTargetAtTime(soundEnabled ? MASTER_LEVEL : 0,audioCtx.currentTime,.008)}
  syncSound();if(soundEnabled)playCue('on');
});
syncSound();
// Optional, brief tactile cues. Unsupported browsers keep the control hidden.
const HAPTIC_KEY='addition.arcade.haptic.v1';
const hapticToggle=$('hapticToggle'),hapticSupported=typeof navigator.vibrate==='function';
let hapticEnabled=true;
try{hapticEnabled=localStorage.getItem(HAPTIC_KEY)!=='off'}catch{}
function syncHaptic(){hapticToggle.hidden=!hapticSupported;hapticToggle.setAttribute('aria-pressed',String(hapticEnabled));hapticToggle.title=hapticEnabled?'Turn vibration off':'Turn vibration on'}
const hapticPatterns={correct:16,wrong:42,high:[20,45,25],on:16};
function vibrateCue(kind){if(!hapticSupported||!hapticEnabled||document.hidden||!Object.prototype.hasOwnProperty.call(hapticPatterns,kind))return;try{navigator.vibrate(hapticPatterns[kind])}catch{}}
function stopVibration(){if(hapticSupported)try{navigator.vibrate(0)}catch{}}
hapticToggle.addEventListener('click',()=>{hapticEnabled=!hapticEnabled;if(!hapticEnabled)stopVibration();try{localStorage.setItem(HAPTIC_KEY,hapticEnabled?'on':'off')}catch{}syncHaptic();if(hapticEnabled)vibrateCue('on')});
function stopFeedback(){stopAudio();stopVibration()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFeedback()});
window.addEventListener('pagehide',stopFeedback);
syncHaptic();
const settingsToggle=$('settingsToggle'),settingsPanel=$('settingsPanel');
settingsToggle.hidden=!AudioEngine&&!hapticSupported;
settingsToggle.addEventListener('click',()=>{if(settingsPanel.open)return;settingsPanel.showModal();settingsToggle.setAttribute('aria-expanded','true');recordDialogNavigation('settings');});
// Keep keyboard focus within the visible Settings controls in both directions.
settingsPanel.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const controls=[...settingsPanel.querySelectorAll('button:not([disabled]):not([hidden])')].filter(el=>el.getClientRects().length);
 if(!controls.length)return;
 const first=controls[0],last=controls[controls.length-1],current=document.activeElement;
 if(e.shiftKey&&(current===first||!settingsPanel.contains(current))){e.preventDefault();last.focus();}
 else if(!e.shiftKey&&(current===last||!settingsPanel.contains(current))){e.preventDefault();first.focus();}
});
$('settingsClose').addEventListener('click',()=>settingsPanel.close());
settingsPanel.addEventListener('close',()=>{if(settingsPanel.open)return;recordDialogClose('settings');settingsToggle.setAttribute('aria-expanded','false');if(settingsToggle.getClientRects().length)settingsToggle.focus({preventScroll:true});});
let settingsOutsideDown=false;
function outsideSettings(e){const r=settingsPanel.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;}
settingsPanel.addEventListener('pointerdown',e=>{settingsOutsideDown=e.target===settingsPanel&&outsideSettings(e);});
settingsPanel.addEventListener('click',e=>{if(settingsOutsideDown&&e.target===settingsPanel&&outsideSettings(e))settingsPanel.close();settingsOutsideDown=false;});
// Keep modal keyboard interaction out of the game's global shortcuts.
document.addEventListener('keydown',e=>{if(settingsPanel.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();settingsPanel.close();}},true);

// Responsive viewport and fullscreen utilities.
const fullscreenToggle=$('fullscreenToggle');
const standalone=window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
const fullscreenRoot=document.documentElement;
const fullscreenActive=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
function syncFullscreen(){
  const active=fullscreenActive();
  const supported=(document.fullscreenEnabled&&typeof fullscreenRoot.requestFullscreen==='function')||(document.webkitFullscreenEnabled&&typeof fullscreenRoot.webkitRequestFullscreen==='function');
  fullscreenToggle.hidden=(!supported&&!active)||(!active&&(standalone.matches||navigator.standalone===true));
  fullscreenToggle.setAttribute('aria-pressed',String(active));
  const label=active?'Exit fullscreen':'Enter fullscreen';
  fullscreenToggle.setAttribute('aria-label',label);fullscreenToggle.title=label;
  fitGame();
}
fullscreenToggle.addEventListener('click',async()=>{
  try{
    if(fullscreenActive()){
      if(document.exitFullscreen)await document.exitFullscreen();else if(document.webkitExitFullscreen)await document.webkitExitFullscreen();
    }else if(document.fullscreenEnabled&&fullscreenRoot.requestFullscreen){await fullscreenRoot.requestFullscreen()}
    else if(document.webkitFullscreenEnabled&&fullscreenRoot.webkitRequestFullscreen){await fullscreenRoot.webkitRequestFullscreen()}
  }catch(error){console.warn('Fullscreen unavailable:',error);}
  syncFullscreen();
});
for(const event of ['fullscreenchange','webkitfullscreenchange','fullscreenerror','webkitfullscreenerror'])document.addEventListener(event,syncFullscreen);
if(standalone.addEventListener)standalone.addEventListener('change',syncFullscreen);else if(standalone.addListener)standalone.addListener(syncFullscreen);
syncFullscreen();

const { prepare, selectEnvironment, setJourneyWorld, layoutLateShapes, roundedPolygon, roundedBoundary } = createEnvironment({ GAME, game, viewport, logicalRect, lastAtOrBelow });

function formatNumber(n){const t=String(n);return t.replace(/^-/, '').length>=5?t.replace(/\B(?=(\d{3})+(?!\d))/g,','):t;}
function fitNumberText(){
 if(game.dataset.screen==='over'){const value=$('finalValue');value.style.fontSize='';const r=document.createRange();r.selectNodeContents(value);const w=logicalRect(r).width,available=logicalRect(value.parentElement).width;if(w>available&&available>0)value.style.fontSize=Math.floor(parseFloat(getComputedStyle(value).fontSize)*available/w*.96)+'px';return;}
 if(game.dataset.screen!=='play')return;
 const eq=$('equation'),content=$('equationContent');
 const fit=(el,available)=>{el.style.fontSize='';const r=document.createRange();r.selectNodeContents(el);const w=logicalRect(r).width;const scale=logicalRect(game).width/game.offsetWidth;if(w>available*scale&&w>0){el.style.fontSize=Math.floor(parseFloat(getComputedStyle(el).fontSize)*available*scale/w*.98)+'px';}};
 if(eq.dataset.expanded==='true'){for(const line of content.children)fit(line,eq.clientWidth-22);}
 else {fit(content,eq.clientWidth-12);}
 // Width fitting alone is insufficient for two-line equations in short stages.
 const eqStyle=getComputedStyle(eq),availableHeight=eq.clientHeight-parseFloat(eqStyle.paddingTop)-parseFloat(eqStyle.paddingBottom)-4;
 if(availableHeight>0&&content.offsetHeight>availableHeight){
  const lines=eq.dataset.expanded==='true'?[...content.children]:[content];
  for(let attempt=0;attempt<3&&content.offsetHeight>availableHeight;attempt++){
   const ratio=availableHeight/content.offsetHeight*.97;
   for(const line of lines)line.style.fontSize=Math.max(6,Math.floor(parseFloat(getComputedStyle(line).fontSize)*ratio))+'px';
  }
 }
 for(const b of buttons){const span=b.firstElementChild;if(span&&b.clientWidth)fit(span,b.clientWidth-14);}
 if(!$('directAnswer').hidden&&$('directDisplay').clientWidth)fit($('directValue'),$('directDisplay').clientWidth-28);
 const status=$('status');if(status.dataset.long==='true'&&status.clientHeight&&status.firstElementChild){const span=status.firstElementChild;status.style.fontSize='';let size=parseFloat(getComputedStyle(status).fontSize);while(span.offsetHeight>status.clientHeight&&size>8){size-=.5;status.style.fontSize=size+'px';}}
}
function numberMarkup(value){
 if(value.length<=32)return value;
 const groups=value.split(','),cut=Math.ceil(groups.length/2);
 return `<span class="number-part">${groups.slice(0,cut).join(',')},</span><span class="number-part">${groups.slice(cut).join(',')}</span>`;
}
function displayQuestion(q){
 const a=formatNumber(q.a),b=formatNumber(q.b),opts=q.opts.map(formatNumber),eq=$('equation'),content=$('equationContent');
 const wide=opts.some(v=>v.length>=7)||a.length+b.length>=13;
 game.dataset.wideNumbers=String(wide);eq.dataset.expanded=String(wide);eq.dataset.long=String(String(q.a).length+String(q.b).length>=5);
 content.style.fontSize='';
 content.innerHTML=wide?`<span class="operand-line">${numberMarkup(a)}</span><span class="operand-line"><span class="operator">${q.op}</span>${numberMarkup(b)}</span>`:`${a}<span class="operator">${q.op}</span>${b}`;
 eq.setAttribute('aria-label',`${a} ${q.op} ${b}`);
 buttons.forEach((btn,i)=>{btn.innerHTML=`<span class="answer-number">${numberMarkup(opts[i])}</span>`;btn.setAttribute("aria-label",opts[i]);btn.dataset.long=String(q.opts[i]>=1000n);});
}

// Round state and local leaderboard.
let historyReady=false,historyApplying=false,historyPending=false,historyCurrent=null,historyContinuation=null;
let streak=0,question={a:3n,b:4n,options:[6n,7n,8n]},wrong=null,correct=null,locked=false,screen='home',round=0,highlight=null,resultCommitted=false;
const runGeneration=Object.fromEntries(Object.keys(GAMES).map(id=>[id,0]));
const consumedGeneration=Object.fromEntries(Object.keys(GAMES).map(id=>[id,-1]));
function consumeResult(){if(wrong!==null)consumedGeneration[GAME.id]=Math.max(consumedGeneration[GAME.id],runGeneration[GAME.id]);}
// Each playable game owns its records; sound and vibration remain shared.
function readGameState(config){
 const state={savedRun:null,learning:new Map(),scores:[],storageOK:true};
 try{const r=JSON.parse(localStorage.getItem(config.storagePrefix+'run.v1'));const q=parseQuestion(r?.question,config.id);if(r&&[1,2].includes(r.v)&&Number.isSafeInteger(r.streak)&&r.streak>=0&&q)state.savedRun={v:2,streak:r.streak,question:q}}catch{}
 try{const entries=JSON.parse(localStorage.getItem(config.storagePrefix+'learning.v1'));if(Array.isArray(entries))for(const entry of entries.slice(-256)){if(!Array.isArray(entry)||entry.length!==2)continue;const [key,n]=entry;if(typeof key!=='string'||!/^\d{1,3}:\d{1,3}$/.test(key)||!Number.isInteger(n)||n<1||n>5)continue;const [a,b]=key.split(':').map(Number);if(a>=1&&b>=1&&a<=999&&b<=999&&((config.id==='subtraction'||config.id==='division')?true:a<=b))state.learning.set(key,n)}}catch{}
 try{const raw=localStorage.getItem(config.storagePrefix+'leaderboard.v1');if(raw){const data=JSON.parse(raw);if(Array.isArray(data))state.scores=data.filter(x=>x&&typeof x.name==='string'&&x.name.trim()&&Number.isSafeInteger(x.score)&&x.score>0).map(x=>({name:x.name.slice(0,16),score:x.score})).sort((a,b)=>b.score-a.score).slice(0,10)}}catch{state.storageOK=false}
 return state;
}
const gameStates=Object.fromEntries(Object.values(GAMES).map(config=>[config.id,readGameState(config)]));
let STORAGE=GAME.storagePrefix+'leaderboard.v1',RUN_KEY=GAME.storagePrefix+'run.v1',LEARN_KEY=GAME.storagePrefix+'learning.v1';
let {savedRun,learning,scores,storageOK}=gameStates[GAME.id];
let pendingQuestion=null,lastPractice=-Infinity;
function syncResume(){const label=$('startLabel'),text=savedRun?'Resume':'Play',restart=$('restartRun');if(label.textContent!==text)label.textContent=text;if(restart.hidden!==!savedRun)restart.hidden=!savedRun}
function saveRun(q=question){savedRun={v:2,streak,question:q};try{localStorage.setItem(RUN_KEY,JSON.stringify({...savedRun,question:serializeQuestion(q)}))}catch{}syncResume()}
function clearRun(){runGeneration[GAME.id]++;savedRun=null;pendingQuestion=null;try{localStorage.removeItem(RUN_KEY)}catch{}syncResume()}
// Shared-device learning history, bounded and free of names or other identifiers.
const pairKey=(a,b)=>(GAME.id==='subtraction'||GAME.id==='division')?[a,b].join(':'):[a<b?a:b,a<b?b:a].join(':');
function recordLearning(q,success){if(q.a>999n||q.b>999n)return;const key=pairKey(q.a,q.b),old=learning.get(key)||0;if(success&&!old)return;const next=success?old-1:Math.min(5,old+2);learning.delete(key);if(next)learning.set(key,next);while(learning.size>256)learning.delete(learning.keys().next().value);try{localStorage.setItem(LEARN_KEY,JSON.stringify([...learning]))}catch{}}
function practicePair(tier,previous){if(streak-lastPractice<6||Math.random()>=.12||!learning.size)return null;const candidates=[];const inRange=(n,range)=>n>=range[0]&&n<=range[1];for(const [key,weight] of learning){const [x,y]=key.split(':').map(Number);for(const [a,b] of [[x,y],[y,x]]){if(inRange(a,tier.a)&&inRange(b,tier.b)&&validPair(a,b,tier,{a:Number(previous.a),b:Number(previous.b)})){candidates.push({a,b,weight});break}}}if(!candidates.length)return null;let draw=Math.random()*candidates.reduce((sum,x)=>sum+x.weight,0);for(const item of candidates){draw-=item.weight;if(draw<0){lastPractice=streak;return [item.a,item.b]}}return null}

const colors=[['#e9fcff','#91eaff','#36a8d9','#24658d'],['#fff6bf','#ffdc76','#d39a3d','#95602b'],['#f1f4ff','#c2cddd','#8796b0','#56647e']];
function emblem(i){
 const id='minimal'+i,[hi,mid,low,dark]=colors[i],m=`url(#m${id})`;
 let art='';
 if(i===0){
  const shape='M22 12H66L82 35Q83 38 80 41L48 76Q44 81 40 76L8 41Q5 38 6 35Z';
  art=`<path d="${shape}" transform="translate(0 5)" fill="${dark}"/><path d="${shape}" fill="${m}" stroke="${hi}" stroke-width="1.8" stroke-linejoin="round"/><path d="M22 12 30 36 44 77 58 36 66 12M7 36H81M30 36 44 12 58 36" fill="none" stroke="${hi}" stroke-width="1.9" stroke-linejoin="round" opacity=".9"/><path d="M44 12 58 36 44 77 30 36Z" fill="#ffffff" opacity=".19"/><path d="M7 36 30 36 44 77Z" fill="${low}" opacity=".32"/>`;
 }else if(i===1){
  art=`<circle cx="44" cy="47" r="33" fill="${dark}"/><circle cx="44" cy="42" r="33" fill="${m}" stroke="${hi}" stroke-width="1.5"/><circle cx="44" cy="42" r="25" fill="${mid}" stroke="${low}" stroke-width="2.5"/><path d="M20 30Q44 9 68 30" stroke="${hi}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
 }else{
  art=`<rect x="13" y="16" width="62" height="62" rx="15" fill="${dark}"/><rect x="13" y="11" width="62" height="62" rx="15" fill="${m}" stroke="${hi}" stroke-width="1.5"/><rect x="20" y="18" width="48" height="48" rx="10" fill="${mid}" stroke="${low}" stroke-width="2"/><path d="M25 23H63" stroke="${hi}" stroke-width="2.5" stroke-linecap="round"/>`;
 }
 const digits=['M-6 -10 -1 -14 H5 V10 H10 V16 H-10 V10 H-3 V-5 L-8 -2Z','M-10 -9 Q-10 -15 0 -15 Q11 -15 11 -6 Q11 -1 4 5 L-3 11 H11 V16 H-11 V10 L3 -3 Q7 -7 0 -8 Q-4 -8 -5 -4Z','M-10 -13 H10 V-7 L3 -1 Q12 0 12 7 Q12 16 0 16 Q-9 16 -12 9 L-6 5 Q-4 10 0 10 Q5 10 5 6 Q5 2 -4 2 V-3 L2 -7 H-10Z'];
 art+=`<path d="${digits[i]}" transform="translate(44 ${i===0?40:42}) scale(.9)" fill="${dark}" stroke="${hi}" stroke-width=".65" stroke-linejoin="round"/>`;
 return `<svg class="emblem" viewBox="0 0 88 88" aria-hidden="true"><defs><linearGradient id="m${id}" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>${art}</svg>`;
}
let scorePage=1;
function renderBoard(dir=0){
 const board=$('leaderboard'),pages=Math.max(1,Math.ceil(scores.length/5));scorePage=Math.min(scorePage,pages);board.replaceChildren();board.start=(scorePage-1)*5+1;$('scoresEmpty').hidden=Boolean(scores.length);board.hidden=!scores.length;
 for(let i=(scorePage-1)*5;i<Math.min(scorePage*5,scores.length);i++){
  const item=scores[i],li=document.createElement('li');li.className='rank-row'+(i<3?' elite '+['diamond first','gold','iron'][i]:'')+(item===highlight?' new-entry':'');li.setAttribute('aria-label',`Rank ${i+1}, ${item.name}, ${item.score} streak`);
  if(i<3)li.innerHTML=emblem(i);else{const rank=document.createElement('span');rank.className='rank';rank.textContent=String(i+1).padStart(2,'0');li.append(rank)}
  for(const [cls,value] of [['rank-name',item.name],['rank-score',String(item.score)]]){const span=document.createElement('span');span.className=cls;span.textContent=value;if(cls==='rank-score'){span.classList.toggle('long',value.length>4);span.classList.toggle('very-long',value.length>9)}li.append(span)}board.append(li);
 }
 board.classList.remove('enter');if(dir){board.style.setProperty('--slide',dir>0?'12px':'-12px');void board.offsetWidth;board.classList.add('enter')}
 $('scorePager').hidden=pages===1;document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.page)===scorePage?'page':'false'));$('pageStatus').textContent=scores.length?`Ranks ${(scorePage-1)*5+1} to ${Math.min(scorePage*5,scores.length)}`:'';$('boardNote').hidden=storageOK;
}
function changeScorePage(delta){const next=Math.max(1,Math.min(scorePage+delta,Math.ceil(scores.length/5)||1));if(next!==scorePage){scorePage=next;renderBoard(delta);recordScorePage()}}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>changeScorePage(Number(b.dataset.page)-scorePage)));
let swipeStart=null;const swipeBoard=$('board');swipeBoard.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;swipeStart={x:e.clientX,y:e.clientY,id:e.pointerId};swipeBoard.setPointerCapture(e.pointerId)});swipeBoard.addEventListener('pointercancel',()=>swipeStart=null);swipeBoard.addEventListener('lostpointercapture',()=>swipeStart=null);swipeBoard.addEventListener('pointerup',e=>{if(!swipeStart||swipeStart.id!==e.pointerId)return;const px=e.clientX-swipeStart.x,py=e.clientY-swipeStart.y,dx=shortLandscape.matches?py:px,dy=shortLandscape.matches?-px:py;swipeStart=null;const scale=logicalRect(swipeBoard).width/swipeBoard.offsetWidth;if(Math.abs(dx)>Math.max(24,45*scale)&&Math.abs(dx)>Math.abs(dy)*1.4)changeScorePage(dx<0?1:-1)});

// Internal screen motion: one visual vocabulary, no changes to answer cadence.
let screenMotion=null;
const reduceScreen=matchMedia('(prefers-reduced-motion: reduce)');
function stopScreenMotion(){screenMotion?.finish()}
function showScreen(next,onComplete=()=>{}){
 stopScreenMotion();const previous=screen;recordScreenNavigation(previous,next);
 const outgoing=$(previous+'Screen'),incoming=$(next+'Screen');
 const route=previous+'>'+next;
 const sideways={'home>scores':1,'scores>home':-1,'over>share':1,'share>over':-1,'over>scores':1};
 const direction=sideways[route]||0;
 const enteringPlay=next==='play',leavingPlay=previous==='play'&&next==='home';
 const animate=previous!==next&&typeof incoming.animate==='function'&&!reduceScreen.matches&&!document.hidden;
 const bounds=animate?{left:outgoing.offsetLeft,top:outgoing.offsetTop,width:outgoing.offsetWidth,height:outgoing.offsetHeight}:null;
 if(animate&&outgoing.contains(document.activeElement))document.activeElement.blur();
 screen=next;game.dataset.screen=next;viewport.dataset.screen=next;
 const syncOverControls=()=>{syncShareAvailability();$('skipScore').hidden=next!=='over'||!$('overScreen').classList.contains('qualifying');};
 if(!animate||previous!=='over')syncOverControls();
 for(const id of ['home','scores','play','over','share'])$(id+'Screen').hidden=id!==next;
 fitGame();afterFit();
 if(!animate){onComplete();return}
 outgoing.inert=true;outgoing.setAttribute('aria-hidden','true');outgoing.classList.add('screen-leaving');
 for(const [key,value] of Object.entries(bounds))outgoing.style[key]=value+'px';
 outgoing.hidden=false;incoming.inert=true;
 const ease='cubic-bezier(.2,.75,.25,1)',duration=enteringPlay?240:direction?240:200;
 let from,to;
 if(direction){from=`translateX(${direction*22}px)`;to=`translateX(${-direction*14}px)`;}
 else if(enteringPlay){from='translateY(14px) scale(.985)';to='translateY(-10px) scale(.985)';}
 else if(leavingPlay){from='translateY(-10px) scale(.985)';to='translateY(14px) scale(.985)';}
 else{from='translateY(8px) scale(.99)';to='translateY(-6px) scale(.99)';}
 const exit=outgoing.animate([{opacity:1,transform:'none'},{opacity:0,transform:to}],{duration:Math.round(duration*.65),easing:'ease-in',fill:'both'});
 const enter=incoming.animate([{opacity:0,transform:from},{opacity:1,transform:'none'}],{duration,easing:ease,fill:'both'});
 const motion={finish(){
  if(screenMotion!==motion)return;screenMotion=null;
  outgoing.hidden=true;outgoing.inert=false;outgoing.removeAttribute('aria-hidden');outgoing.classList.remove('screen-leaving');
  for(const key of Object.keys(bounds))outgoing.style.removeProperty(key);
  exit.cancel();enter.cancel();incoming.inert=false;syncOverControls();afterFit();onComplete();
 }};
 screenMotion=motion;enter.finished.then(motion.finish,motion.finish);
}
window.addEventListener('resize',stopScreenMotion);window.visualViewport?.addEventListener('resize',stopScreenMotion);
reduceScreen.addEventListener?.('change',stopScreenMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopScreenMotion()});
document.addEventListener('keydown',e=>{if(screenMotion){e.preventDefault();e.stopImmediatePropagation();}},true);
function showHome(fromScores=false){if(screen==='over'||screen==='share')consumeResult();if(screen==='share')resetSharePreview();round++;locked=false;syncResume();showScreen('home',()=>$(fromScores===true?'scoresButton':'startButton').focus({preventScroll:true}))}
function showScores(revealEntry=false){setScoresIdentity();scorePage=revealEntry===true&&highlight?Math.floor(scores.indexOf(highlight)/5)+1:1;renderBoard();showScreen('scores',()=>$('scoresTitle').focus({preventScroll:true}))}

// High-score qualification and initials entry.
function qualifies(n){return n>0&&(scores.length<10||n>scores[9].score)}
function rankFor(n){return scores.filter(x=>x.score>=n).length+1}
function ordinal(n){return n+(['th','st','nd','rd'][n]||'th')}
function cleanInitials(value){return value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3)}
function syncInitials(){const input=$('playerName');const raw=input.value;const pos=input.selectionStart??raw.length;const name=cleanInitials(raw);if(raw!==name){input.value=name;const cursor=cleanInitials(raw.slice(0,pos)).length;input.setSelectionRange(cursor,cursor)}const cursor=Math.min(2,input.selectionStart??name.length);document.querySelectorAll('.initial-slot').forEach((slot,i)=>{slot.textContent=name[i]||'';slot.classList.toggle('active',name.length<3&&i===(document.activeElement===input?cursor:name.length))});$('confirmInitials').disabled=name.length!==3||resultCommitted;syncShareAvailability()}
function saveScore(e){e.preventDefault();if(screen!=='over'||resultCommitted||!qualifies(streak))return;const input=$('playerName'),name=cleanInitials(input.value);if(name.length!==3)return;playCue('save');const item={name:name.slice(0,3),score:streak};scores.splice(rankFor(streak)-1,0,item);scores=scores.slice(0,10);highlight=item;resultCommitted=true;consumeResult();try{localStorage.setItem(STORAGE,JSON.stringify(scores));storageOK=true}catch{storageOK=false}input.blur();showScores(true)}
function syncShareAvailability(){const button=$('shareButton'),eligible=screen==='over'&&!$('entryForm').hidden;button.hidden=!eligible;button.disabled=!eligible||shareInitials().length!==3;button.title=button.disabled?"Enter three initials to share":"Share streak";}
function shareInitials(){
 const raw=cleanInitials($('playerName')?.value||'');
 if(raw.length===3)return raw;
 return '';
}
function shareCardSVG(score=String(streak),initials=shareInitials()){
 score=String(score);
 if(typeof initials!=='string'||initials.length!==3||cleanInitials(initials)!==initials)throw Error('Nickname required');
 const width=480,height=600,outputHeight=1350;
 const wrap=document.createElement('div');
 const scene=shareSceneSnapshot||game.querySelector('.play-scene').outerHTML;
 const flame=$('streak').querySelector('.flame').outerHTML;
 const brand=$('homeScreen').querySelector('.title-block').outerHTML;
 wrap.innerHTML=`<main class="game share-art" data-screen="over">${scene}<div class="share-brand">${brand}</div><section class="screen over-screen qualifying share-b-card"><div class="share-b-kicker">${flame}<span>Streak</span></div><div class="share-b-value" data-long="${score.length>=4}" data-very-long="${score.length>=7}">${score}</div>${initials?`<span class="share-initials">${initials}</span>`:''}</section><div class="share-credit">by LonGanancial</div></main>`;
 const shareRoot=wrap.firstElementChild;
 if(GAME.id!=='addition')shareRoot.dataset.identity=GAME.id;
 // Copy theme variables from the rendered result, not the old capped palette.
 for(const [key,value] of shareThemeSnapshot)shareRoot.style.setProperty(key,value);
 const artScene=shareRoot.querySelector('.play-scene');artScene.style.width=shareDimensions[0]+'px';artScene.style.height=shareDimensions[1]+'px';artScene.style.inset='0 auto auto 0';artScene.style.transformOrigin='top left';artScene.style.transform=`scale(${width/shareDimensions[0]},${height/shareDimensions[1]})`;
 const xhtml=new XMLSerializer().serializeToString(shareRoot);
 const patch="\nhtml,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent}\n*,*::before,*::after{animation:none!important;transition:none!important}\n.game.share-art{position:relative;inset:auto;width:100%;height:100%;transform:none;border-radius:0;box-shadow:none;padding:28px;color:white;display:flex;flex-direction:column;justify-content:center;align-items:center;font-family:Inter,-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;-webkit-font-smoothing:antialiased}\n.share-art .share-brand{position:absolute;top:40px;left:28px;right:28px;text-align:center}.share-art .share-brand .arcade-title{font-size:48px}\n.share-art .share-credit{position:absolute;bottom:25px;left:0;right:0;text-align:center;color:#e3dafa;font-size:13px;font-weight:600;opacity:.68}\n.share-art .over-screen.qualifying{flex:none;gap:32px;width:100%;max-width:420px}\n.share-art .over-screen .result-line{gap:20px}.share-art .over-screen .final-score{border:0;flex:0 1 auto;width:auto;min-width:0}\n.share-art .share-initials{font-size:43px;line-height:1.1;font-weight:900;color:#fff;letter-spacing:.08em;margin:0}\n.share-art .share-initials .initial-slots{width:168px}.share-art .share-initials .initial-slot{font-size:43px}\n.share-art .share-rank-art{display:flex;align-items:center;justify-content:center;gap:12px;min-height:60px}.share-art .share-rank-art .emblem{width:60px;height:60px}\n.share-art .share-hud{display:flex;align-items:center;justify-content:center;gap:13px;color:#ffe17a}.share-art .share-hud .flame{width:53px;height:53px}.share-art .share-hud .final-value{font-size:80px}.share-art .share-hud .final-label{display:block;text-align:center}\n.share-art .share-hud .final-value[data-long=true]{font-size:47px}.share-art .share-hud .final-value[data-very-long=true]{font-size:28px}\n.share-art .share-hud .final-score{border:0;background:none;padding:0;width:auto;min-width:0;gap:3px}\n.share-art .share-b-card{gap:16px}.share-art .share-b-kicker{display:flex;align-items:center;justify-content:center;gap:10px;color:#ffe17a;font-weight:800;font-size:19px;letter-spacing:.01em}.share-art .share-b-kicker .flame{width:34px;height:34px}.share-art .share-b-value{font-size:136px;line-height:.9;color:#ffe17a;font-weight:900;letter-spacing:-5px;text-shadow:0 6px 0 rgba(51,35,143,.28)}.share-art .share-b-value[data-long=true]{font-size:104px}.share-art .share-b-value[data-very-long=true]{font-size:72px}.share-art.square .share-b-value{font-size:118px}.share-art.square .share-b-value[data-long=true]{font-size:92px}.share-art.square .share-b-value[data-very-long=true]{font-size:64px}\n.share-art .share-row{width:min(100%,366px);padding:0}.share-art .scores-screen{flex:none;width:100%;gap:20px}.share-art .scores-screen .rank-row{background:none!important;color:var(--ink,#fff)}.share-art .scores-screen .rank-row .rank{color:#ded3ff}.share-art .share-row .rank-name{color:white}.share-art .share-score-row{display:flex;justify-content:space-between;align-items:center;gap:16px}.share-art .share-score-row.anonymous{justify-content:center}\n.share-art.square .share-brand{top:24px}.share-art.square .share-brand .arcade-title{font-size:42px}.share-art.square .share-credit{bottom:15px}.share-art.square .over-screen.qualifying{gap:18px}.share-art.square .share-initials .initial-slot{height:46px}\n";
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${outputHeight}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden"><style><![CDATA[${documentShareStyles() + '\n' + [...document.querySelectorAll('style')].map(el=>el.textContent).join('\n')}
${patch}\n.share-art .share-brand .arcade-title{font-size:${GAME.id==='multiplication'?38:48}px}.share-art .share-b-value[data-very-long=true]{font-size:${score.length>10?42:72}px}]]></style>${xhtml}</div></foreignObject></svg>`;
}
// Stylesheets are already loaded by the document. Read their parsed rules so
// an export still works when the connection is lost after the game loads.
function documentShareStyles(){
 return [...document.querySelectorAll('link[rel="stylesheet"]')]
  .map(link=>[...link.sheet.cssRules].map(rule=>rule.cssText).join('\n')).join('\n');
}
async function renderShareBlob(score,initials){
 const svg=shareCardSVG(score,initials);
 const img=new Image();
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 await img.decode();
 const canvas=document.createElement('canvas');
 canvas.width=1080; canvas.height=1350;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(img,0,0);
 return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG unavailable')),'image/png'));
}
// Prepare the actual exported file before enabling either action. Native sharing
// runs directly in a click handler, retaining the browser's user activation.
let shareSceneSnapshot=null,shareThemeSnapshot=[],shareDimensions=[480,600];
let shareBusy=false,previewVersion=0,preview=null,shareOrigin=null;
function resetSharePreview(){
 previewVersion++;
 if(preview?.url)URL.revokeObjectURL(preview.url);
 preview=null;$('sharePreview').removeAttribute('src');$('sharePreview').hidden=true;
 $('sharePreviewStatus').hidden=false;$('sharePreviewStatus').textContent='Preparing your card…';
 $('shareNative').hidden=true;$('shareNative').disabled=true;$('shareDownload').disabled=true;
 $('shareDownload').className='primary';$('shareDownload').hidden=false;$('shareRetry').hidden=true;$('shareNotice').textContent='';
}
function openSharePreview(e){
 const initials=shareInitials();
 if(screen!=='over'||$('shareButton').disabled||initials.length!==3)return;
 shareOrigin=e.currentTarget;$('playerName').blur();resetSharePreview();layoutLateShapes();shareSceneSnapshot=game.querySelector('.play-scene').outerHTML;shareThemeSnapshot=[...game.style].filter(k=>k.startsWith('--journey-')||k.startsWith('--lab-')).map(k=>[k,game.style.getPropertyValue(k)]);shareDimensions=[game.offsetWidth,game.offsetHeight];
 showScreen('share',()=>$('shareTitle').focus({preventScroll:true}));
 prepareSharePreview(initials);
}
async function prepareSharePreview(initials){
 if(screen!=='share'||cleanInitials(initials)!==initials||initials.length!==3)return;
 const token=previewVersion,score=streak,filename=`${GAME.id}-${score}-streak.png`;
 try{
  const blob=await renderShareBlob(score,initials);
  if(token!==previewVersion||screen!=='share')return;
  const url=URL.createObjectURL(blob),img=$('sharePreview');
  preview={blob,url,filename,score,initials,file:null};img.src=url;await img.decode();
  if(token!==previewVersion||screen!=='share')return;
  img.alt=`${GAME.name} streak: ${score}${initials?', '+initials:''}`;img.hidden=false;$('sharePreviewStatus').hidden=true;
  try{if(typeof File==='function'&&navigator.share&&navigator.canShare){const file=new File([blob],filename,{type:'image/png'});if(navigator.canShare({files:[file]}))preview.file=file}}catch{}
  $('shareNative').hidden=!preview.file;$('shareNative').disabled=!preview.file;
  $('shareDownload').className=preview.file?'secondary':'primary';$('shareDownload').disabled=false;
 }catch(err){if(token!==previewVersion||screen!=='share')return;console.error('Share preview failed',err);if(preview?.url)URL.revokeObjectURL(preview.url);preview=null;$('sharePreview').removeAttribute('src');$('sharePreviewStatus').textContent='Could not prepare the card.';$('shareDownload').hidden=true;$('shareRetry').hidden=false;}
}
function closeSharePreview(){if(screen!=='share')return;showScreen('over',()=>{resetSharePreview();shareOrigin?.focus({preventScroll:true})});}
function downloadSharePreview(){
 if(screen!=='share'||!preview||$('shareDownload').disabled)return;
 const a=document.createElement('a');a.href=preview.url;a.download=preview.filename;document.body.append(a);a.click();a.remove();$('shareNotice').textContent='PNG download requested';
}
async function triggerShare(){
 if(screen!=='share'||shareBusy||!preview?.file)return;
 const current=preview;shareBusy=true;$('shareNative').disabled=true;
 try{await navigator.share({title:GAME.name,text:`I got a streak of ${current.score} in ${GAME.name}.`,files:[current.file]});if(preview===current)$('shareNotice').textContent='Shared';}
 catch(err){if(err.name!=='AbortError'&&preview===current){console.warn('Native share failed',err);$('shareNotice').textContent='Use Download PNG instead.';}}
 finally{shareBusy=false;if(preview===current)$('shareNative').disabled=false;}
}
$('shareRetry').addEventListener('click',()=>{if(screen==='share'){resetSharePreview();prepareSharePreview(shareInitials())}});$('shareBack').addEventListener('click',closeSharePreview);$('shareNative').addEventListener('click',triggerShare);$('shareDownload').addEventListener('click',downloadSharePreview);


// Ordered subtraction pairs cannot be reversed like commutative Addition pairs.
function practiceSubtraction(previous,wantNegative){
 if(streak-lastPractice<6||Math.random()>=.12||!learning.size)return null;
 const [lo,hi,blo,bhi]=wantNegative?subtractionNegativeRange(streak):exactRange('subtraction',streak),candidates=[];
 for(const [key,weight] of learning){const [a,b]=key.split(':').map(BigInt),difference=a-b,magnitude=difference<0n?-difference:difference,base=difference<0n?a:b;if((difference<0n)===wantNegative&&magnitude>=lo&&magnitude<=hi&&base>=blo&&base<=bhi&&!(a===previous.a&&b===previous.b))candidates.push({a,b,weight});}
 if(!candidates.length)return null;
 let draw=Math.random()*candidates.reduce((sum,item)=>sum+item.weight,0);
 for(const item of candidates){draw-=item.weight;if(draw<0){lastPractice=streak;return {a:item.a,b:item.b,options:exactChoices('subtraction',item.a,item.b,item.a-item.b,streak)}}}
 return null;
}
function nextQuestion(){return {...generateQuestion(),format:questionFormat(streak,question.format),draft:''};}
function generateQuestion(){
 if(GAME.id==='addition'&&streak<=300){const tier=difficultyFor(streak);let [a,b]=practicePair(tier,question)||choosePair(tier,{a:Number(question.a),b:Number(question.b)});if(Math.random()<.5)[a,b]=[b,a];return {a:BigInt(a),b:BigInt(b),options:answerChoices(a,b,streak).map(BigInt)};}
 const negative=GAME.id==='subtraction'&&subtractionNegativeRate(streak)>0&&Math.random()<subtractionNegativeRate(streak);
 if(GAME.id==='subtraction'){const practiced=practiceSubtraction(question,negative);if(practiced)return practiced;}
 if(GAME.id==='division'&&streak-lastPractice>=6&&Math.random()<.12&&learning.size){
  const [lo,hi,blo,bhi]=exactRange('division',streak),candidates=[];
  for(const [key,weight] of learning){const [a,b]=key.split(':').map(BigInt);if(b>0n&&a%b===0n&&a/b>=lo&&a/b<=hi&&b>=blo&&b<=bhi&&!(a===question.a&&b===question.b))candidates.push({a,b,weight});}
  if(candidates.length){let draw=Math.random()*candidates.reduce((sum,v)=>sum+v.weight,0);for(const {a,b,weight} of candidates){draw-=weight;if(draw<0){lastPractice=streak;return {a,b,options:exactChoices('division',a,b,a/b,streak)};}}}
 }
 if(GAME.id==='multiplication'&&streak-lastPractice>=6&&Math.random()<.12&&learning.size){const [loA,hiA,loB,hiB]=exactRange(GAME.id,streak);const candidates=[];for(const [key,weight] of learning){const [x,y]=key.split(':').map(BigInt);for(const [a,b] of [[x,y],[y,x]])if(a>=loA&&a<=hiA&&b>=loB&&b<=hiB&&!(a===question.a&&b===question.b)&&!(a===question.b&&b===question.a)){candidates.push({a,b,weight});break;}}if(candidates.length){let draw=Math.random()*candidates.reduce((s,v)=>s+v.weight,0);for(const {a,b,weight} of candidates){draw-=weight;if(draw<0){lastPractice=streak;return {a,b,options:exactChoices(GAME.id,a,b,resultFor(GAME.id,a,b),streak)};}}}}
 let q;for(let i=0;i<16;i++){q=toQuestion(sample(GAME.id,streak,false,negative));if(!(q.a===question.a&&q.b===question.b)&&!((GAME.id==='addition'||GAME.id==='multiplication')&&q.a===question.b&&q.b===question.a))break;}return q;
}
function restartAnimation(el,cls){el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
function update(animate=false,pop=false){
 setJourneyWorld(streak);const hud=$('streak');hud.dataset.compact=String(streak>=100);hud.dataset.long=String(streak>=10000);hud.dataset.veryLong=String(streak>=10000000);hud.dataset.huge=String(streak>=10000000000);hud.setAttribute('aria-label',`Streak: ${streak}`);$('streakValue').textContent=streak;
 if(animate){const direct=question.format==='direct';$('directAnswer').hidden=!direct;document.querySelector('.answers').hidden=direct;displayQuestion({a:question.a,b:question.b,op:GAME.operator,opts:question.options});restartAnimation($('equationContent'),'next');}
 syncDirect();if(pop)restartAnimation(hud,'pop');const result=resultFor(GAME.id,question.a,question.b);
 buttons.forEach((btn,i)=>{const n=question.options[i];btn.setAttribute('aria-label',`Answer ${formatNumber(n)}`);btn.setAttribute('aria-disabled',String(locked));btn.classList.toggle('wrong',wrong===n);btn.classList.toggle('correct',correct===n||(wrong!==null&&n===result));});
 const status=$('status');status.className='status'+(wrong!==null?' wrong-text':correct!==null?' correct-text':'');status.textContent=wrong!==null?`Correct answer: ${formatNumber(result)}`:correct!==null?'Correct!':'';
 const longReview=wrong!==null&&String(result).length>24;status.dataset.long=String(longReview);status.style.fontSize='';
 if(longReview){const span=document.createElement('span');span.textContent=status.textContent;status.replaceChildren(span);}
 afterFit();
}
function setReview(active){$('pauseRun').hidden=active;$('playScreen').classList.toggle('reviewing',active);$('reviewNext').hidden=!active;$('playScreen').setAttribute('aria-label',active?'Review your last answer':'Gameplay')}
function startGame(){if(screen!=='home'&&screen!=='over')return;if(screen==='over')consumeResult();playCue('start');const token=++round;const resume=screen==='home'?savedRun:null;streak=resume?resume.streak:0;resultCommitted=false;wrong=null;correct=null;locked=true;highlight=null;pendingQuestion=null;lastPractice=streak-6;setReview(false);question=resume?resume.question:nextQuestion();saveRun();update(true);$('pauseRun').disabled=true;showScreen('play',()=>{if(round!==token||screen!=='play')return;locked=false;$('pauseRun').disabled=false;update();$('equation').setAttribute('tabindex','-1');$('equation').focus({preventScroll:true})})}
function pauseGame(){if(screen!=='play'||wrong!==null||(locked&&!pendingQuestion))return;stopFeedback();saveRun(pendingQuestion||question);pendingQuestion=null;showHome()}
$('pauseRun').addEventListener('click',pauseGame);
const restartPanel=$('restartPanel');
function restartGame(){if(screen!=='home'||!savedRun)return;clearRun();startGame();}
$('restartRun').addEventListener('click',()=>{if(screen!=='home'||!savedRun||restartPanel.open)return;if(savedRun.streak>0){restartPanel.showModal();recordDialogNavigation('restart');}else restartGame();});
$('restartCancel').addEventListener('click',()=>restartPanel.close());
restartPanel.addEventListener('close',()=>recordDialogClose('restart'));
$('restartConfirm').addEventListener('click',()=>{restartPanel.close();if(!historyPrevious(restartGame))restartGame();});
let restartOutsideDown=false;
function outsideRestart(e){const r=restartPanel.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;}
restartPanel.addEventListener('pointerdown',e=>{restartOutsideDown=e.target===restartPanel&&outsideRestart(e);});
restartPanel.addEventListener('click',e=>{if(restartOutsideDown&&e.target===restartPanel&&outsideRestart(e))restartPanel.close();restartOutsideDown=false;});
document.addEventListener('keydown',e=>{if(restartPanel.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();restartPanel.close();}},true);
function gameOver(){if(screen!=='play'||wrong===null)return;const qualified=qualifies(streak);if(qualified){playCue('high');vibrateCue('high')}$('finalValue').textContent=streak;$('overMessage').hidden=true;$('entryForm').hidden=!qualified;$('overActions').hidden=qualified;$('overScreen').classList.toggle('qualifying',qualified);const rank=rankFor(streak);$('entryRank').innerHTML=`${rank}<sup>${ordinal(rank).slice(String(rank).length)}</sup>`;$('entryRank').setAttribute('aria-label',`${ordinal(rank)} place`);$('entryRank').hidden=!qualified;$('rankDivider').hidden=!qualified;$('finalValue').dataset.long=String(streak>=1000);$('finalValue').dataset.veryLong=String(streak>=1000000);$('playerName').value='';showScreen('over',()=>{setReview(false);if(qualified){if(matchMedia('(pointer:fine)').matches)$('playerName').focus({preventScroll:true});syncInitials()}else{$('overTitle').focus({preventScroll:true})}})}
function answer(i){if(question.format==='direct'||!Number.isInteger(i)||i<0||i>2)return;submitAnswer(question.options[i]);}
function submitAnswer(n){if(screen!=='play'||locked)return;const token=round;locked=true;if(n===resultFor(GAME.id,question.a,question.b)){recordLearning(question,true);wrong=null;correct=n;streak=Math.min(Number.MAX_SAFE_INTEGER,streak+1);playCue('correct');vibrateCue('correct');pendingQuestion=nextQuestion();saveRun(pendingQuestion);update(false,true);setTimeout(()=>{if(round!==token||screen!=='play')return;question=pendingQuestion;pendingQuestion=null;correct=null;locked=false;update(true);if(buttons.includes(document.activeElement)||keys.includes(document.activeElement))$('equation').focus({preventScroll:true})},160)}else{recordLearning(question,false);wrong=n;correct=null;clearRun();playCue('wrong');vibrateCue('wrong');setReview(true);update();buttons.forEach((btn,i)=>{const value=question.options[i];btn.setAttribute('aria-label',value===wrong?`Your answer ${value}, incorrect`:value===resultFor(GAME.id,question.a,question.b)?`Correct answer ${value}`:`Answer ${value}`)});$('reviewNext').focus({preventScroll:true})}}
function syncDirect(){
 if(question.format!=='direct')return;
 const display=$('directDisplay'),value=$('directValue'),draft=question.draft||'',sign=$('signToggle');
 sign.hidden=GAME.id!=='subtraction';sign.setAttribute('aria-pressed',String(draft.startsWith('-')));
 value.textContent=draft?formatNumber(draft):'?';value.classList.toggle('placeholder',!draft);
 display.classList.toggle('correct',correct!==null);display.classList.toggle('wrong',wrong!==null);
 display.setAttribute('aria-label',draft==='-'?'Your answer, negative sign':draft?'Your answer '+draft:'Your answer, empty');
 keys.forEach(key=>key.setAttribute('aria-disabled',String(locked||(key.dataset.key==='delete'&&!draft)||(key.dataset.key==='submit'&&(!draft||draft==='-')))));
}
function useKey(key){
 if(screen!=='play'||locked||question.format!=='direct'||!$('launcherScreen').hidden)return;
 let draft=question.draft||'';
 if(key==='submit'){if(draft&&draft!=='-')submitAnswer(BigInt(draft));return;}
 if(key==='sign'&&GAME.id==='subtraction')draft=draft.startsWith('-')?draft.slice(1):'-'+draft;
 else if(key==='delete')draft=draft.slice(0,-1);
 else if(/^\d$/.test(key)&&draft.replace(/^-/, '').length<100)draft=(draft+key).replace(/^(-?)0+(?=\d)/,'$1');
 else return;
 question.draft=draft;saveRun();syncDirect();fitNumberText();
}
keys.forEach(key=>key.addEventListener('click',()=>useKey(key.dataset.key)));
$('reviewNext').addEventListener('click',gameOver);buttons.forEach((b,i)=>b.addEventListener('click',()=>answer(i)));$('startButton').addEventListener('click',startGame);$('scoresButton').addEventListener('click',showScores);$('scoresBack').addEventListener('click',()=>{if(!historyPrevious())showHome(true)});$('retryButton').addEventListener('click',startGame);$('shareButton').addEventListener('click',openSharePreview);$('homeButton').addEventListener('click',showHome);$('skipScore').addEventListener('click',()=>{$('playerName').blur();showHome()});$('entryForm').addEventListener('submit',saveScore);for(const event of ['input','focus','blur','click','keyup','select'])$('playerName').addEventListener(event,syncInitials);
document.addEventListener('keydown',e=>{if(settingsPanel.open||restartPanel.open||!document.getElementById('launcherScreen').hidden)return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,[contenteditable=true]'))return;if(screen==='play'&&question.format==='direct'&&wrong===null&&(/^[0-9]$/.test(e.key)||['Backspace','Enter','Delete'].includes(e.key)||(GAME.id==='subtraction'&&(e.key==='-'||e.key==='\u2212')))){if(e.key==='Enter'&&e.target.closest('button:not(.keypad-key)'))return;e.preventDefault();useKey(e.key==='Enter'?'submit':['Backspace','Delete'].includes(e.key)?'delete':(e.key==='-'||e.key==='\u2212')?'sign':e.key)}else if(screen==='play'&&['1','2','3'].includes(e.key)){e.preventDefault();answer(Number(e.key)-1)}else if(screen==='scores'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();changeScorePage(e.key==='ArrowRight'?1:-1)}else if(screen==='share'&&e.key==='Escape'){e.preventDefault();closeSharePreview()}else if(screen==='scores'&&e.key==='Escape'){e.preventDefault();if(!historyPrevious())showHome(true)}else if(screen==='home'&&e.key==='Enter'&&!e.target.closest('button')){e.preventDefault();startGame()}});


// One mounted engine instance; the launcher selects the active game.
prepare(GAME.id);afterFit=()=>{fitNumberText();layoutLateShapes();};
setJourneyWorld(0);syncResume();renderBoard();showScreen('home');


// Launcher shell: the shared runtime remains mounted, only visibility changes.
const launcher=$('launcherScreen'),launcherInner=$('launcherInner');
function tileArtwork(entry){
 const type=entry.shape;
 const path=side=>{
  if(type==='circle')return 'M50 2 A48 48 0 1 1 50 98 A48 48 0 1 1 50 2 Z';
  if(type==='triangle'||type==='hexagon'){
   const n=type==='triangle'?3:6,phase=type==='triangle'?-Math.PI/2+(side?Math.PI:0):0;
   return 'M'+roundedPolygon(n,phase,.24).map(([x,y])=>`${(50+x).toFixed(2)} ${(50+y).toFixed(2)}`).join(' L')+' Z';
  }
  const pts=[];for(let k=0;k<120;k++){const angle=k*2*Math.PI/120,dx=Math.cos(angle),dy=Math.sin(angle),d=roundedBoundary(dx,dy,19);pts.push(`${(50+dx*d).toFixed(2)} ${(50+dy*d).toFixed(2)}`)}return 'M'+pts.join(' L')+' Z';
 };
 return `<div class="tile-art" aria-hidden="true">${[0,1].map(side=>`<svg viewBox="0 0 100 100" ${type==='diamond'?'overflow="visible"':''}><path d="${path(side)}" ${type==='diamond'?'transform="rotate(45 50 50)"':''}/></svg>`).join('')}</div>`;
}
// Leaderboards use the selected catalog identity, independent of the run's world.
function currentGameIdentity(){const identity=GAME_CATALOG.find(entry=>entry.id===GAME.id);if(!identity)throw Error('Missing game identity');return identity;}
function setScoresIdentity(){
 const identity=currentGameIdentity(),art=$('scoresArt');
 $('scoresGameName').textContent=identity.name;
 for(const target of [game,viewport])identity.colors.forEach((color,i)=>target.style.setProperty(['--scores-dark','--scores-mid','--scores-light'][i],color));
 if(art.dataset.game!==identity.id){art.innerHTML=tileArtwork(identity);art.dataset.game=identity.id;}
}
for(const entry of GAME_CATALOG){const button=document.createElement('button');button.type='button';button.className='launcher-tile';button.dataset.game=entry.id;button.disabled=!entry.playable;button.setAttribute('aria-label',entry.playable?`Open ${entry.name}`:`${entry.name}, coming soon`);['dark','mid','light'].forEach((v,i)=>button.style.setProperty('--tile-'+v,entry.colors[i]));button.innerHTML=tileArtwork(entry)+`<span class="tile-symbol" aria-hidden="true">${entry.operator}</span><span class="arcade-title">${entry.name}<span style="color:#ffe17a">.</span></span><span class="tile-state">${entry.playable?'Play':'Coming soon'}</span>`;if(entry.playable){button.insertAdjacentHTML('beforeend',`<span class="tile-record" hidden><span class="record-name"></span><span class="record-score"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.2 1.6c.7 4.3-2.8 5.4-2.8 9 0 1.3.6 2.3 1.5 2.8-.1-2.6 2.2-3.9 3.3-5.6 2.8 2 5 4.8 5 8.1a7.2 7.2 0 0 1-14.4 0c0-4.8 3.4-8.9 7.4-14.3z"/></svg><span class="record-value"></span></span></span>`);button.addEventListener('click',()=>openGame(entry.id));}$('launcherGrid').append(button);}
function fitLauncher(){if(launcher.hidden)return;launcherInner.style.setProperty('--launcher-scale',Math.min(1,launcher.clientWidth/launcherInner.offsetWidth,launcher.clientHeight/launcherInner.offsetHeight));}
// Approved Window Expand: the mounted game travels from and to the selected tile.
let shellMotion=null;
const windowBackdrop=document.createElement('div');windowBackdrop.className='shell-window-backdrop';windowBackdrop.setAttribute('aria-hidden','true');viewport.prepend(windowBackdrop);
const reduceShell=matchMedia('(prefers-reduced-motion: reduce)');
const activeTile=()=>document.querySelector(`[data-game="${GAME.id}"]`);
function updateLauncher(){for(const config of Object.values(GAMES)){const tile=document.querySelector(`[data-game="${config.id}"]`),state=config.id===GAME.id?{savedRun,scores}:gameStates[config.id];tile.querySelector('.tile-state').textContent=state.savedRun?'Resume available':'Play';syncLauncherRecord(tile,state,config);}}
function settleShell(entering,focus){
 document.body.classList.remove('launcher-moving','shell-window-moving');
 document.body.classList.toggle('launcher-active',!entering);
 launcher.hidden=entering;launcher.inert=entering;viewport.inert=!entering;
 document.title=entering?GAME.name+' | Just Math.':'Just Math. by LonGanancial';
 if(!entering){fitLauncher();updateLauncher();}else{syncResume();scheduleFit();}
 if(focus)(entering?$('startButton'):activeTile()).focus({preventScroll:true});
}
function stopShellMotion(){shellMotion?.finish();}
function moveShell(entering,focus=true,animate=true){
 if(shellMotion)return;
 stopScreenMotion();
 if(!entering)updateLauncher();else syncResume();
 if(!animate||reduceShell.matches||typeof viewport.animate!=='function'){settleShell(entering,focus);return;}
 launcher.hidden=false;fitLauncher();
 document.body.classList.remove('launcher-active');document.body.classList.add('launcher-moving');
 launcher.inert=true;viewport.inert=true;
 fitGame();afterFit();
 const tile=activeTile(),r=logicalRect(tile);
 const ease='cubic-bezier(.18,.72,.22,1)';
  // Transform the actual fitted game, not a viewport-sized clipping mask.
  const g=logicalRect(game),style=getComputedStyle(game),base=style.transform;
  const dx=r.left+r.width/2-(g.left+g.width/2),dy=r.top+r.height/2-(g.top+g.height/2);
  const sx=r.width/g.width,sy=r.height/g.height;
  const tileRadius=(parseFloat(getComputedStyle(tile).borderTopLeftRadius)||14)*r.width/tile.offsetWidth;
  const startRadius=`${tileRadius*game.offsetWidth/r.width}px / ${tileRadius*game.offsetHeight/r.height}px`;
  const endRadius=style.borderRadius;
  windowBackdrop.style.background=getComputedStyle(viewport).background;
  document.body.classList.add('shell-window-moving');
  const timing={duration:entering?340:300,easing:ease,fill:'both',direction:entering?'normal':'reverse'};
  const panel=game.animate([
   {transform:`translate(${dx}px,${dy}px) ${base} scale(${sx},${sy})`,opacity:.15,borderRadius:startRadius},
   {transform:`translate(0px,0px) ${base} scale(1,1)`,opacity:1,borderRadius:endRadius}
  ],timing);
  const backdrop=windowBackdrop.animate([{opacity:0},{opacity:0,offset:.2},{opacity:1}],timing);
  const motion={finish(){if(shellMotion!==motion)return;shellMotion=null;settleShell(entering,focus);panel.cancel();backdrop.cancel();}};
  shellMotion=motion;panel.finished.then(motion.finish,motion.finish);

}
function switchGame(id){
 if(id===GAME.id)return;
 gameStates[GAME.id]={savedRun,learning,scores,storageOK};
 selectGame(id);({savedRun,learning,scores,storageOK}=gameStates[id]);
 if(GAME.id==='addition'){delete restartPanel.dataset.identity;restartPanel.style.removeProperty('--restart-dark');}
 else{restartPanel.dataset.identity=GAME.id;restartPanel.style.setProperty('--restart-dark',currentGameIdentity().colors[0]);}
 STORAGE=GAME.storagePrefix+'leaderboard.v1';RUN_KEY=GAME.storagePrefix+'run.v1';LEARN_KEY=GAME.storagePrefix+'learning.v1';
 round++;streak=0;question={a:3n,b:4n,options:[6n,7n,8n]};wrong=null;correct=null;locked=false;highlight=null;pendingQuestion=null;lastPractice=-Infinity;scorePage=1;
 resetSharePreview();setReview(false);selectEnvironment(GAME);lastFitSignature='';syncResume();renderBoard();fitGame();
}
function openGame(id){if(launcher.hidden||shellMotion)return;switchGame(id);recordGameNavigation();moveShell(true);}
function openAddition(){openGame('addition');}
function syncLauncherRecord(tile,state,config){const record=tile.querySelector('.tile-record'),leader=state.scores[0];record.hidden=!leader;if(leader){record.querySelector('.record-name').textContent='#1 '+leader.name;record.querySelector('.record-value').textContent=String(leader.score);record.dataset.long=String(leader.score).length>8?'true':'false';}tile.setAttribute('aria-label',`Open ${config.name}${state.savedRun?', resume available':''}${leader?`, local first place ${leader.name}, ${leader.score} streak`:''}`);}
function openLauncher(focus=true){if(screen!=='home'||shellMotion)return;recordLauncherNavigation();moveShell(false,focus,focus);}
window.addEventListener('resize',stopShellMotion);window.visualViewport?.addEventListener('resize',stopShellMotion);
reduceShell.addEventListener?.('change',stopShellMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopShellMotion();});
document.addEventListener('keydown',e=>{if(shellMotion){e.preventDefault();e.stopImmediatePropagation();}},true);
$('launcherBack').addEventListener('click',()=>openLauncher());window.addEventListener('resize',fitLauncher);window.visualViewport?.addEventListener('resize',fitLauncher);
document.addEventListener('keydown',e=>{if(settingsPanel.open||restartPanel.open)return;if(launcher.hidden&&screen==='home'&&e.key==='Escape'){e.preventDefault();openLauncher();}else if(!launcher.hidden&&e.key==='Enter'&&!e.target.closest('button,a')){e.preventDefault();openAddition();}},true);
// Refit the same mounted game after an orientation change; no gameplay reset.
function syncOrientation(){stopShellMotion();stopScreenMotion();lastFitSignature='';swipeStart=null;fitGame();afterFit();fitLauncher();}
shortLandscape.addEventListener?.('change',syncOrientation);
if(!shortLandscape.addEventListener)shortLandscape.addListener(syncOrientation);
openLauncher(false);
syncOrientation();

// Same-URL browser history records screens, never individual questions.

const historySession=Date.now().toString(36)+'-'+performance.now().toString(36);
const priorHistoryEntry=history.state?.justMath;
function historyPosition(entry){if(Number.isSafeInteger(entry?.position)&&entry.position>=0)return entry.position;let n=0;while(entry?.parent&&n<1000){n++;entry=entry.parent}return n;}
const initialHistoryPosition=historyPosition(priorHistoryEntry);
let historySerial=0,historyTraversal=0;
function historyEntry(view,parent=historyCurrent){return {session:historySession,id:++historySerial,position:parent?historyPosition(parent)+1:(historyCurrent?historyPosition(historyCurrent):initialHistoryPosition),view,game:GAME.id,generation:runGeneration[GAME.id],scorePage:view==='scores'?scorePage:undefined,parent};}
function skipHistory(delta){const token=++historyTraversal;historyPending=true;history.go(delta);setTimeout(()=>{if(historyTraversal===token)historyPending=false;},1000);}
function historyWrite(entry,replace=false){try{history[replace?'replaceState':'pushState']({justMath:entry},'');historyCurrent=entry;return true}catch{historyCurrent=null;historyReady=false;return false;}}
function historyPrevious(continuation=null){
 if(!historyReady||historyApplying||historyPending||!historyCurrent?.parent)return false;
 historyContinuation=continuation?{run:continuation,target:historyCurrent.parent.id}:null;historyPending=true;history.back();return true;
}
function historyReturn(view){
 if(!historyReady||historyApplying)return;
 const parent=historyCurrent?.parent;
 if(parent?.view===view&&(view==='launcher'||parent.game===GAME.id)){
  historyPending=true;historyCurrent=parent;history.back();
 }else historyWrite(historyEntry(view,historyCurrent?.parent||null),true);
}
function recordScreenNavigation(previous,next){
 if(!historyReady||historyApplying||previous===next)return;
 if(next==='home'&&(previous==='play'||previous==='over'||previous==='scores')){historyReturn('home');return;}
 if(next==='over'&&previous==='play'){historyWrite(historyEntry('over',historyCurrent?.parent||null),true);return;}
 if(next==='over'&&previous==='share'){historyReturn('over');return;}
 if(next==='play'&&previous==='over')historyWrite(historyEntry('home',historyCurrent?.parent||null),true);
 if(next==='scores'&&previous==='over'&&resultCommitted&&historyCurrent){historyCurrent.scoresAfter=true;if(!historyWrite(historyCurrent,true))return;}
 historyWrite(historyEntry(next));
}
function recordScorePage(){if(historyReady&&!historyApplying&&historyCurrent?.view==='scores'){historyCurrent.scorePage=scorePage;historyWrite(historyCurrent,true);}}
function recordGameNavigation(){if(historyReady&&!historyApplying)historyWrite(historyEntry('home'));}
function recordLauncherNavigation(){if(historyReady&&!historyApplying)historyReturn('launcher');}
function recordDialogNavigation(view){if(historyReady&&!historyApplying)historyWrite(historyEntry(view));}
function recordDialogClose(view){if((view==='settings'&&settingsPanel.open)||(view==='restart'&&restartPanel.open))return;if(historyReady&&!historyApplying&&!historyPending&&historyCurrent?.view===view)historyReturn(historyCurrent.parent?.view||'launcher');}
// Ignore extra UI input while an in-app Back traversal is pending.
document.addEventListener('click',e=>{if(historyPending){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener('keydown',e=>{if(historyPending){e.preventDefault();e.stopImmediatePropagation();}},true);
function applyHistory(entry){
 historyApplying=true;
 try{
  stopShellMotion();stopScreenMotion();
  if(settingsPanel.open)settingsPanel.close();
  if(restartPanel.open)restartPanel.close();
  let view=entry?.view||'launcher',id=entry?.game;
  if(!GAMES[id])view='launcher';
  if(view==='play'&&(entry.generation!==runGeneration[id]||!(id===GAME.id?savedRun:gameStates[id].savedRun)))view='home';
  if((view==='over'||view==='share')&&(id!==GAME.id||wrong===null||entry.generation!==runGeneration[id]))view='home';
  if(view==='settings'||view==='restart'){
   const dialog=view,parent=entry.parent;
   if(!parent){view='launcher';}else{applyHistory(parent);if(dialog==='settings'&&!settingsPanel.open){settingsPanel.showModal();settingsToggle.setAttribute('aria-expanded','true');}else if(dialog==='restart'&&savedRun?.streak>0&&!restartPanel.open)restartPanel.showModal();return;}
  }
  if(view==='launcher'){
   if(screen==='play'&&wrong===null)pauseGame();else if(screen!=='home')showHome();
   stopScreenMotion();if(!launcher.hidden){}else openLauncher();
  }else{
   if(id!==GAME.id){if(screen==='play'&&wrong===null)pauseGame();else if(screen!=='home')showHome();stopScreenMotion();switchGame(id);}
   if(!launcher.hidden){if(screen!=='home')showHome();stopScreenMotion();moveShell(true);stopShellMotion();}
   if(view==='home'){
    if(screen==='play'&&wrong===null)pauseGame();else if(screen!=='home')showHome(screen==='scores');
   }else if(view==='play'){
    if(screen!=='play'){if(screen!=='home')showHome();stopScreenMotion();startGame();}
   }else if(view==='scores'){
    if(screen==='play'&&wrong===null)pauseGame();
    if(screen!=='scores')showScores();
    if(Number.isInteger(entry.scorePage)&&scorePage!==entry.scorePage){scorePage=Math.max(1,entry.scorePage);renderBoard();}
   }else if(view==='over'){
    if(screen==='share')closeSharePreview();else if(screen!=='over')showScreen('over',()=>{syncInitials();$('overTitle').focus({preventScroll:true})});
   }else if(view==='share'){
    if(screen!=='over')showScreen('over');stopScreenMotion();openSharePreview({currentTarget:$('shareButton')});
   }
  }
  if(view!==entry?.view){const fixed=historyEntry(view,entry?.parent||null);historyWrite(fixed,true);}
 }finally{historyApplying=false;}
}
window.addEventListener('popstate',event=>{
 historyTraversal++;historyPending=false;
 const entry=event.state?.justMath;
 if(entry&&entry.session!==historySession){
  historyContinuation=null;
  // A refresh starts at the launcher. Skip obsolete entries on Back and
  // reject stale Forward entries without manufacturing new history.
  if(historyPosition(entry)<historyPosition(historyCurrent))skipHistory(-(historyPosition(entry)+1));
  else skipHistory(-1);
  return;
 }
 if(!entry){historyContinuation=null;historyCurrent=null;applyHistory(null);return;}
 const previousEntry=historyCurrent;historyCurrent=entry;
 // A completed or replaced run, including a dialog opened over it, must
 // never be revived by Forward or create a duplicate home entry.
 const valid=e=>{
  if(!e||!GAMES[e.game])return false;
  if(e.view==='play')return e.generation===runGeneration[e.game]&&Boolean(e.game===GAME.id?savedRun:gameStates[e.game]?.savedRun);
  if(e.view==='over'||e.view==='share')return e.game===GAME.id&&wrong!==null&&e.generation===runGeneration[e.game]&&e.generation>consumedGeneration[e.game];
  if((e.view==='settings'||e.view==='restart')&&e.parent)return valid(e.parent);
  return true;
 };
 if(!valid(entry)&&entry.parent){
  historyContinuation=null;historyPending=true;
  // A submitted result has a known scores entry immediately after it.
  // Forward skips to that entry; other invalid states return to their parent.
  if(entry.view==='over'&&entry.generation<=consumedGeneration[entry.game]&&historyPosition(entry)>historyPosition(previousEntry)&&entry.scoresAfter===true)history.forward();
  else history.back();
  return;
 }
 applyHistory(entry);const continuation=historyContinuation;historyContinuation=null;if(continuation&&entry.id===continuation.target)continuation.run();
});
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return;
 historyTraversal++;historyPending=false;historyContinuation=null;
 const entry=history.state?.justMath;
 if(entry?.session===historySession){historyCurrent=entry;applyHistory(entry);}
});
historyReady=historyWrite(historyEntry('launcher',null),true);


