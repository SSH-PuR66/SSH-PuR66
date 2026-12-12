import {createPlanRenderer,materials} from './plan-view.mjs';
import {VEHICLES,STEP_SECONDS,MAX_TICKS,createMatch,stepMatch,exportReplay,replayRecord} from './model.mjs';

const $=selector=>document.querySelector(selector);
const canvas=$('#arena'),paint=createPlanRenderer(canvas);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const embedded=new URLSearchParams(location.search).get('embed')==='1';
if(embedded)document.body.classList.add('embedded');
let state=createMatch().state,running=false,frame=0,lastTime=0,accumulator=0,lastEventTick=-1;

function notice(text,error=false){$('#notice').textContent=text;$('#notice').classList.toggle('error',error);}
function labelArena(){
  $('#arena-state').textContent=state.status==='finished'?'ROUND COMPLETE':running?'MATCH IN PROGRESS':state.tick?'PAUSED / STATE RETAINED':'READY / RUN THE DUEL';
}
function labelControls(){
  $('#play').textContent=running?'Pause duel Ⅱ':state.status==='finished'?'Replay duel ↺':'Run duel ▶';
  $('#play').setAttribute('aria-pressed',String(running));
  $('#mode-label').textContent=running?'LOCAL / RUNNING':'LOCAL / PAUSED';
  $('#step').disabled=running||state.status==='finished';
  labelArena();
}
function pause(message){running=false;cancelAnimationFrame(frame);lastTime=0;accumulator=0;labelControls();if(message)notice(message);}
function reset(){
  pause();
  const raw=$('#seed').value.trim();
  if(!/^\d{1,10}$/.test(raw)){notice('Enter a whole-number seed between 0 and 4,294,967,295.',true);return false;}
  const result=createMatch({seed:Number(raw),pairing:$('#pairing').value});
  if(!result.ok){notice(result.error,true);return false;}
  pause();state=result.state;lastEventTick=-1;labelControls();render();
  notice(reduced.matches?'Reduced motion is enabled. Step through the match, or explicitly choose Run duel.':'Ready. Run the duel or inspect one simulation step at a time.');
  return true;
}
function start(){
  const raw=$('#seed').value.trim();
  if(!/^\d{1,10}$/.test(raw)||Number(raw)!==state.seed||$('#pairing').value!==state.pairing){if(!reset())return;}
  if(state.status==='finished'&&!reset())return;
  running=true;lastTime=0;accumulator=0;labelControls();notice('Running a local fictional match. Pause at any time; export preserves the current state.');
  frame=requestAnimationFrame(loop);
}
function toggle(){if(running)pause('Paused. The seed, event history, and simulation state are retained.');else start();}
function loop(now){
  if(!running)return;
  if(lastTime)accumulator+=Math.min((now-lastTime)/1000,0.1)*Number($('#speed').value);
  lastTime=now;
  while(accumulator>=STEP_SECONDS&&state.status!=='finished'){state=stepMatch(state);accumulator-=STEP_SECONDS;}
  render();
  if(state.status==='finished'){pause();notice(`${winnerText()} ${state.reason}. Export the replay to inspect or verify the result.`);return;}
  frame=requestAnimationFrame(loop);
}
function winnerText(){return state.winner===null?'The round is a draw.':`${state.vehicles[state.winner].name} wins this fictional round.`;}
function render(){
  paint(state);$('#tick').textContent=`TICK ${String(state.tick).padStart(4,'0')} / ${MAX_TICKS}`;
  $('#clock').textContent=(state.tick*STEP_SECONDS).toFixed(2).padStart(5,'0')+'s';
  labelArena();
  for(const vehicle of state.vehicles){
    const card=$(`#vehicle-${vehicle.id}`),spec=VEHICLES[vehicle.type];card.style.setProperty('--vehicle-color',spec.color);card.style.borderColor=spec.color;
    card.querySelector('h3').textContent=spec.name;card.querySelector('.shield strong').textContent=`${vehicle.shield} / ${spec.shield}`;
    const meter=card.querySelector('meter');meter.max=spec.shield;meter.value=vehicle.shield;meter.textContent=String(vehicle.shield);meter.setAttribute('aria-label',spec.name+' shield');
    card.querySelector('.vehicle-type').textContent=materials[vehicle.type].label;
    const study={cinder:'PICKUP STUDY',vanta:'HEAVY TRUCK STUDY',chalk:'UTILITY TRUCK STUDY'}[vehicle.type];
    card.querySelector('.eyebrow').textContent=`${String(vehicle.id+1).padStart(2,'0')} / ${study}`;
  }
  $('#shots').textContent=String(state.shots);$('#hits').textContent=String(state.hits);
  $('#result').textContent=state.status==='finished'?(state.winner===null?'DRAW':state.vehicles[state.winner].name.toUpperCase()+' WINS'):state.tick?'ROUND IN PROGRESS':'MATCH READY';
  const latest=state.events.at(-1)?.tick;
  if(latest!==lastEventTick){
    lastEventTick=latest;const list=$('#events');list.replaceChildren();
    for(const event of state.events.slice(-8).reverse()){
      const item=document.createElement('li');for(const value of [String(event.tick).padStart(4,'0'),event.type,event.message]){const span=document.createElement('span');span.textContent=value;item.append(span);}list.append(item);
    }
  }
}
$('#play').addEventListener('click',toggle);
$('#step').addEventListener('click',()=>{if(running||state.status==='finished')return;state=stepMatch(state);render();labelControls();notice(state.status==='finished'?winnerText():`Advanced to tick ${state.tick}. No animation is running.`);});
$('#reset').addEventListener('click',reset);
$('#pairing').addEventListener('change',reset);
$('#seed').addEventListener('change',reset);
$('#new-seed').addEventListener('click',()=>{const values=new Uint32Array(1);crypto.getRandomValues(values);$('#seed').value=String(values[0]);reset();});
canvas.addEventListener('keydown',event=>{if(event.code==='Space'){event.preventDefault();toggle();}if(event.code==='ArrowRight'){event.preventDefault();$('#step').click();}if(event.code==='KeyR'){event.preventDefault();reset();}});
$('#download').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(exportReplay(state),null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`monstros-${state.seed}-tick-${state.tick}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  notice(`Replay exported at tick ${state.tick}. Import it to recompute and verify the recorded result.`);
});
$('#import').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  pause();if(file.size>262144){notice('Replay files are limited to 256 KiB.',true);return;}
  try{
    const result=replayRecord(JSON.parse(await file.text()));if(!result.ok){notice(result.error,true);return;}
    state=result.state;$('#seed').value=String(state.seed);$('#pairing').value=state.pairing;lastEventTick=-1;render();labelControls();notice(`Replay verified: ${state.tick} deterministic steps and the saved event history match.`);
  }catch{notice('This file is not a supported replay JSON document.',true);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause('Paused because the page became hidden. Resume when ready.');});
reduced.addEventListener('change',()=>{if(reduced.matches&&running)pause('Reduced motion enabled. Continue with individual steps or explicitly resume.');});
window.addEventListener('resize',()=>{if(!running)render();});
if(paint){
  for(const element of document.querySelectorAll('button,input,select'))element.disabled=false;
  // SVG elements do not reflect HTMLElement.hidden into an attribute.
  $('#poster').setAttribute('hidden','');reset();
}else notice('Canvas is unavailable in this browser. The source and rules remain accessible.',true);
