const $=id=>document.getElementById(id),frame=$('frame');
const games=[['Horse','races/horse.html'],['Wave Rider','wave/index.html'],['Subway','races/subway.html'],['Dirt Track','dirt/index.html'],['Star Defender','invaders/index.html'],['Dragon Quest','dragon/index.html'],['Ping-Pong','pong/index.html'],['Seed','seed/index.html'],['Castle','castle/index.html'],['Car Shop','hangar/index.html']];
const sizes=[['desktop',1100,780],['phone',390,760],['ipad',1024,650],['landscape',844,390]];
$('game').innerHTML=games.map(([name,path])=>'<option value="'+path+'">'+name+'</option>').join('');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let loadId=0,batchRunning=false,batchStop=false;
function status(text,ok=true){$('status').textContent=text;$('status').className=ok?'good':'bad';}
function isVisible(el){if(!el||el.hidden||!el.getClientRects().length)return false;for(let n=el;n;n=n.parentElement){const s=frame.contentWindow.getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden')return false;}return true;}
function rect(el){if(!el)return null;const r=el.getBoundingClientRect();return {x:+r.x.toFixed(2),y:+r.y.toFixed(2),w:+r.width.toFixed(2),h:+r.height.toFixed(2),visible:isVisible(el)};}
function parts(){const d=frame.contentDocument,common=d?.querySelector('.shared-card-console'),native=d?.querySelector('.workbench'),arena=common?.querySelector('.card-console-arena');return {d,common,native,cards:(common?[arena?.querySelector('.cleared .card-pile-stack'),arena?.querySelector('.card-console-center > .card-console-card'),arena?.querySelector('.practice .card-pile-stack')]:[native?.querySelector('#left.stack'),native?.querySelector('#card.card'),native?.querySelector('#right.stack')]).filter(Boolean)};}
// Round 2 layout contract. The live card is the big one; the Cleared and Practice piles are smaller,
// equal to each other and level with each other. On screens 600 px tall or less a narrow card area
// drops both piles (number-entry.css), so hidden piles pass there and only there.
// mode 'live': measured while playing, so the answer box and pad must be usable and on screen.
// mode 'paused': the live problem must be covered and the answer box and pad unusable.
function collectLayout(mode='live'){const {d,common,native,cards}=parts(),w=frame.contentWindow;if(!d?.body)return null;const input=d.querySelector('.number-input'),pad=d.querySelector('.number-pad'),footer=d.querySelector('.workbench .footer,.consoleFoot,.controls footer,.player .hint,.qcard .qacts'),activeCards=cards.map(rect);const within=r=>!!r?.visible&&r.x>=-1&&r.y>=-1&&r.x+r.w<=w.innerWidth+1&&r.y+r.h<=w.innerHeight+1;const scenes=[...d.querySelectorAll('.track2,canvas#scene,canvas#world,canvas#table,video#growthVideo,canvas#growthCanvas,canvas')].filter(isVisible);const timer=d.querySelector('.card-console-timer'),remaining=timer?.getAttribute('aria-valuenow');
 const result={viewport:{w:w.innerWidth,h:w.innerHeight},source:common?'shared':native?'native':'not mounted',cards:activeCards,input:rect(input),pad:rect(pad),footer:rect(footer),inputWithinViewport:within(rect(input)),padWithinViewport:within(rect(pad)),footerWithinViewport:footer?within(rect(footer)):null,padVisible:isVisible(pad),keyMinHeight:pad?Math.min(...[...pad.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)):null,horizontalOverflow:d.documentElement.scrollWidth>w.innerWidth+1,verticalOverflow:d.documentElement.scrollHeight>w.innerHeight+1,scene:rect(scenes[0]),clones:d.querySelectorAll('.number-flying-card,.flying-card').length,readableProblem:(d.querySelector('.number-entry:not(.external-problem) .number-problem')||d.querySelector('#problem.number-problem'))?.getAttribute('aria-label'),cardTime:remaining};
 const [left,center,right]=activeCards,pilesShown=[left,right].filter(r=>r?.visible).length;
 result.mode=mode;result.pilesShown=pilesShown===2;
 const issues=[];
 if(activeCards.length!==3)issues.push('card console missing');
 if(!center?.visible)issues.push('live card hidden');else if(!within(center))issues.push('live card clipping');
 if(pilesShown===1)issues.push('only one pile shown');
 if(pilesShown===0&&w.innerHeight>600)issues.push('piles hidden on a screen taller than 600 px');
 if(pilesShown===2){
  if(Math.abs(left.w-right.w)>1||Math.abs(left.h-right.h)>1)issues.push('pile sizes differ');
  if(Math.abs(left.y-right.y)>1)issues.push('pile tops differ');
  if(center?.visible&&(left.w>center.w+1||left.h>center.h+1||right.w>center.w+1||right.h>center.h+1))issues.push('pile larger than the live card');
  if(!within(left)||!within(right))issues.push('pile clipping');
 }
 if(mode==='live'){
  if(!result.inputWithinViewport)issues.push('answer box clipping/hidden');
  if(!result.padWithinViewport)issues.push('keypad clipping/hidden');
 }else{
  const problem=d.querySelector('.number-entry:not(.external-problem) .number-problem,#problem.number-problem'),live=d.querySelector('.number-input:not(:disabled)'),keys=pad?[...pad.querySelectorAll('button')]:[];
  // A miss correction already answered (the 1.5 s hold) may stay readable; a live problem may not.
  result.covered=!problem||!isVisible(problem)||problem.classList.contains('number-correction');
  if(!result.covered)issues.push('paused card still readable');
  if(live&&isVisible(live))issues.push('answer box usable while paused');
  if(keys.some(b=>!b.disabled&&isVisible(b)))issues.push('keypad usable while paused');
 }
 if(result.footerWithinViewport===false)issues.push('footer clipping/hidden');if(result.horizontalOverflow)issues.push('horizontal overflow');if(result.verticalOverflow)issues.push('vertical overflow');if(result.clones)issues.push('unstable outgoing clone');result.issues=issues;result.pass=issues.length===0;return result;}
function measure(){try{const v=collectLayout();$('measure').textContent=JSON.stringify(v,null,2);return v;}catch(e){$('measure').textContent='Measure unavailable: '+e.message;return null;}}
async function command(mode,{quiet=false}={}){const id=loadId;for(let i=0;i<300&&id===loadId&&(!batchRunning||!batchStop);i++){const d=frame.contentDocument,b=d?.querySelector(mode==='demo'?'#horseDemo,#demo':mode==='pause'?'#horsePause,#pause':'#start');if(mode==='play'&&$('game').value==='races/horse.html'){if(typeof d?.querySelector('#horseDemo')?.onclick==='function'){frame.contentWindow.postMessage({type:'arcade-command',action:'play'},location.origin);if(!quiet)status('Started Horse play');return true;}}else if(b&&typeof b.onclick==='function'&&!b.disabled){b.click();if(!quiet)status(mode+' through actual '+b.id+' control');measure();return true;}await sleep(100);}if(!quiet)status('Control not ready. Inspect the game; it may still be loading.',false);return false;}
function typeAnswer(correct){try{const d=frame.contentDocument,input=d.querySelector('.number-input:not(:disabled)');if(!input||!isVisible(input)){status('Wait for an uncovered, active problem or start Play.',false);return;}const p=d.querySelector('.number-entry:not(.external-problem) .number-problem')||d.querySelector('#problem.number-problem'),m=(p?.getAttribute('aria-label')||'').match(/^(\d+)\s*([+×÷−-])\s*(\d+)/);if(!m)throw Error('No rendered math problem');const a=+m[1],b=+m[3],answer=({'+':()=>a+b,'×':()=>a*b,'÷':()=>a/b,'−':()=>a-b,'-':()=>a-b})[m[2]]();const digits=String(answer),wrong=digits==='9'.repeat(digits.length)?'8'.repeat(digits.length):'9'.repeat(digits.length);input.value=correct?digits:wrong;input.dispatchEvent(new frame.contentWindow.Event('input',{bubbles:true}));status('Typed '+(correct?'correct':'wrong')+' answer for '+m[0]);measure();}catch(e){status(e.message,false);}}
function load(){loadId++;status('Loading '+$('game').selectedOptions[0].textContent+'…');frame.src=$('game').value+'?qa=1&review=55';}
function resize(width,height){frame.style.width=width+'px';frame.style.height=height+'px';}
async function stableReady(timeout=30000){const end=Date.now()+timeout;let stable=0;while(Date.now()<end&&!batchStop){const {d,cards}=parts(),pad=d?.querySelector('.number-pad'),problem=d?.querySelector('.number-entry:not(.external-problem) .number-problem,#problem.number-problem'),valid=cards.length===3&&isVisible(cards[1])&&isVisible(pad)&&/\d/.test(problem?.getAttribute('aria-label')||'')&&!d.querySelector('.number-flying-card,.flying-card,.card-console-card.is-holding,.number-problem.number-correction');if(valid){stable++;if(stable>=3)return true;}else stable=0;await sleep(75);}return false;}
async function waitForPaused(timeout=3000){const end=Date.now()+timeout;while(Date.now()<end&&!batchStop){if(paused())return true;await sleep(60);}return paused();}
// One size: measure while playing, then pause and check the cover. A short demo match can end
// between or during measurements (Ping-Pong finishes in about 13 s and shows its last fact as a
// correction); then a new demo starts and the size is measured again, at most three times.
async function measureSize(){let result=null;
 for(let attempt=0;attempt<3;attempt++){
  if(finished())await command('demo',{quiet:true});else if(paused()){await command('pause',{quiet:true});await sleep(150);}
  if(!await stableReady()){result={pass:false,issues:['no stable readable card while playing']};if(finished())continue;return result;}
  const live=collectLayout('live');await command('pause',{quiet:true});
  if(!await waitForPaused()){result={...live,pass:false,issues:[...live.issues,'pause did not settle within 3 seconds']};if(finished())continue;return result;}
  await sleep(150);const held=collectLayout('paused');
  result={...live,paused:{covered:held.covered,issues:held.issues},issues:[...live.issues,...held.issues.map(i=>'paused: '+i)],attempts:attempt+1};result.pass=result.issues.length===0;
  if(!result.pass&&finished())continue;return result;}
 return result;}
function finished(){return !!frame.contentDocument?.querySelector('dialog[open]');}
function paused(){const b=frame.contentDocument?.querySelector('#horsePause,#pause');return /resume|▶/i.test((b?.textContent||'')+' '+(b?.getAttribute('aria-label')||''));}

function consistency(records){return Object.fromEntries(sizes.map(([name])=>{const rows=records.filter(r=>r.layout===name&&r.cards?.length===3),widths=rows.map(r=>r.cards[1].w),heights=rows.map(r=>r.cards[1].h);return[name,{testedGames:rows.length,widthRange:widths.length?[Math.min(...widths),Math.max(...widths)]:null,heightRange:heights.length?[Math.min(...heights),Math.max(...heights)]:null,consistent:rows.length===10&&Math.max(...widths)-Math.min(...widths)<=1&&Math.max(...heights)-Math.min(...heights)<=1,byGame:rows.map(r=>({game:r.game,w:r.cards[1].w,h:r.cards[1].h}))}];}));}
async function runBatch(){if(batchRunning)return;batchRunning=true;batchStop=false;$('batch').disabled=true;$('stopBatch').disabled=false;const records=[];$('batch-results').textContent='Preparing actual game controls…';try{for(const [name,path]of games){if(batchStop)break;try{$('game').value=path;resize(1100,780);const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));load();await Promise.race([loaded,sleep(30000).then(()=>{throw Error('Frame load timeout');})]);if(batchStop)break;status('Batch: '+name+' loading controls…');if(!await command('demo',{quiet:true}))throw Error(name+': demo control unavailable');if(!await stableReady()){records.push({game:name,error:'No stable readable card after demo start'});continue;}
 for(const [viewport,width,height]of sizes){if(batchStop)break;resize(width,height);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await sleep(120);
  const result=await measureSize();records.push({game:name,layout:viewport,...result});$('batch-results').textContent=JSON.stringify({completed:records.length,total:40,pass:records.filter(r=>r.pass).length,results:records},null,2);status('Batch '+records.length+'/40: '+name+' '+viewport+' '+(result.pass?'PASS':result.issues.join(', ')),result.pass);}
 }catch(e){records.push({game:name,error:e.message});}
 }}catch(e){records.push({error:e.message});}finally{batchRunning=false;$('batch').disabled=false;$('stopBatch').disabled=true;$('batch-results').textContent=JSON.stringify({completed:records.filter(r=>r.viewport).length,total:40,stopped:batchStop,pass:records.filter(r=>r.pass).length,fail:records.filter(r=>r.pass===false).length,crossGameConsistency:consistency(records),results:records},null,2);status('Geometry batch '+(batchStop?'stopped':'finished')+': '+records.filter(r=>r.pass).length+' pass, '+records.filter(r=>r.pass===false).length+' fail, '+records.filter(r=>r.error).length+' load issues',!records.some(r=>r.error||r.pass===false));}}
frame.onload=()=>{measure();if(!batchRunning&&$('initial').value!=='none')command($('initial').value);else if(!batchRunning)status('Loaded. Choose Demo or Play.');};$('game').onchange=load;$('reload').onclick=load;$('demo').onclick=()=>command('demo');$('play').onclick=()=>command('play');$('pause').onclick=()=>command('pause');$('correct').onclick=()=>typeAnswer(true);$('wrong').onclick=()=>typeAnswer(false);$('measureNow').onclick=measure;$('batch').onclick=runBatch;$('stopBatch').onclick=()=>{batchStop=true;};
for(const [id,width,height]of sizes)$(id).onclick=()=>{resize(width,height);setTimeout(measure,80);};
setInterval(measure,500);load();
const powerReview=document.createElement('button');powerReview.textContent='Pause on fireball';powerReview.id='capturePower';document.querySelector('aside .buttons').append(powerReview);powerReview.onclick=async()=>{if($('game').value!=='pong/index.html'){status('Choose Ping-Pong first.',false);return;}await command('demo');const end=Date.now()+20000;while(Date.now()<end){if(/POWER SHOT/.test(frame.contentDocument?.querySelector('#rally')?.textContent||'')){await sleep(220);await command('pause');status('Paused a real demo power shot for visual review');return;}await sleep(40);}status('Power shot was not observed within 20 seconds',false);};
