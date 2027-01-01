"use strict";
Object.assign(faults,{
  unsafeTags:"Pixiv не передал списки личных тегов в ожидаемом формате. Запись остановлена. Выполните полную синхронизацию.",
  unsafeIds:"Pixiv не передал необходимые ID. Запись остановлена. Выполните полную синхронизацию.",
  restored:"Загружена локальная копия. Для изменения закладок выполните полную синхронизацию.",
  reduced:"Сохранена предыдущая коллекция. Для проверки выполните полную синхронизацию.",
  invalidBackup:"В копии есть некорректные данные. Импорт отменён.",
  foreignBackup:"Другой аккаунт или раздел. Доступен только просмотр."
});
let quality={},apiLock=null,localSpace=null,spaceIssue=false,lastFault=null,pauseClock;
const schemaFaults=["unsafeTags","unsafeIds","reduced","shape"];
const writeBlocked=()=>!!(apiLock||state.current?.restored);
const lockReason=()=>apiLock||"restored";
function hasPreviewLink(url){
  if(typeof url!=="string"||!url)return false;
  return /^https:\/\/i\.pximg\.net\/[a-zA-Z0-9_/-]+\.(?:jpe?g|png|gif|webp|avif)$/i.test(url)||!!mediaAddress(url);
}
function countQuality(list){
  let available=0,noSize=0,noTags=0,noIds=0,noPublic=0,noPreview=0,noDate=0,broken=0;
  for(const r of list){
    if(["invalid","noMap"].includes(r.tagStatus))broken++;
    if(r.unavailable)continue;
    available++;
    if(!hasBookmarkPair(r))noIds++;
    if(!Array.isArray(realTags(r)))noTags++;
    if(!Array.isArray(r.publicTags))noPublic++;
    if(!hasPublication(r))noDate++;
    if(!novelMode&&!knownPixels(r))noSize++;
    // Count ordinary Pixiv paths without constructing a URL for every record.
    // Unusual paths use the full parser. Actual image requests always use it.
    if(!hasPreviewLink(r.thumb))noPreview++;
  }
  return {available,noSize,noTags,noIds,noPublic,noPreview,noDate,broken};
}
function assessPage(reply,limit=catalogPageSize){
  if(!Array.isArray(reply.rows)||reply.rows.length>limit||!Number.isSafeInteger(reply.total)||reply.total<0)throw Error("shape");
  if(!reply.rows.length)return;
  if(["array","missing","invalid"].includes(reply.mapKind))throw Error("unsafeTags");
  let available=false,hasId=false,hasPair=false;
  for(const row of reply.rows){
    if(row.tagStatus==="invalid"||row.tagStatus==="noMap"||row.mine!=null&&!Array.isArray(row.mine))throw Error("unsafeTags");
    if(row.bookmarkId)hasId=true;
    if(row.unavailable)continue;
    available=true;
    if(hasBookmarkPair(row)){
      hasPair=true;
      if(!Array.isArray(realTags(row)))throw Error("unsafeTags");
    }
  }
  if(!hasId||available&&!hasPair)throw Error("unsafeIds");
}
const retryAt=()=>Math.max(state.retryAfter||0,journal?.retryAfter||0,mediaCooldown||0,Number(preference("hintPause","0"))||0);
function noteRateLimit(){
  remember("hintPause",Math.max(Date.now()+300000,retryAt()));
  logProblem("rate");paintHealth();
}
function logProblem(code){
  if(!Object.hasOwn(faults,code))return;
  lastFault={code,at:Date.now()};
  if(code==="space")spaceIssue=true;
}
async function setWriteLock(code){
  if(!schemaFaults.includes(code)||apiLock===code)return;
  apiLock=code;logProblem(code);
  if(db)await storeCall(db,"readwrite",s=>s.put(code,"apiLock"));
  paintHealth();notifyPanels("quality");
}
async function ensureWritable(){
  if(writeBlocked())throw Error(lockReason());
  const lock=await storeCall(db,"readonly",s=>s.get("apiLock"));
  if(schemaFaults.includes(lock))throw Error(lock);
}
function warnSpace(){
  spaceIssue=true;logProblem("space");paintHealth();
}
async function spaceAvailable(){
  try{
    const info=await navigator.storage.estimate();
    if(Number.isFinite(info.quota)&&info.quota>0)localSpace=Math.max(0,info.quota-(info.usage||0));
  }catch{localSpace=null;}
  return localSpace;
}
const sizeMissing=()=>!novelMode&&quality.available>0&&quality.noSize===quality.available;
function pauseText(until=retryAt()){
  return until>Date.now()?tr("Ограничение Pixiv. Повторите после")+" "+new Date(until).toLocaleTimeString(localeCode()):"";
}
function paintHealth(){
  const warning=$("healthWarning"),messages=[];
  if(!db){warning.hidden=true;$("healthBrief").textContent=tr("Укажите ID профиля или откройте PABT из закладок Pixiv.");return;}
  if(writeBlocked())messages.push(tr(faults[lockReason()]));
  const until=retryAt(),pause=pauseText(until);
  if(pause)messages.push(pause);
  if(spaceIssue||localSpace!==null&&localSpace<64*1048576)messages.push(tr("Мало места в хранилище браузера. Проверьте раздел «Данные»."));
  if(sizeMissing()&&!hasOldSizes&&usePixels())messages.push(tr("Pixiv не передал размеры работ."));
  warning.textContent=messages.join(" ");warning.hidden=!messages.length;
  $("healthBrief").textContent=messages[0]||(state.draft?tr("Синхронизация не завершена"):state.uncertain?tr(faults.reconcile):
    !state.current?tr("Полной копии пока нет."):tr("Последняя проверка")+" · "+dateText(state.current.finished));
  clearTimeout(pauseClock);
  if(pause)pauseClock=setTimeout(paintHealth,Math.min(300001,until-Date.now()+100));
}
function healthSummary(){
  const code=lastFault?.code||state.draft?.error||journal?.error;
  return {fields:quality,block:writeBlocked()?lockReason():null,quotaWarning:spaceIssue||localSpace!==null&&localSpace<64*1048576,
    retrySeconds:Math.max(0,Math.ceil((retryAt()-Date.now())/1000)),lastIssue:Object.hasOwn(faults,code)?code:null,
    comparison:changeSummary?.counts||null,coverage:changeSummary?.checked??null};
}
async function showHealth(){
  const body=panel(tr("Диагностика"));
  const draw=()=>{
    body.replaceChildren(el("small","muted",tr("Проверка локальных данных без запросов к Pixiv.")));
    const entry=(label,val,warn=false)=>{
      const row=el("div","healthLine"+(warn?" warn":""));row.append(el("span","",tr(label)),el("b","",val));body.append(row);
    };
    const total=quality.available||0;
    entry("Доступные работы",fmt(total));
    for(const [key,name] of [["noIds","Без пары ID"],["noTags","Личные теги неизвестны"],["noPublic","Нет списка публичных тегов"],
        ["noSize","Без размеров"],["noDate","Без даты публикации"],["noPreview","Нет ссылки на превью"]]){
      if(key==="noSize"&&novelMode)continue;
      entry(name,fmt(quality[key]||0)+" / "+fmt(total),!!quality[key]);
    }
    entry("Неверный формат личных тегов",fmt(quality.broken||0),!!quality.broken);
    if(localSpace!==null)entry("Свободно в хранилище браузера",fmt(Math.floor(localSpace/1048576))+" "+tr("МБ"),localSpace<64*1048576);
    const summary=healthSummary(),blocking=writeBlocked()?lockReason():state.uncertain?"reconcile":null;
    const reasons=[blocking,summary.lastIssue].filter(key=>key&&!(key==="rate"&&summary.retrySeconds===0));
    for(const key of new Set(reasons))body.append(el("p","caution",tr(faults[key])));
    if(state.draft)body.append(el("p","muted",tr("Синхронизация не завершена")));
    const pause=pauseText();
    if(pause)body.append(el("p","caution",pause));
    if(state.current)body.append(el("small","muted",tr("Последняя полная загрузка · ")+(state.current.restored?"—":dateText(state.current.fullAt||state.current.finished))));
    const report=action(tr("Отчёт JSON"),()=>$("report").click(),"","download");
    report.disabled=$("report").disabled;
    body.append(line(report,action(tr("Обновить"),showHealth,"link","sync")));
  };
  draw();await spaceAvailable();paintHealth();
  if($("desk").open&&$("deskTitle").textContent===tr("Диагностика"))draw();
}
$("healthButton").onclick=showHealth;
$("dataTab").addEventListener("click",()=>spaceAvailable().then(paintHealth));
window.addEventListener("storage",e=>{if(e.key==="pabt.hintPause")paintHealth();});
