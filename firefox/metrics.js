"use strict";

// Only counters and durations go to the diagnostic report. The timing window
// is per direction and excludes pauses, restarts and the confirmation dialog.
let activeMeter=null, meterTimer=0, planSlots=null;
const meterKey=j=>j.undo?"reversal":removalJob(j)?"removals":"additions";
const jobMeter=j=>j?.metrics?.[meterKey(j)];
const readCount=m=>m.before+m.verify+m.recovery+m.refresh;
const requestCount=m=>readCount(m)+m.writes;
function sampleMeter(j){
  if(activeMeter?.job!==j)return;
  const {meter,started,prior}=activeMeter;
  meter.elapsedMs=prior+Math.round(performance.now()-started);
}
function beginMeter(j,plan){
  j.metrics??={};
  const key=meterKey(j);
  const existing=j.metrics[key];
  const meter=j.metrics[key]=existing||{
    elapsedMs:0,segments:0,before:0,verify:0,recovery:0,refresh:0,writes:0,forms:0,
    submitted:0,largestBatch:0,readMs:0,writeMs:0,remaining:0,
    pages:plan.pending.size,plannedWrites:plan.writes,plannedRequests:plan.requests,
    previousWrites:plan.oldWrites,partial:j.items.some(e=>e[fieldOf(j)]&&e[fieldOf(j)]!=="pending")
  };
  for(const name of ["retries","networkErrors","timeouts","cancelledReads","maxReadMs","tagReads","indexedItems","fallbacks"])
    meter[name]??=0;
  meter.segments++;
  meter.remaining=plan.requests;
  activeMeter={job:j,meter,prior:meter.elapsedMs,started:performance.now(),waiting:null,samples:[]};
  clearInterval(meterTimer);
  meterTimer=setInterval(()=>drawMeter(j),1000);
  return meter;
}
function finishMeter(j){
  sampleMeter(j);
  clearInterval(meterTimer);meterTimer=0;activeMeter=null;
}
function duration(ms){
  const seconds=Math.max(0,Math.round(ms/1000)),minutes=Math.floor(seconds/60);
  const two=n=>String(n).padStart(2,"0");
  return (minutes>=60?Math.floor(minutes/60)+":":"")+two(minutes%60)+":"+two(seconds%60);
}
// Update the estimate only from completed reads. A network stall, pause or a
// long wait imported from a previous version cannot make the ETA climb every second.
function recordPace(m,ms){
  const samples=activeMeter.samples;
  samples.push(Math.max(requestGap,ms));
  if(samples.length>15)samples.shift();
  const sorted=[...samples].sort((a,b)=>a-b);
  const median=sorted[Math.floor((sorted.length-1)/2)];
  m.paceMs=Math.round((m.paceMs||requestGap)*.85+median*.15);
}
function predictedMs(m){
  return Math.max(0,m.remaining)*Math.max(requestGap,m.paceMs||requestGap);
}
function minutes(ms){
  return ms<60000?tr("менее минуты"):"≈ "+fmt(Math.round(ms/60000))+tr(" мин");
}
function estimateText(m){
  const ms=predictedMs(m);
  if(!activeMeter)return minutes(ms);
  const now=performance.now();
  // Small hysteresis around minute boundaries prevents alternating labels.
  const prior=activeMeter.displayMs;
  if(prior==null||ms<60000||ms<prior-35000||ms>prior+45000&&now-activeMeter.lastEstimate>15000){
    activeMeter.displayMs=ms<60000?ms:Math.round(ms/60000)*60000;
    activeMeter.lastEstimate=now;
  }
  return minutes(activeMeter.displayMs);
}
function performanceReport(j){
  function one(m,undo){
    if(!m)return null;
    const out={partial:!!m.partial};
    for(const key of ["elapsedMs","segments","before","verify","recovery","refresh","writes","forms",
      "submitted","largestBatch","readMs","writeMs","remaining","pages","plannedWrites","plannedRequests","previousWrites",
      "paceMs","retries","networkErrors","timeouts","cancelledReads","maxReadMs","tagReads","indexedItems","fallbacks"]){
      out[key]=Number.isSafeInteger(m[key])?m[key]:0;
    }
    out.reads=readCount(out);
    out.requests=requestCount(out);
    out.includingForms=out.requests+out.forms;
    out.meanBatch=out.writes?Math.round(out.submitted/out.writes*10)/10:0;
    out.meanReadMs=out.reads?Math.round(out.readMs/out.reads):0;
    out.meanWriteMs=out.writes?Math.round(out.writeMs/out.writes):0;
    const confirmed=summarize({...j,undo}).done||0;
    out.verifiedPerMinute=!out.partial&&out.elapsedMs?Math.round(confirmed*600000/out.elapsedMs)/10:null;
    out.estimatedRemainingMs=Math.round(predictedMs(out));
    return out;
  }
  return {additions:one(j.metrics?.additions,false),removals:one(j.metrics?.removals,false),reversal:one(j.metrics?.reversal,true)};
}
function drawMeter(j){
  const m=jobMeter(j);
  $("timing").hidden=!m;
  if(!m)return;
  sampleMeter(j);
  const done=requestCount(m),remaining=m.remaining;
  $("elapsed").textContent=duration(m.elapsedMs);
  $("etaLine").hidden=!activeMeter||!remaining||pauseJob;
  $("eta").textContent=remaining?estimateText(m):"—";
  const waiting=activeMeter?.waiting;
  $("slowRead").hidden=waiting==null||performance.now()-waiting<5000||pauseJob;
  $("requestDone").textContent=fmt(done);
  $("requestLeft").textContent=(remaining?"≈ ":"")+fmt(remaining);
  $("requestBar").max=Math.max(1,done+remaining);
  $("requestBar").value=done;
  $("requestBreakdown").textContent=tr("Чтение ")+fmt(readCount(m))+tr("  ·  Запись ")+fmt(m.writes)+
    (m.retries?tr("  ·  Повторов чтения ")+fmt(m.retries):"")+
    (m.forms?tr("  ·  Запросы формы +")+fmt(m.forms):"")+(m.partial?tr("  ·  Учёт с обновления версии"):"");
}
function showPlanEstimate(){
  const target=$("planEstimate");
  target.hidden=true;
  if(!planned?.items.length||!planSlots)return;
  const p=makeQueue(planned,planSlots);
  if(p.absent.length)return;
  target.textContent=tr("Оценка до запуска · запросов ")+fmt(p.requests)+tr("  ·  на запись ")+fmt(p.writes)+
    "  ·  "+minutes((p.requests-1)*requestGap)+(p.indexed?tr("  ·  Сверка по тегу"):"");
  target.hidden=false;
}
async function prepareEstimate(){
  planSlots=null;
  if(!db||!state.current)return;
  const run=state.current;
  try{
    const keys=await storeCall(db,"readonly",s=>s.getAllKeys(rangeOf(run.id)));
    if(run!==state.current||!$("compose").open||writing)return;
    planSlots=jobPages(keys,false).slots;
    showPlanEstimate();
  }catch{planSlots=null;}
}
