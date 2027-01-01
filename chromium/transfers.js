"use strict";
// Record complete works only after the destination confirms the write.
// Pending parts and history use the current profile's collection database.
let historyByWork=new Map(),downloadIndex=new Map(),downloadLog=[],transferState=null,completedFiles=new Map(),completedWorks=new Set();
const transferKey="pabtTransfer",historyRange="saved",partRange="transfer",blobRange="bundle";
const keyFor=(r,c)=>r.workId+":"+(r.novel?"txt":r.kind===2?c.webm?"webm":"ugoira":"pages-"+(r.pages||1));
const fileKey=(id,suffix)=>id+"/"+suffix;
function resetTransfers(){
  historyByWork.clear();downloadIndex=new Map();downloadLog=[];transferState=null;completedFiles=new Map();completedWorks=new Set();partGroups.clear();drawTransfers();
}
function drawTransfers(){
  const pending=!!transferState;
  $("openLedger").classList.toggle("unfinished",pending);
  $("openLedger").title=tr(pending?"Продолжить загрузку":"История загрузок");
}
async function loadTransfers(){
  if(!db){resetTransfers();return;}
  const snapshot=await storeCall(db,"readonly",s=>({result:{
    log:s.getAll(rangeOf(historyRange)),task:s.get(transferKey),parts:s.getAll(rangeOf(partRange))
  }}));
  downloadLog=snapshot.log.result.sort((a,b)=>b.at-a.at);
  downloadIndex=new Map();
  historyByWork.clear();for(const rec of downloadLog)if(!historyByWork.has(rec.workId))historyByWork.set(rec.workId,rec);
  for(const rec of downloadLog)if(!downloadIndex.has(rec.key))downloadIndex.set(rec.key,rec);
  transferState=snapshot.task.result||null;
  completedFiles=new Map();completedWorks=new Set();
  partGroups.clear();
  for(const rec of snapshot.parts.result){
    if(rec.done)completedWorks.add(rec.workId);else groupPart(rec);
  }
  drawTransfers();
}
function removeTransfer(s){
  s.delete(transferKey);s.delete(rangeOf(partRange));s.delete(rangeOf(blobRange));
}
function transferLock(fn){
  return navigator.locks.request("pabt-download-"+catalogName(account),{ifAvailable:true},lock=>{
    if(!lock)throw Error("busy");return fn();
  });
}
async function cleanScratch(){
  try{await transferLock(()=>sweepArchives());}
  catch(e){if(e.message!=="busy")notice(tr("Не удалось очистить временные ZIP."),true);}
  // Legacy files have no owner. Ask explicitly and never touch other owners' new files.
  try{
    const size=await sweepArchives(true,false);
    const button=$("legacyZip");
    button.hidden=!size;
    if(size)button.textContent=tr("Очистить старые временные ZIP")+" · "+fmt(Math.ceil(size/1048576))+" MiB";
  }catch{notice(tr("Не удалось очистить временные ZIP."),true);}
}
$("legacyZip").onclick=async()=>{
  if(!db||!confirm(tr("Удалить временные ZIP старых версий для всех аккаунтов этого браузера? Готовые загрузки останутся на диске.")))return;
  try{
    const locks=await navigator.locks.query();
    if(locks.held.some(lock=>lock.name.startsWith("pabt-download-")))throw Error("busy");
    await navigator.locks.request("pabt-legacy-cleanup",()=>sweepArchives(true));
    $("legacyZip").hidden=true;
  }catch(e){$("backupStatus").textContent=tr(faults[e.message]||"Не удалось очистить временные ZIP.");}
};
let partGroups=new Map();
function groupPart(rec){
  const [id,suffix]=rec.key.split("/");
  if(!partGroups.has(id))partGroups.set(id,new Set());
  partGroups.get(id).add(suffix);
  completedFiles.set(rec.key,rec);
}
async function transferBegin(plan,config,resumeId,skip,skipEntries=[]){
  if(!db)return;
  await loadTransfers();
  if(resumeId){
    if(transferState?.id!==resumeId)throw Error("stale");
    const rejected=[],live=recoverPlan(transferState,rejected);
    if(live.length!==plan.length||live.some((item,i)=>item.r!==plan[i].r||item.stem!==plan[i].stem)||
       rejected.length!==skipEntries.length||rejected.some((e,i)=>e.workId!==skipEntries[i].workId))throw Error("stale");
    if(rejected.length){
      // Prune exactly the entries confirmed in the preview. Keep parts for valid works,
      // including when the user pauses again before the final ZIP has been written.
      const ids=new Set(rejected.map(e=>e.workId));
      const next={...transferState,items:transferState.items.filter(e=>!ids.has(e.workId))};
      await storeCall(db,"readwrite",s=>{
        for(const id of ids){
          s.delete(rangeOf(partRange+"/"+id));
          s.delete(rangeOf(blobRange+"/"+id));
        }
        s.put(next,transferKey);
      });
      await loadTransfers();
    }
    return;
  }
  if(transferState||skip&&plan.some(i=>downloadIndex.has(keyFor(i.r,config))))throw Error("stale");
  const task={id:crypto.randomUUID(),date:Date.now(),config,items:plan.map(({r,stem})=>({
    workId:r.workId,bookmarkId:r.bookmarkId,key:keyFor(r,config),stem,title:r.title
  }))};
  await storeCall(db,"readwrite",s=>s.put(task,transferKey));
  transferState=task;drawTransfers();
}
function completedPart(r,suffix){return completedFiles.get(fileKey(r.workId,suffix));}
async function markFile(r,suffix,blob,path){
  if(!transferState)return;
  const key=fileKey(r.workId,suffix),record={key,path};
  await storeCall(db,"readwrite",s=>{
    if(blob)s.put(blob,blobRange+"/"+key);
    s.put(record,partRange+"/"+key);
  });
  groupPart(record);
}
function makeRecord(r,config,path){
  return {workId:r.workId,title:workTitle(r),at:Date.now(),key:keyFor(r,config),path,
    bundle:config.zip,job:transferState.id};
}
function writeRecord(s,record){
  s.put(record,historyRange+"/"+record.job+"/"+record.key);
}
async function markWork(item,config){
  if(!transferState)return;
  const id=item.r.workId,record=makeRecord(item.r,config,destinationText(config.dir,config.prefix)+item.folder);
  await storeCall(db,"readwrite",s=>{
    writeRecord(s,record);s.put({workId:id,done:true},partRange+"/done/"+id);
  });
  completedWorks.add(id);downloadIndex.set(record.key,record);
}
async function transferFinish(plan,config,archiveName){
  if(!transferState)return;
  await storeCall(db,"readwrite",s=>{
    if(config.zip){
      const path=destinationText(config.dir,config.prefix)+archiveName;
      for(const {r} of plan)writeRecord(s,makeRecord(r,config,path));
    }
    removeTransfer(s);
  });
}
function recoverPlan(task,rejected=null){
  const lookup=new Map(rows.map(r=>[r.workId,r]));
  const plan=[];
  for(const entry of task.items){
    if(completedWorks.has(entry.workId))continue;
    const r=lookup.get(entry.workId);
    if(!canDownload(r)||entry.bookmarkId!==r.bookmarkId||entry.key!==keyFor(r,task.config)){
      if(!rejected)throw Error("stale");
      rejected.push(entry);continue;
    }
    plan.push({r,stem:entry.stem,folder:entry.stem.slice(0,entry.stem.lastIndexOf("/"))});
  }
  return plan;
}
async function showLedger(){
  if(activeDownload||!downloadsEnabled())return;
  await loadTransfers();
  const body=panel(tr("История загрузок"));
  if(transferState){
    const task=transferState;
    const block=el("div","pausedTask");
    block.append(el("b","",tr("Загрузка прервана")+" · "+fmt(completedWorks.size)+" / "+fmt(task.items.length)),
      el("small","",task.config.display+" · "+tr("Сохранено частей")+" "+fmt(completedFiles.size)));
    const rejected=[],plan=recoverPlan(task,rejected);
    if(rejected.length){
      const summary=el("details","backupLine"),entries=el("div");
      summary.append(el("summary","",tr("Изменены или недоступны")+" · "+fmt(rejected.length)),entries);
      listWorks(entries,rejected,e=>el("p","",e.title+" · "+e.workId));
      block.append(summary,el("small","muted",tr(plan.length?
        "Проверьте пропуски. Продолжение исключит эти работы и их временные части из очереди.":
        "Нет доступных работ. Обновите коллекцию или снимите очередь.")));
    }
    const resume=action(rejected.length?tr("Продолжить доступные")+" · "+fmt(plan.length):tr("Продолжить загрузку"),async()=>{
      if(!plan.length){
        if(!rejected.length)await discardTransfer(task);return;
      }
      $("desk").close();if($("info").open)$("info").close();
      openDownloads(null,{plan,task,rejected});
    },"primary","play");
    resume.disabled=running||writing||(!plan.length&&!!rejected.length);
    block.append(line(resume,action(tr("Снять с очереди"),async()=>{
      if(confirm(tr("Удалить очередь и временные части ZIP? Уже скачанные файлы останутся на диске.")))await discardTransfer(task);
    },"link danger")));
    body.append(block);
  }
  const q=field(tr("Название или ID"),"","search"),list=el("div");
  function render(){
    const matches=downloadLog.filter(t=>norm(t.title+" "+t.workId).includes(norm(q.value)));
    listWorks(list,matches,t=>{
      const item=el("div","backupLine");
      item.append(el("b","",t.title+" · "+t.workId),el("small","",dateText(t.at)+" · "+t.path));return item;
    });
  }
  q.oninput=render;
  body.append(el("small","muted",tr("Учитываются успешные загрузки PABT. Наличие файлов на диске не проверяется.")));
  if(!downloadLog.length)body.append(el("p","quiet",tr("История пуста")));
  else body.append(line(q,action(tr("Очистить историю"),async()=>{
    if(!confirm(tr("Очистить историю этого раздела? Файлы останутся на диске.")))return;
    await transferLock(()=>storeCall(db,"readwrite",s=>s.delete(rangeOf(historyRange))));
    notifyPanels("downloads");await showLedger();
  },"link danger")),list);
  render();
}
async function discardTransfer(task){
  await transferLock(async()=>{
    const now=await storeCall(db,"readonly",s=>s.get(transferKey));
    if(now?.id!==task.id)throw Error("stale");
    await storeCall(db,"readwrite",removeTransfer);
  });
  notifyPanels("downloads");await showLedger();
}
$("openLedger").onclick=()=>showLedger().catch(showFailure);
prefSwitch("skipSaved");
