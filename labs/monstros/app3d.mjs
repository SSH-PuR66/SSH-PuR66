import {VEHICLES,STEP_SECONDS,MAX_TICKS,createMatch,stepMatch,exportReplay,replayRecord} from './model.mjs';
import {createScene} from './scene3d.mjs';
import {createAudio} from './audio3d.mjs';
import {createControls} from './input3d.mjs';
import {createPlayMatch,stepPlayMatch,exportPlayReplay,replayPlayRecord} from './play-model.mjs';

const $=selector=>document.querySelector(selector),canvas=$('#arena');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(new URLSearchParams(location.search).get('embed')==='1')document.body.classList.add('embedded');
let state=createPlayMatch().state,running=false,lastTime=0,accumulator=0,lastEventTick=-1,scene=null,inView=true,frame=0,lastPaint=0,renderFrames=0,frameWindow=0;
let garageView=true,mode='drive',paintPlan=null;
let lastPlanState=null,lastPlanWidth=0;
function paint(options){
  if(scene){scene.update(state,options);return;}
  if(paintPlan&&(lastPlanState!==state||lastPlanWidth!==canvas.clientWidth)){
    paintPlan(state);
    lastPlanState=state;lastPlanWidth=canvas.clientWidth;
  }
}
const audio=createAudio();let soundEnabled=false;
const controls=createControls({canvas,root:$('#arena-wrap'),isActive:()=>mode==='drive'&&!garageView,onPause:()=>toggle(),onRestart:()=>reset(!series.recorded),onFocusLoss:()=>{if(running)pause('Paused when focus left the game. Resume to drive.');}});
const names={cinder:'Armored pickup study',vanta:'Enclosed heavy-truck study',chalk:'Utility-truck study'};
function notice(text,error=false){$('#notice').textContent=text;$('#notice').classList.toggle('error',error);}
import {newSeries,recordRound,nextRound,nextSeed} from './series.mjs';
const root=$('#arena-wrap'), options=$('#options'), seriesGoal=()=>Number($('#series').value);
let series=newSeries(), priorHealth=null;
const showScore=(index)=>{
 const n=series.wins[index];
 return '●'.repeat(n)+'○'.repeat(series.target-n);
};
function labels(){
 const human=mode==='drive', done=state.status==='finished', active=!garageView;
 const phase=garageView?'garage':done?'finished':running?'playing':state.tick?'paused':'ready';
 const view=garageView?'garage':mode;
 if(root.dataset.phase!==phase)root.dataset.phase=phase;
 if(root.dataset.view!==view)root.dataset.view=view;
 $('#play').textContent=running?'Pause':done?'Replay':human?'Drive':'Watch duel';
 $('#play').setAttribute('aria-pressed',String(running));
 $('#mode-label').textContent=garageView?'Garage':done?'Finished':running?(human?'Live':'Watching'):state.tick?'Paused':'Ready';
 $('#quick-play').textContent=done?'Replay':'Resume';
 $('#quick-play').setAttribute('aria-pressed',String(running));
 $('#standby').hidden=phase!=='paused'&&!(done&&!human&&active);
 $('#pause-note').textContent=done?'Final result':human?'Los Cobres  /  Round '+series.round:'Replay booth';
 $('#resume-title').textContent=done?(state.winner===null?'Draw':state.vehicles[state.winner].name+' wins'):'Paused';
 $('#step').disabled=garageView||running||done;
 $('#scene-start').hidden=phase!=='ready'||!human;
 $('#scene-start').textContent='Enter the yard  ›';
 $('#arena-state').textContent=phase;
 $('#drive-hud').hidden=phase!=='playing'||!human;
 $('#combat').hidden=!active||!['playing','paused'].includes(phase);
 $('#touch-controls').hidden=phase!=='playing'||!human||!$('#touch-toggle').checked;
 $('#round-result').hidden=garageView||!human||!done;
 $('#speed').disabled=human;$('#play').disabled=garageView;$('#download').disabled=garageView;
 $('#drive-pause').textContent=running?'Pause':'Resume';
 $('#camera').disabled=!scene||garageView||(human&&(running||!state.tick));
 $('#quality').disabled=$('#lighting').disabled=!scene;
 $('#instructions').textContent=human?($('#touch-toggle').checked?'Hold arrows to drive. Hold FIRE to shoot.':'W S drive   /   A D turn   /   Space fire   /   Shift boost   /   P pause'):'Watching  /  Both trucks on autopilot';
 $('#garage-tag').hidden=!garageView;
 $('#unit-no').textContent=String($('#garage-vehicle').selectedIndex+1);
 $('#unit-name').textContent=VEHICLES[$('#garage-vehicle').value].name;
 scene?.setPlaying(running&&human&&active);
}
function setView(view,{selectGarage=true}={}){
 const next=view===false?mode:view;
 const garage=next==='garage';
 const oldMode=mode;
 if(!scene&&garage)return;
 if(garage&&selectGarage)$('#garage-vehicle').value=state.vehicles[0].type;
 if(selectGarage&&garageView&&next==='drive')$('#pairing').selectedIndex=$('#garage-vehicle').selectedIndex;
 if(next===mode&&!garage&&!garageView&&selectGarage&&running)return;
 if(!garage)mode=next;
 garageView=garage;pause();
 root.classList.toggle('garage-view',garage);
 $('#garage-controls').hidden=!garage;
 for(const b of document.querySelectorAll('[data-scene-view]'))b.setAttribute('aria-pressed',String(b.dataset.sceneView===next));
 scene?.setGarage(garage?$('#garage-vehicle').value:null,1-Number($('#damage').value)/100);
 if(oldMode!==mode||state.pairing!==$('#pairing').value)reset();
 if(!garage){
   $('#camera').value=mode==='drive'?'driver':'action';
   scene?.setCamera(mode==='drive'&&!state.tick?'poster':$('#camera').value);
 }
 notice(garage?'Drag to rotate the truck. Change the wear slider to inspect its condition.':mode==='drive'?'Choose your truck, then enter the yard.':'Watch both crews drive. Change cameras in settings.');
 renderUI();paint({reduced:reduced.matches});
}
function combatUI(){
 const human=state.vehicles[0],enemy=state.vehicles[1];
 if(mode==='drive'&&state.status==='finished')series=recordRound(series,state.winner);
 $('#left-wins').textContent=mode==='drive'?showScore(0):'';
 $('#right-wins').textContent=mode==='drive'?showScore(1):'';
 $('#round-time').textContent=String(Math.ceil((MAX_TICKS-state.tick)*STEP_SECONDS)).padStart(2,'0');
 $('#round-number').textContent=mode==='drive'?'Round '+series.round:'Watch';
 $('#pick-index').textContent='0'+($('#pairing').selectedIndex+1)+' / 03';
 $('#pick-name').textContent=human.name;
 $('#opponent').textContent=enemy.name;
 for(const [i,v] of state.vehicles.entries()){
   const side=i?'right':'left',el=$('#'+side+'-life');
   el.style.transform='scaleX('+(v.shield/VEHICLES[v.type].shield)+')';
   $('#'+side+'-label').textContent=v.name+'  /  '+v.shield;
   if(running&&priorHealth&&v.shield<priorHealth[i]){
     const impact=$('#impact'),loss=priorHealth[i]-v.shield;
     impact.textContent=i?'−'+loss+'   /   '+v.name:'Hull −'+loss;
     impact.classList.toggle('damage',!i);
     impact.getAnimations().forEach(a=>a.cancel());
     impact.animate([{opacity:1,transform:'translate(-50%,0)'},{opacity:0,transform:'translate(-50%,'+(reduced.matches?'0':'-22px')+')'}],{duration:800});
     if(!reduced.matches&&!i)$('#impulse').animate([{opacity:.68},{opacity:0}],{duration:360});
   }
 }
 priorHealth=[human.shield,enemy.shield];
 $('#round-line').textContent='Los Cobres '+series.wins[0]+'   /   '+series.wins[1]+' Las Ánimas';
 $('#round-title').textContent=state.winner===null?'Round drawn':state.winner===0?(series.done?'The yard is yours':'Round won'):(series.done?'Las Ánimas win':'Round lost');
 $('#play-again').textContent=series.done?'Rematch':state.winner===null?'Replay tied round':'Next round';
 $('#round-detail').textContent=(state.tick*STEP_SECONDS).toFixed(1)+'s · '+state.hits+' impacts · '+human.shield+' hull remaining';
}
function pause(message){running=false;lastTime=0;accumulator=0;controls.release();audio.quiet();labels();if(message)notice(message);}
function advance(){state=mode==='drive'?stepPlayMatch(state,controls.snapshot($('#aim-assist').checked)):stepMatch(state);}
function renderUI(){
  $('#tick').textContent=`TICK ${String(state.tick).padStart(4,'0')} / ${MAX_TICKS}`;
  $('#clock').textContent=(state.tick*STEP_SECONDS).toFixed(2).padStart(5,'0')+'s';labels();
  for(const vehicle of state.vehicles){
    const card=$(`#vehicle-${vehicle.id}`),spec=VEHICLES[vehicle.type];card.style.setProperty('--vehicle-color',spec.color);card.style.borderColor=spec.color;
    card.querySelector('h3').textContent=spec.name;card.querySelector('.shield strong').textContent=`${vehicle.shield} / ${spec.shield}`;
    const meter=card.querySelector('meter');meter.max=spec.shield;meter.value=vehicle.shield;meter.textContent=String(vehicle.shield);meter.setAttribute('aria-label',spec.name+' hull integrity');
    card.querySelector('.vehicle-type').textContent=names[vehicle.type];card.querySelector('.eyebrow').textContent=`0${vehicle.id+1} / ${names[vehicle.type].toUpperCase()}`;
    $(`#camera option[value="${vehicle.id?'vanta':'cinder'}"]`).textContent='Follow '+spec.name;
  }
  $('#shots').textContent=state.shots;$('#hits').textContent=state.hits;$('#result').textContent=state.status==='finished'?(state.winner===null?'DRAW':state.vehicles[state.winner].name.toUpperCase()+' WINS'):state.tick?'ROUND IN PROGRESS':'MATCH READY';
  const human=state.vehicles[0],enemy=state.vehicles[1];
  $('#drive-speed').textContent=String(Math.round(Math.abs(human.speed||0)));$('#drive-gear').textContent=(human.speed||0)<-1?'REV':(human.speed||0)>1?'FWD':'IDLE';
  $('#drive-hull').textContent=human.shield;$('#boost-value').textContent=Math.round(human.boost??100)+'%';$('#boost-fill').style.width=(human.boost??100)+'%';
  $('#aim-state').textContent=$('#aim-assist').checked?'AIM ASSIST':'Q / E — AIM';
  $('#map-player').setAttribute('transform',`translate(${human.x/10} ${human.y/10}) rotate(${(human.heading||0)*180/Math.PI})`);
  $('#map-rival').setAttribute('cx',enemy.x/10);$('#map-rival').setAttribute('cy',enemy.y/10);
  canvas.dataset.playerX=human.x.toFixed(2);canvas.dataset.playerY=human.y.toFixed(2);canvas.dataset.playerHeading=String(human.heading??0);canvas.dataset.playerSpeed=String(human.speed??0);canvas.dataset.shots=String(state.shots);canvas.dataset.mode=mode;canvas.dataset.tick=String(state.tick);
  combatUI();
  if(state.events.at(-1)?.tick!==lastEventTick){
    lastEventTick=state.events.at(-1)?.tick;const list=$('#events');list.replaceChildren();
    for(const event of state.events.slice(-8).reverse()){
      const item=document.createElement('li');for(const value of [String(event.tick).padStart(4,'0'),event.type,event.message.replaceAll('shield','hull')]){const span=document.createElement('span');span.textContent=value;item.append(span);}list.append(item);
    }
  }
}
function reset(keepSeries=false){
  pause();const raw=$('#seed').value.trim();
  if(!/^\d{1,10}$/.test(raw)){notice('Enter a whole-number seed between 0 and 4,294,967,295.',true);return false;}
  const result=(mode==='drive'?createPlayMatch:createMatch)({seed:Number(raw),pairing:$('#pairing').value});
  if(!result.ok){notice(result.error,true);return false;}
  state=result.state;lastEventTick=-1;priorHealth=null;
  if(keepSeries!==true)series=newSeries(seriesGoal());
  if(mode==='drive'&&!garageView)scene?.setCamera('poster');
  renderUI();paint({reduced:reduced.matches});
  notice(mode==='drive'?'Ready. W/S drive, A/D steer, Space fire, Shift boost, X brake, P pause.':'Ready to watch the seeded duel.');return true;
}
function start(){
  if(garageView){const type=$('#garage-vehicle').value;$('#pairing').value={cinder:'cinder-vanta',vanta:'vanta-chalk',chalk:'chalk-cinder'}[type];setView('drive');}
  const raw=$('#seed').value.trim();
  if(!/^\d{1,10}$/.test(raw)||Number(raw)!==state.seed||$('#pairing').value!==state.pairing){if(!reset())return;}
  if(state.status==='finished'&&!reset())return;
  if(mode==='drive'){$('#camera').value='driver';scene?.setCamera('driver');}
  running=true;lastTime=0;accumulator=0;labels();canvas.focus({preventScroll:true});notice(mode==='drive'?'You control the first truck. W/S drive · A/D steer · Space fire · Shift boost · X brake · P pause.':'Watching the duel. Change camera, pause to inspect damage, or export the replay.');
}
function toggle(){if(running)pause('Round paused.');else start();}
function loop(now){
  frame=requestAnimationFrame(loop);
  if(document.hidden||!inView){lastTime=0;return;}
  const delta=lastTime?Math.min((now-lastTime)/1000,.1):0;lastTime=now;
  if(running){
    accumulator+=delta*(mode==='drive'?1:Number($('#speed').value));
    let changed=false;
    while(accumulator>=STEP_SECONDS&&state.status!=='finished'){advance();accumulator-=STEP_SECONDS;changed=true;}
    if(changed)renderUI();
    if(state.status==='finished'){pause();notice(`${state.winner===null?'Draw':state.vehicles[state.winner].name+' wins'}. Game outcome recorded; export the replay to verify it.`);}
  }
  const interval=$('#quality').value==='low'||!running?31:14;
  if(now-lastPaint>=interval){paint({running,alpha:running?accumulator/STEP_SECONDS:1,delta:Math.min((now-lastPaint)/1000,.1),reduced:reduced.matches});audio.update(state,running&&!garageView);lastPaint=now;renderFrames++;if(now-frameWindow>2000){canvas.dataset.fps=String(Math.round(renderFrames*1000/(now-frameWindow)));renderFrames=0;frameWindow=now;}}
}
$('#play').addEventListener('click',toggle);$('#scene-start').addEventListener('click',start);
$('#quick-play').addEventListener('click',toggle);
window.addEventListener('blur',()=>{if(running)pause('Paused when the game lost focus.')});
$('#drive-pause').addEventListener('click',toggle);
$('#step').addEventListener('click',()=>{if(running||state.status==='finished')return;if(state.tick===0&&mode==='drive')scene?.setCamera('driver');advance();renderUI();paint({reduced:reduced.matches});notice(`Tick ${state.tick}. Scene paused for inspection.`);});
$('#reset').addEventListener('click',reset);$('#pairing').addEventListener('change',reset);$('#seed').addEventListener('change',reset);
$('#new-seed').addEventListener('click',()=>{const values=new Uint32Array(1);crypto.getRandomValues(values);$('#seed').value=String(values[0]);reset();});
$('#camera').addEventListener('change',()=>scene?.setCamera($('#camera').value));
canvas.addEventListener('camera-mode-change',event=>{$('#camera').value=event.detail;});
$('#quality').addEventListener('change',()=>scene?.setQuality($('#quality').value));
$('#lighting').addEventListener('change',()=>scene?.setLighting($('#lighting').value));
$('#sound').addEventListener('click',async()=>{try{soundEnabled=await audio.setEnabled(!soundEnabled);$('#sound').textContent=soundEnabled?'Sound on':'Sound off';$('#sound').setAttribute('aria-pressed',String(soundEnabled));}catch{notice('Sound is unavailable in this browser. Visual playback is ready.',true);}});
for(const button of document.querySelectorAll('[data-scene-view]'))button.addEventListener('click',()=>setView(button.dataset.sceneView));
$('#touch-toggle').addEventListener('change',labels);$('#aim-assist').addEventListener('change',renderUI);
$('#play-again').addEventListener('click',()=>{
 const wasDone=series.done;
 series=nextRound(series);
 $('#seed').value=String(nextSeed(state.seed));
 if(reset(true)){
   if(!wasDone&&scene){
     $('#lighting').selectedIndex=(series.round-1)%3;
     scene.setLighting($('#lighting').value);
   }
   start();
 }
});
function cycle(dir){
 const select=$('#pairing');
 select.selectedIndex=(select.selectedIndex+dir+select.length)%select.length;
 reset();
}
$('#back-car').onclick=()=>cycle(-1);
$('#next-car').onclick=()=>cycle(1);
$('#watch-go').onclick=start;
$('#again').onclick=()=>reset(true);
$('#back-grid').onclick=()=>reset();
$('#series').onchange=()=>reset();
$('#help').onclick=()=>{
 if(running)pause('Paused while settings are open.');
 options.showModal();
};
$('#close-options').onclick=$('#done').onclick=()=>options.close();
$('#arena-wrap').addEventListener('keydown',e=>{
 if(e.code==='Escape'&&running&&!options.open)pause('Paused.');
});
window.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||options.open||e.target.matches('select,button,input,a,summary'))return;
 if(root.dataset.phase==='ready'){
    if(e.code==='Enter'){e.preventDefault();start()}
    if(mode==='drive'&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();cycle(e.code==='ArrowLeft'?-1:1)}
 }
});
canvas.addEventListener('pointerdown',()=>{if(running)canvas.focus({preventScroll:true})});
root.addEventListener('click',e=>{
 if(running&&mode==='drive'&&e.target.closest('#sound,#fullscreen'))canvas.focus({preventScroll:true});
});

$('#garage-vehicle').addEventListener('change',()=>{scene?.setGarage($('#garage-vehicle').value,1-Number($('#damage').value)/100);labels();});
$('#damage').addEventListener('input',()=>{const value=Number($('#damage').value);$('#damage-value').textContent=value+'%';scene?.setDamage(1-value/100);labels();});
function closeExpanded(){ $('#arena-wrap').classList.remove('expanded');document.body.classList.remove('scene-expanded');$('#fullscreen').textContent='⛶';scene?.resize(); }
$('#fullscreen').addEventListener('click',async()=>{
  if($('#arena-wrap').classList.contains('expanded')){closeExpanded();return;}
  try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#arena-wrap').requestFullscreen();}catch{$('#arena-wrap').classList.add('expanded');document.body.classList.add('scene-expanded');$('#fullscreen').textContent='×';scene?.resize();}
});
document.addEventListener('fullscreenchange',()=>{$('#fullscreen').textContent=document.fullscreenElement?'×':'⛶';});
document.addEventListener('keydown',event=>{if(event.code==='Escape'&&$('#arena-wrap').classList.contains('expanded'))closeExpanded();});
canvas.addEventListener('keydown',event=>{if(mode==='drive'&&!garageView)return;if(event.code==='Space'){event.preventDefault();toggle();}if(event.code==='ArrowRight'){event.preventDefault();$('#step').click();}if(event.code==='KeyR')reset();});
$('#download').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(mode==='drive'?exportPlayReplay(state):exportReplay(state),null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`monstros-${state.seed}-tick-${state.tick}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notice(`Replay exported at tick ${state.tick}.`);
});
$('#import').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';if(!file)return;pause();
  if(file.size>262144){notice('Replay files are limited to 256 KiB.',true);return;}
  try{const record=JSON.parse(await file.text()),watch=record.schema==='monstros-replay/v1';const result=(watch?replayRecord:replayPlayRecord)(record);if(!result.ok){notice(result.error,true);return;}mode=watch?'watch':'drive';state=result.state;priorHealth=null;series=newSeries(seriesGoal());$('#seed').value=state.seed;$('#pairing').value=state.pairing;lastEventTick=-1;setView(false,{selectGarage:false});notice(`Replay verified: ${state.tick} deterministic steps and the saved event history match.`);}catch{notice('This file is not a supported replay JSON document.',true);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause('Paused while the page is hidden.');});
reduced.addEventListener('change',()=>{if(reduced.matches&&running)pause('Reduced motion enabled. Use Step to inspect the scene.');});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause('The graphics context was interrupted. Waiting for the browser to restore it.');});
canvas.addEventListener('webglcontextrestored',()=>{scene?.resize();notice('Graphics restored. Resume the duel when ready.');});
const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(!inView&&running)pause('Paused while the arena is off screen.');},{rootMargin:'160px'});observer.observe(canvas);
try{
  // The software view uses the same match, inputs and replay as the 3D camera.
  if(!new URLSearchParams(location.search).has('plan')&&canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})){
    try {scene=createScene(canvas);} catch(error){console.warn('3D renderer unavailable:',error);}
  }
  if(!scene){
    const {createPlanRenderer}=await import('./plan-view.mjs');
    const surface=document.createElement('canvas');
    surface.className='yard-surface';surface.setAttribute('aria-hidden','true');
    canvas.after(surface);
    paintPlan=createPlanRenderer(surface);
    if(!paintPlan)throw new Error('No canvas renderer');
    $('#arena-wrap').classList.add('yard-view');
    canvas.dataset.renderer='canvas-2d';canvas.dataset.view='yard';
    canvas.setAttribute('aria-label','Overhead view of the fictional vehicle yard. The match controls and event log are available below.');
    $('.arena-overlay span').textContent='Yard view';
    $('.arena-bottom span:last-child').textContent='2D';
  }
  $('#poster').setAttribute('hidden','');
  for(const element of document.querySelectorAll('.arena-section button,.arena-section input,.arena-section select'))element.disabled=false;
  const resize=new ResizeObserver(()=>{scene?.resize();lastPlanWidth=-1;paint({reduced:reduced.matches});});resize.observe($('#arena-frame'));
  $('#touch-toggle').checked=matchMedia('(pointer: coarse)').matches||innerWidth<700;
  reset();frame=requestAnimationFrame(loop);
  const params=new URLSearchParams(location.search);setView(params.has('duel')?'watch':params.has('garage')&&scene?'garage':'drive',{selectGarage:false});
  if(!scene){
    $('[data-scene-view="garage"]').disabled=true;
    notice('WebGL is unavailable here. Drive or watch the same round from the overhead view.');
  }else if(garageView)notice('Drag the truck to turn it. Use the wheel or pinch to zoom.');
  window.addEventListener('pagehide',event=>{pause();cancelAnimationFrame(frame);if(!event.persisted){observer.disconnect();resize.disconnect();scene?.dispose();audio.dispose();controls.dispose();}});
  window.addEventListener('pageshow',event=>{if(event.persisted){lastTime=0;scene?.resize();frame=requestAnimationFrame(loop);}});
}catch(error){
  for(const element of document.querySelectorAll('.arena-section button,.arena-section input,.arena-section select'))element.disabled=true;
  $('#scene-start').hidden=true;$('#poster').removeAttribute('hidden');$('#mode-label').textContent='Still image';
  notice('Graphics are unavailable in this browser. The photograph, source records and game rules are below.',true);
  console.warn('Arena renderer unavailable:',error);
}
