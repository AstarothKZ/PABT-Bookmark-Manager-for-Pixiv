"use strict";

const faults = {
  needFull:"Состав или порядок закладок изменился. Локальная копия сохранена. Выберите полную синхронизацию.",
  reconcile:"Результат операции на Pixiv не удалось подтвердить. Перед дальнейшими изменениями выполните полную синхронизацию.",
  actionExpired:"Проверка заняла слишком много времени. Выберите меньшую группу и повторите действие.",
  tagMismatch:"Состав тега на Pixiv отличается от локального или новое имя занято. Проверьте имя и выполните полную синхронизацию.",
  denied:"Pixiv отказал в доступе. Проверьте авторизацию на сайте.",
  signedOut:"Вы вышли из Pixiv. Войдите в прежний аккаунт и повторите синхронизацию.",
  accountChanged:"В Pixiv открыт другой аккаунт. Выберите «Сменить аккаунт» в настройках на вкладке «Данные» или войдите в прежний профиль.",
  redirect:"Pixiv перенаправил запрос. Проверьте вход и сообщения на сайте.",
  shape:"Формат ответа Pixiv изменился или данные неполные.",
  api:"Pixiv вернул ошибку API. Проверьте доступность работ на сайте.",
  notJSON:"Pixiv не вернул JSON. Откройте сайт и проверьте сообщения.",
  network:"Ошибка сети. Проверьте соединение и повторите позже.",
  timeout:"Время ожидания истекло. Попробуйте позже.",
  rate:"Pixiv ограничил частоту запросов. Сделайте паузу минимум на 5 минут.",
  http:"Ошибка сервера Pixiv. Повторите позже.",
  conflict:"Список изменился, содержит повторяющиеся ID или нарушен порядок страниц. Запустите синхронизацию заново.",
  space:"Недостаточно места в локальной базе. Освободите место на диске.",
  busy:"Коллекция уже синхронизируется в другой вкладке.",
  damaged:"Не удалось проверить сохранённые страницы. Начните заново.",
  storage:"Не удалось открыть локальную базу. Проверьте доступ к хранилищу браузера."
};
const sleep = ms => new Promise(resolve=>{setTimeout(resolve,ms);});
const sections = ["show","hide"];
const sectionTitle = key => key === "show" ? tr("Публичные") : tr("Приватные");
const inExtension = panelExtension && !!globalThis.browser?.runtime?.id;
// Bound both the response and response body. Cancellation reaches fetch itself.
function bounded(task,ms,signal,onCancel){
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(fn,value)=>{
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      signal?.removeEventListener("abort",pause);
      fn(value);
    };
    const cancel=code=>{
      if(settled)return;
      finish(reject,Error(code));
      try{onCancel?.();}catch{}
    };
    const pause=()=>cancel("pause");
    const timer=setTimeout(()=>cancel("timeout"),ms);
    if(signal?.aborted){pause();return;}
    signal?.addEventListener("abort",pause,{once:true});
    try{
      Promise.resolve(task()).then(value=>finish(resolve,value),err=>finish(reject,err));
    }catch(err){finish(reject,err);}
  });
}
// Only the personal bookmark shortcut may identify a user by redirect.
// No bookmark content or login credentials are read from the response body.
async function pixivSession(signal){
  const origin="https://www.pixiv.net";
  const response=await fetch(origin+"/bookmark.php",{
    credentials:"include",cache:"no-store",redirect:"follow",signal
  });
  response.body?.cancel().catch(()=>{});
  if(response.status===429)return {state:"limited"};
  if(response.status===401)return {state:"guest"};
  if(response.status===403)return {state:"denied"};
  if(!response.ok)return {state:"failed"};
  const url=new URL(response.url);
  if(response.redirected&&(url.origin===origin||url.origin==="https://accounts.pixiv.net")&&
     /^\/(?:[a-z]{2}\/)?login(?:\.php|\/|$)/i.test(url.pathname))return {state:"guest"};
  if(url.origin!==origin)return {state:"unknown"};
  const header=pixivUserHeader(response);
  const own=response.redirected&&url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/([1-9]\d{0,19})\/bookmarks(?:\/|$)/i);
  if(header==="0")return {state:"guest"};
  if(header&&own&&header!==own[1])return {state:"unknown"};
  const id=header||own?.[1];
  return validProfile(id)?{id}:{state:"unknown"};
}
let sessionRetryAt=0;
async function readSession(signal){
  const ctrl=new AbortController();
  if(Math.max(retryAt(),sessionRetryAt)>Date.now())return {state:"limited"};
  try{
    const result=await bounded(()=>pixivSession(ctrl.signal),5500,signal,()=>ctrl.abort());
    if(result.state==="limited")sessionRetryAt=Date.now()+300000;
    return result;
  }catch(e){return {state:e?.message==="pause"?"unknown":"failed"};}
}
function interruptibleWait(ms,signal){
  if(!signal)return sleep(ms);
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(Error("pause"));return;}
    const pause=()=>{clearTimeout(timer);reject(Error("pause"));};
    const timer=setTimeout(()=>{signal.removeEventListener("abort",pause);resolve();},ms);
    signal.addEventListener("abort",pause,{once:true});
  });
}
async function requestPixiv(account, section, offset=0, limit=100, artId=null, options={}) {
  const {signal,tag="",compact=false,refs=[],onResponse}=options;
  if(retryAt()>Date.now())throw Error("rate");
  const ctrl=new AbortController(),ms=compact?15000:20000;
  const reply=await bounded(()=>readPixiv(section,limit,offset,account,artId,{
    signal:ctrl.signal,tag,compact,novels:novelMode,refs
  }),ms,signal,()=>ctrl.abort());
  if(reply?.error==="rate")noteRateLimit();
  if(!reply||reply.error){
    const reason=reply?.error||"network";logProblem(reason);
    if(reason==="shape"&&sections.includes(section))await setWriteLock(reason);
    throw Error(reason);
  }
  if(sections.includes(section)){
    if(!compact){
      let status=reply.accountState;
      // A public page may still load after logout. Query the session separately
      // only if personal tags are missing and the response has no usable header.
      if(reply.mapKind==="missing"&&reply.rows?.length&&inExtension&&(!status||status==="unknown")){
        const session=await readSession(signal);
        if(signal?.aborted)throw Error("pause");
        status=session.id?sessionLabel(session.id,account):session.state;
      }
      if(status==="guest")throw Error("signedOut");
      if(status==="different")throw Error("accountChanged");
      if(status==="denied")throw Error("denied");
      if(status==="limited")throw Error("rate");
      onResponse?.(status);
    }
    try{assessPage(reply,limit);}
    catch(e){await setWriteLock(e.message);throw e;}
    if(!compact&&reply.labels?.length)seedLabels(reply.labels);
  }
  return reply;
}

// A page of up to 100 records and its checkpoint are committed in the same transaction.
// A generation becomes visible as the final catalog only after the consistency checks.
function openCatalog(account) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(catalogName(account),1);
    req.onupgradeneeded=()=>req.result.createObjectStore("catalog");
    req.onblocked=req.onerror=()=>reject(Error("storage"));
    req.onsuccess=()=>{ const db=req.result; db.onversionchange=()=>db.close(); resolve(db); };
  });
}
function storeCall(db,mode,fn) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("catalog",mode);
    let req;
    tx.oncomplete=()=>resolve(req?.result);
    tx.onabort=()=>reject(Error(tx.error?.name==="QuotaExceededError"?"space":"storage"));
    try{req=fn(tx.objectStore("catalog"));}
    catch(e){
      // A synchronous error after the first put must roll back the entire checkpoint.
      try{tx.abort();}catch{}
      reject(Error(e.name==="QuotaExceededError"?"space":"storage"));
    }
  });
}
function rangeOf(id) { return IDBKeyRange.bound(id+"/", id+"/\uffff"); }
async function stateOf(db) {
  return (await storeCall(db,"readonly",store=>store.get("state"))) || {current:null,draft:null};
}
async function loadRows(db,run) {
  if (!run) return [];
  const pages=await storeCall(db,"readonly",store=>store.getAll(rangeOf(run.id)));
  const result=[];
  for(const page of pages){
    if(!Array.isArray(page))throw Error("damaged");
    for(const row of page)result.push(row);
  }
  if (result.length!==run.counts.show+run.counts.hide) throw Error("damaged");
  return result;
}
function saveState(db,state) {
  return storeCall(db,"readwrite",s=>s.put(state,"state"));
}
function newRun() {
  return {id:crypto.randomUUID(),counts:{show:0,hide:0},totals:{show:null,hide:null},
    first:{},stage:0,started:Date.now(),error:null,last:0};
}
function itemKey(row) { return row.bookmarkId || (row.workId ? "work-"+row.workId : null); }
function fingerprint(rows) { return rows.slice(0,10).map(itemKey).join(","); }
const doneCount=run=>run.counts.show+run.counts.hide;
function progressTotal(run) {
  return (run.totals.show??0)+(run.totals.hide??0);
}
function catalogLock(account,fn) {
  return navigator.locks.request("probe-sync-"+account,{ifAvailable:true},lock=>{
    if (!lock) throw Error("busy");
    return fn();
  });
}
// Use the same queue and retry policy for quick and full sync. The last
// start time belongs to the checkpoint, including when a draft is resumed.
function syncPageReader(profile,run,hooks,quickStats=null){
  const stats=quickStats||run.syncStats;
  return async function readPage(section,offset,limit){
    const delay=run.last+1050-Date.now();
    if(delay>0)await interruptibleWait(delay,hooks.signal);
    for(let attempt=0;;attempt++){
      if(hooks.paused?.()||hooks.signal?.aborted)throw Error("pause");
      run.last=Date.now();
      const started=performance.now();
      stats.reads++;
      if(attempt)stats.retries++;
      try{
        return await requestPixiv(profile,section,offset,limit,null,hooks);
      }catch(e){
        if(attempt||!["network","timeout"].includes(e.message)||hooks.paused?.())throw e;
      }finally{stats.readMs+=Math.round(performance.now()-started);}
      hooks.progress(run,()=>tr("Нет ответа. Повторим чтение через 2 секунды"),quickStats);
      await interruptibleWait(2000,hooks.signal);
      hooks.progress(run,()=>sectionTitle(section)+tr(" закладки"),quickStats);
    }
  };
}
async function syncCatalog(account,db,restart,hooks) {
  return catalogLock(account,async()=>{
    const state=await stateOf(db);
    if (state.retryAfter>Date.now()||retryAt()>Date.now()) throw Error("rate");
    if (!state.draft || restart) {
      const previous=state.draft;
      state.draft=newRun();
      await storeCall(db,"readwrite",s=>{
        if (previous) s.delete(rangeOf(previous.id));
        s.put(state,"state");
      });
    }
    const run=state.draft;
    run.error=null;
    run.syncStats??={reads:0,retries:0,readMs:0,elapsedMs:0};
    const elapsedBase=run.syncStats.elapsedMs,sessionStart=performance.now();
    const updateTime=()=>{run.syncStats.elapsedMs=elapsedBase+Math.round(performance.now()-sessionStart);};
    const known=new Set();
    function check(row,section) {
      const key=itemKey(row);
      if (!key && !row.unavailable) throw Error("shape");
      if (key && known.has(key)) throw Error("conflict");
      if (row.private!==null && row.private!==(section==="hide")) throw Error("conflict");
      if (key) known.add(key);
    }
    function step(label) { hooks.progress(run,label); }
    const fetchPage=syncPageReader(account,run,hooks);
    async function read(section,offset,limit) {
      const page=await fetchPage(section,offset,limit);
      updateTime();
      if (run.totals[section]!==null && page.total!==run.totals[section]) throw Error("conflict");
      if (page.rows.length>page.total-offset || (!page.rows.length && offset<page.total)) throw Error("conflict");
      return page;
    }
    async function verify(section) {
      step(()=>tr("Сверка · ")+sectionTitle(section).toLowerCase());
      const head=await read(section,0,10);
      if (fingerprint(head.rows)!==run.first[section]) throw Error("conflict");
    }
    try {
      step(()=>tr("Подготовка"));
      if (doneCount(run)) {
        const saved=await loadRows(db,run);
        for (const r of saved) check(r,r.scope);
        for (const section of sections) if (run.totals[section]!==null) await verify(section);
      }
      while (run.stage<2) {
        const section=sections[run.stage], offset=run.counts[section];
        step(()=>sectionTitle(section)+tr(" закладки"));
        const page=await read(section,offset,catalogPageSize);
        for(const row of page.rows)check(row,section);
        const next=structuredClone(run);
        if (!offset) next.first[section]=fingerprint(page.rows);
        next.totals[section]=page.total;
        next.counts[section]+=page.rows.length;
        if (next.counts[section]===page.total) next.stage++;
        const key=run.id+"/"+run.stage+"/"+String(offset).padStart(10,"0");
        page.rows.forEach((row,i)=>{ row.order=offset+i; });
        await storeCall(db,"readwrite",s=>{
          s.put(page.rows,key);
          s.put({...state,draft:next},"state");
        });
        Object.assign(run,next);
        step(()=>sectionTitle(section)+tr(" закладки"));
        if (hooks.paused()) throw Error("pause");
      }
      for (const section of sections) await verify(section);
      if (hooks.paused()) throw Error("pause");
      const final={...run,finished:Date.now(),error:null,mode:"full"};
      final.fullAt=final.finished;
      if (doneCount(run)!==progressTotal(run)) throw Error("conflict");
      return await finishFullSync(db,state,final,hooks);
    } catch (e) {
      updateTime();
      run.error=e.message==="pause" ? null : e.message;
      if(schemaFaults.includes(run.error))await setWriteLock(run.error);
      if (run.error==="rate") state.retryAfter=Date.now()+300000;
      await saveState(db,state);
      if (!run.error) return "paused";
      throw e;
    }
  });
}
