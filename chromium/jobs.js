"use strict";
Object.assign(faults,{
  form:"Pixiv не предоставил данные формы. Проверьте вход в этом браузере и повторите операцию.",
  busy:"В другой вкладке уже идёт синхронизация или запись.",
  stale:"Коллекция или журнал изменились. Откройте панель заново и проверьте список.",
  shifted:"Список на Pixiv изменился. Обновите коллекцию и продолжите через журнал.",
  verify:"Pixiv не подтвердил точный состав тегов. Обработка остановлена. Проверьте журнал и сайт.",
  expired:"Проверка заняла слишком много времени. Продолжите через журнал для повторной сверки.",
  options:"Проверьте названия тегов и выбранные закладки."
});
let journal=null,writing=false,pauseJob=false,jobController=null;
const jobKey="latestTagJob",archiveKey="pabtTagHistory",historyLimit=10,chunkSize=100;
let jobArchive=[],viewedJob=null;
const realTags=r=>r?.mine??(r?.tagStatus==="noEntry"&&!r.unavailable?[]:null);
function sameTags(a,b){
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
  if(a===b||a.every((t,i)=>t===b[i]))return true;
  if(a.length===1)return false;
  const x=a.slice().sort(),y=b.slice().sort();
  return x.every((v,i)=>v===y[i]);
}
const waiting=s=>["pending","sending","accepted"].includes(s);
const fieldOf=j=>j.undo?"revert":"status";
const pendingJob=j=>j?.items.some(e=>waiting(e[fieldOf(j)]));
// Journals from 0.3.x only contain additions. "undo" means reversing the
// original operation, independent of which API endpoint is used this time.
const removalJob=j=>j?.operation==="remove";
const deleting=j=>removalJob(j)!==!!j.undo;
const delta=e=>e.removed??e.added;
const changedTags=e=>e.removed?e.before.filter(t=>!e.removed.includes(t)):[...e.before,...e.added];
// An explicit unavailable-only operation may use an absent entry in an intact
// bookmarkTags map. A missing map or an invalid value is never an empty set.
const hasBookmarkPair=r=>!!r&&/^[1-9]\d{0,19}$/.test(r.workId)&&/^[1-9]\d{0,19}$/.test(r.bookmarkId);
function operationTags(r,allowUnavailable){
  if(!r)return null;
  if(!r.unavailable)return realTags(r);
  if(!allowUnavailable||!hasBookmarkPair(r))return null;
  return r.tagStatus==="noEntry"?[]:Array.isArray(r.mine)?r.mine:null;
}
function planChange(target,tags,operation="add",allowUnavailable=false){
  const remove=operation==="remove",normalized=remove?null:tags.map(norm);
  const skip={missing:0,unknown:0,existing:0,limit:0},items=[],seen=new Set();
  if(remove)skip.absent=0;
  for(const r of target){
    if((r.unavailable&&!allowUnavailable)||!hasBookmarkPair(r)||seen.has(r.bookmarkId)){skip.missing++;continue;}
    seen.add(r.bookmarkId);
    const personal=operationTags(r,allowUnavailable);
    if(!Array.isArray(personal)){skip.unknown++;continue;}
    // For removal only exact existing strings are eligible. Never delete a
    // case variant, an alias or the rest of the bookmark's tags implicitly.
    const change=remove?tags.filter(t=>personal.includes(t)):
      tags.filter((t,i)=>!personal.some(old=>norm(old)===normalized[i]));
    if(!change.length){if(remove)skip.absent++;else skip.existing++;continue;}
    if(!remove&&change.length+personal.length>10){skip.limit++;continue;}
    items.push({index:items.length,workId:r.workId,bookmarkId:r.bookmarkId,scope:r.scope,
      private:r.private,...(r.unavailable?{unavailable:true}:{}),before:[...personal],...(remove?{removed:change}:{added:change}),status:"pending"});
  }
  return {account,collection:collectionKind,tags,operation,skip,items,total:target.length,catalog:state.current?.id};
}
function validChange(j,e){
  if(![undefined,"add","remove"].includes(j.operation)||!Array.isArray(e.before)||
    !Array.isArray(j.tags)||!Array.isArray(delta(e))||!delta(e).length||delta(e).length>10)return false;
  if(removalJob(j)!==!!e.removed||removalJob(j)===!!e.added)return false;
  const tags=delta(e);
  return new Set(tags).size===tags.length&&tags.every(t=>typeof t==="string"&&j.tags.includes(t)&&
    e.before.includes(t)===removalJob(j))&&changedTags(e).length<=10;
}
function summarize(j){
  const counts={};
  for(const e of j.items){
    const s=e[fieldOf(j)];
    if(s)counts[s]=(counts[s]||0)+1;
  }
  counts.todo=(counts.pending||0)+(counts.sending||0)+(counts.accepted||0);
  counts.total=j.undo?j.items.filter(e=>!!e.revert).length:j.items.length;
  return counts;
}
async function readArchive(){
  const list=await storeCall(db,"readonly",s=>s.get(archiveKey))??[];
  if(!Array.isArray(list)||list.length>=historyLimit||
     list.some(m=>!m?.id||m.account!==account||!Array.isArray(m.tags))||
     new Set(list.map(m=>m.id)).size!==list.length)throw Error("damaged");
  return list;
}
async function readJournal(id=null){
  // Read the header and its blocks in one snapshot, even with two open panels.
  const snapshot=await storeCall(db,"readonly",store=>{
    const result={},header=store.get(id?archiveKey:jobKey);
    header.onsuccess=()=>{
      result.meta=id?header.result?.find(m=>m.id===id):header.result;
      if(result.meta)result.blocks=store.getAll(rangeOf("changes/"+result.meta.id));
    };
    return {result};
  });
  const {meta,blocks}=snapshot;
  if(!meta){if(id)throw Error("stale");return null;}
  const items=blocks.result.flat();
  if((meta.collection||"artworks")!==collectionKind||items.length!==meta.length||items.some((e,i)=>e.index!==i||!validChange(meta,e))||meta.account!==account||
     new Set(items.map(e=>e.bookmarkId)).size!==items.length)throw Error("damaged");
  return {...meta,items};
}
// Keep only headers in the archive. Existing blocks never need copying.
// Persist rotation, pruning and the new active job in one transaction.
function rotateJobs(active,older,nextId){
  const keep=[active,...older].filter(m=>m&&m.id!==nextId);
  return {headers:keep.slice(0,historyLimit-1),expired:keep.slice(historyLimit-1)};
}
// An interrupted POST may or may not have reached Pixiv. Only an explicit
// retry of the latest finished queue can re-open unchanged entries. Reuse
// normal preflight for each pair and leave ambiguous or conflicting rows alone.
function prepareRetry(j){
  if(j.stopped||pendingJob(j))throw Error("stale");
  const field=fieldOf(j);
  const retry=j.items.filter(e=>e[field]==="unchanged");
  if(!retry.length)throw Error("stale");
  for(const entry of retry)entry[field]="pending";
  j.retryCount=(j.retryCount||0)+1;
}
function prepareReversal(j){
  if(j.undo||pendingJob(j)||!j.items.some(e=>e.status==="done"))throw Error("stale");
  for(const e of j.items)if(e.status==="done")e.revert="pending";
  j.undo=true;j.stopped=false;
}
// An identical current set can hide a later remove/add cycle for the same tag.
// Skip those records even if the ordinary Pixiv preflight would match.
async function protectLaterChanges(j,active,older){
  const wanted=new Map(j.items.filter(e=>e.revert==="pending").map(e=>[e.bookmarkId,e]));
  for(const meta of [active,...older]){
    if(!meta||meta.id===j.id||meta.created<j.created||!meta.tags.some(t=>j.tags.includes(t)))continue;
    const later=(meta===active)?meta:await readJournal(meta.id);
    for(const entry of later.items){
      const e=wanted.get(entry.bookmarkId);
      if(!e||entry.revert==="done"||!(["done","unconfirmed","sending","accepted"].includes(entry.status)||
          ["sending","accepted"].includes(entry.stateAtStop)))continue;
      if(delta(e).some(t=>delta(entry).includes(t))){
        e.revert="conflict";e.newerChange=true;
      }
    }
  }
}
// Store the complete backup before any writes. Later checkpoints update only touched blocks.
async function checkpoint(j,entries=[],pageData=null,rotation=null){
  sampleMeter(j);
  const {items,...meta}=j;
  meta.length=items.length;meta.revision=crypto.randomUUID();meta.updated=Date.now();
  const parts=new Set(entries.map(e=>Math.floor(e.index/chunkSize)));
  await storeCall(db,"readwrite",s=>{
    if(rotation){
      s.put(rotation.headers,archiveKey);
      for(const old of rotation.expired)s.delete(rangeOf("changes/"+old.id));
    }
    for(const n of parts)s.put(items.slice(n*chunkSize,(n+1)*chunkSize),"changes/"+j.id+"/"+String(n).padStart(6,"0"));
    if(pageData)s.put(pageData.data,pageData.key);
    s.put(meta,jobKey);
  });
  Object.assign(j,meta);
}
function jobPages(keys,withLookup=true){
  const index=new Map(),lookup=withLookup?new Map():null;
  for(const k of keys){
    const [,section,offset]=k.split("/");
    if(!sections[section]||!/^\d{10}$/.test(offset))throw Error("damaged");
    index.set(sections[section]+":"+Number(offset),{key:k,section:sections[section],offset:Number(offset)});
  }
  const slots=new Map();
  let active;
  for(const r of rows){
    const current=index.get(r.scope+":"+r.order);
    if(current)active=current;
    if(!active||active.section!==r.scope||r.order-active.offset>=catalogPageSize||!Number.isInteger(r.order))throw Error("damaged");
    if(r.bookmarkId){slots.set(r.bookmarkId,active);lookup?.set(r.bookmarkId,r);}
  }
  return {slots,lookup};
}
// Slots identify the actual Pixiv pages in this generation, even for short pages.
// Reads share a page. Writes only share the exact same change set, regardless of page.
const requestGap=1050,preflightAge=120000;
function countLabel(scope,tag){
  let n=0;
  for(const r of rows)if(r.scope===scope&&r.personal?.includes(tag))n++;
  return n;
}
function makeQueue(j,slots){
  const field=fieldOf(j),pending=new Map(),recovery=new Map(),pools=new Map(),absent=[];
  const oldGroups=new Set();
  for(const entry of j.items){
    if(!waiting(entry[field]))continue;
    const slot=slots.get(entry.bookmarkId);
    if(!slot){absent.push(entry);continue;}
    const checking=entry[field]!=="pending", pages=checking?recovery:pending;
    if(!pages.has(slot))pages.set(slot,[]);
    pages.get(slot).push(entry);
    if(!checking){
      const shape=JSON.stringify(delta(entry));
      if(!pools.has(shape))pools.set(shape,{unread:0,ready:[]});
      pools.get(shape).unread++;
      oldGroups.add(slot.key+"|"+shape);
    }
  }
  let writes=0;
  for(const pool of pools.values())writes+=Math.ceil(pool.unread/chunkSize);
  const plan={pending,recovery,pools,absent,oldWrites:oldGroups.size,writes,
    requests:pending.size*2+recovery.size+writes};
  // If all batches change a common tag, its index can cover one side of the check.
  // Never rely on the estimate for membership, ownership, or a decision to write.
  if(pending.size>=8&&pools.size){
    const scope=pending.keys().next().value.section;
    const shapes=[...pools.keys()].map(key=>JSON.parse(key));
    const common=j.tags.filter(t=>t!=="未分類"&&shapes.every(tags=>tags.includes(t)));
    if(common.length&&[...pending.keys()].every(slot=>slot.section===scope)){
      const freq=common.map(tag=>({tag,known:countLabel(scope,tag)}));
      const {tag,known}=freq.sort((a,b)=>a.known-b.known)[0];
      const sizes=[];
      let n=0;
      for(const {unread} of pools.values()){
        n+=unread;
        for(let left=unread;left>0;left-=chunkSize)sizes.push(Math.min(left,chunkSize));
      }
      // Budget for the most expensive ordering of full and partial batches.
      const removing=deleting(j);
      sizes.sort((a,b)=>removing?a-b:b-a);
      const maximum=removing?Math.max(n,known):known+n;
      let count=removing?maximum:known,cost=removing?1:0;
      for(const size of sizes){
        if(!removing)count+=size;
        cost+=Math.max(1,Math.ceil(count/catalogPageSize));
        if(removing)count-=size;
      }
      if(cost*2<=pending.size&&maximum<=1200){
        plan.indexed={scope,tag,cost};
        plan.requests-=pending.size-cost;
      }
    }
  }
  // A sparse selection can share an existing, unchanged bookmark tag. Its
  // index is valid on both sides of the edit, unlike a tag being added/removed.
  // Never infer success from index membership or absence. Every ID, scope,
  // privacy flag and complete tag list must match a fresh response.
  if(pending.size>=8&&writes&&writes*2<pending.size){
    const first=pending.values().next().value[0],scope=first.scope;
    let shared=first.before.filter(t=>!j.tags.includes(t)&&t!=="未分類"&&t.length<=100&&!/[\s\x00-\x1f]/u.test(t));
    let n=0;
    for(const entries of pending.values()){
      if(!shared.length)break;
      n+=entries.length;
      shared=shared.filter(t=>entries.every(e=>e.scope===scope&&!e.unavailable&&e.before.includes(t)));
    }
    let best=null;
    for(const tag of shared){
      const size=countLabel(scope,tag);
      if(size>=n&&size<=1200&&(!best||size<best.size))best={tag,size};
    }
    if(best){
      const cost=2+2*writes*Math.ceil(best.size/catalogPageSize);
      if(cost<=pending.size&&cost+writes+recovery.size<plan.requests){
        plan.indexed={scope,tag:best.tag,cost,stable:true};
        plan.requests=cost+writes+recovery.size;
      }
    }
  }
  return plan;
}

async function processQueue(j,run,render,signal,checkOnly=false){
  const keys=await storeCall(db,"readonly",s=>s.getAllKeys(rangeOf(run.id)));
  const {slots,lookup}=jobPages(keys),field=fieldOf(j);
  const plan=makeQueue(j,slots);
  const {pending,recovery,pools,absent}=plan;
  if(checkOnly)plan.requests=recovery.size;
  const m=beginMeter(j,plan);
  const checkedAt=new Map();
  let checkedBefore=0,checkedRecovery=0;
  let next=0,fast=plan.indexed,cache=null,fastBudget=fast?.cost||0,fastLeft=pending.size*(plan.indexed?.stable?2:1);
  const canonical=new Set();
  const stopIfPaused=()=>{if(pauseJob||signal?.aborted)throw Error("pause");};
  const labels={
    before:tr("Проверяем закладки перед записью"),verify:tr("Проверяем результат на Pixiv"),
    refresh:tr("Повторно проверяем исходные теги"),recovery:tr("Проверяем ранее отправленные изменения")
  };
  async function pace(label){
    stopIfPaused();
    render(label);
    const delay=next-Date.now();
    if(delay>0)await interruptibleWait(delay,signal);
    stopIfPaused();
    next=Date.now()+requestGap;
  }
  function countFast(){
    if(fastBudget>0){fastBudget--;m.remaining=Math.max(0,m.remaining-1);}
  }
  function fallback(){
    m.fallbacks++;
    m.remaining=Math.max(0,m.remaining+fastLeft-fastBudget);
    fast=null;cache=null;fastBudget=0;
  }
  async function read(slot,kind,tag=""){
    for(let attempt=0;;attempt++){
      const stage=kind==="before"?" · "+(checkedBefore+1)+tr(" из ")+pending.size+tr(" стр."):
        kind==="recovery"?" · "+(checkedRecovery+1)+tr(" из ")+recovery.size+tr(" стр."):"";
      const label=tag&&kind==="verify"?tr("Проверяем результат по личному тегу"):labels[kind]+stage;
      await pace(attempt?tr("Повторяем чтение Pixiv"):label);
      const t=performance.now();
      activeMeter.waiting=t;
      let failure;
      try{
        const result=await requestPixiv(account,slot.section,slot.offset,catalogPageSize,null,{signal,tag,compact:true});
        stopIfPaused();
        if(!tag&&result.total!==run.counts[slot.section])throw Error("shifted");
        if(tag)countFast();
        else if(kind!=="refresh")m.remaining=Math.max(0,m.remaining-1);
        return result;
      }catch(e){
        failure=e.message;
        if(failure==="timeout")m.timeouts++;
        if(failure==="network")m.networkErrors++;
        if(failure==="pause")m.cancelledReads++;
        if(!["timeout","network"].includes(failure)||attempt||pauseJob)throw e;
      }finally{
        const ms=Math.round(performance.now()-t);
        activeMeter.waiting=null;
        m[kind]++;m.readMs+=ms;
        if(tag)m.tagReads++;
        m.maxReadMs=Math.max(m.maxReadMs,ms);
        if(!failure)recordPace(m,ms);
      }
      m.retries++;
      render(tr("Нет ответа. Повторим чтение через 2 секунды"));
      await interruptibleWait(2000,signal);
    }
  }
  async function indexByTag(kind){
    const started=Date.now(),byId=new Map();
    let total=null;
    for(let offset=0;offset===0||offset<total;offset+=catalogPageSize){
      const page=await read({section:fast.scope,offset},kind,fast.tag);
      if(!Number.isSafeInteger(page.total)||page.total<1||page.total>1200||
         (total!==null&&page.total!==total)||page.rows.length!==Math.min(catalogPageSize,page.total-offset)||
         Math.ceil(page.total/catalogPageSize)>=fastLeft)return null;
      total=page.total;
      for(const row of page.rows){
        if(!row.bookmarkId||byId.has(row.bookmarkId))return null;
        byId.set(row.bookmarkId,row);
      }
    }
    return {started,byId};
  }
  async function sourceRows(slot,entries,kind){
    if(fast&&(fast.stable?kind==="before"||kind==="verify":kind===(deleting(j)?"before":"verify"))){
      if(fast.stable?!canonical.has(kind):deleting(j)&&fastLeft===pending.size){
        canonical.add(kind);fastLeft--;fastBudget=Math.max(0,fastBudget-1);
      }else{
        if(!cache||Date.now()-cache.started>45000){
          try{cache=await indexByTag(kind);}
          catch(e){
            if(e.message!=="api")throw e;
            cache=null;
          }
        }
        const data=[];
        const ok=cache&&entries.every(e=>{
          const row=cache.byId.get(e.bookmarkId),live=lookup.get(e.bookmarkId);
          if(!row||row.workId!==e.workId||row.scope!==e.scope||row.private!==(e.scope==="hide")||
             !!row.unavailable!==!!e.unavailable||!sameTags(operationTags(row,e.unavailable),kind==="before"?before(e):after(e)))return false;
          data[live.order-slot.offset]=row;
          return true;
        });
        if(ok){
          fastLeft--;
          m.indexedItems+=entries.length;
          if(!fastLeft){m.remaining=Math.max(0,m.remaining-fastBudget);fastBudget=0;}
          return {rows:data,checked:cache.started};
        }
        // Unavailable, missing or different? Re-read the canonical, unfiltered page.
        fallback();
      }
    }
    const result=await read(slot,kind);
    return {rows:result.rows,checked:Date.now()};
  }
  function inspect(e,slot,server){
    const r=lookup.get(e.bookmarkId),fresh=server[r.order-slot.offset];
    if(!fresh||fresh.bookmarkId!==r.bookmarkId||fresh.workId!==r.workId)throw Error("shifted");
    if(!!fresh.unavailable!==!!e.unavailable||fresh.workId!==e.workId||fresh.scope!==e.scope||
      (fresh.private!==null&&fresh.private!==(e.scope==="hide"))||
      (e.private!==null&&fresh.private!==e.private))return null;
    return operationTags(fresh,e.unavailable);
  }
  const before=e=>j.undo?changedTags(e):e.before;
  const after=e=>j.undo?e.before:changedTags(e);
  async function verifyPage(slot,entries,kind){
    const checking=kind==="verify"||kind==="recovery";
    stopIfPaused();
    let {rows:server,checked}=await sourceRows(slot,entries,kind);
    stopIfPaused();
    // Inspect the entire group before changing its state so a shifted page is recoverable.
    let inspected=entries.map(e=>inspect(e,slot,server));
    // A successful POST may precede the change appearing in the list. Only
    // re-read if all differences are unchanged pre-write values. Never repeat
    // a write or mask an unexpected edit, missing ID or privacy change.
    if(kind==="verify"&&inspected.some((tags,i)=>sameTags(tags,before(entries[i])))&&
       inspected.every((tags,i)=>sameTags(tags,before(entries[i]))||sameTags(tags,after(entries[i])))){
      m.retries++;m.remaining++;cache=null;
      await interruptibleWait(1500,signal);
      server=(await read(slot,kind)).rows;
      stopIfPaused();
      inspected=entries.map(e=>inspect(e,slot,server));
    }
    const unchanged=!checking&&inspected.every((tags,i)=>sameTags(tags,before(entries[i])));
    const data=await storeCall(db,"readonly",s=>s.get(slot.key));
    stopIfPaused();
    const changes=[];
    let mismatch=false;
    for(const [index,e] of entries.entries()){
      const live=lookup.get(e.bookmarkId),i=live.order-slot.offset;
      if(data?.[i]?.bookmarkId!==e.bookmarkId||data[i].workId!==live.workId||data[i].scope!==live.scope)throw Error("damaged");
      const tags=inspected[index];
      if(checking){
        if(sameTags(tags,after(e)))e[field]=e[field]==="accepted"?"done":"unconfirmed";
        else{e[field]=sameTags(tags,before(e))?"unchanged":"conflict";mismatch=true;}
      }else if(!unchanged&&!sameTags(tags,before(e)))e[field]="conflict";
      if(tags&&!unchanged){
        const patch={mine:server[i].mine,tagStatus:server[i].tagStatus};
        Object.assign(data[i],patch);
        changes.push([live,{...patch,personal:tags}]);
      }
    }
    // A successful preflight needs no local rewrite. Verification and conflicts
    // are committed atomically with the corresponding journal entries.
    if(checking||entries.some(e=>e[field]==="conflict")){
      await checkpoint(j,entries,{key:slot.key,data});
      for(const [live,patch] of changes)Object.assign(live,patch);
    }
    if(!checking)checkedAt.set(slot,checked);
    if(kind==="before")checkedBefore++;
    if(kind==="recovery")checkedRecovery++;
    if(checking&&mismatch)throw Error("verify");
  }

  // A page split across two batches stays open until all of its writes have
  // completed. Never mark a record done merely because Pixiv accepted the POST.
  const unverified=new Set();
  // Rare tag combinations should not wait behind other groups indefinitely.
  // Flush a short batch early when the first preflight approaches two minutes.
  async function flushAged(){
    for(const pool of pools.values()){
      if(pauseJob)return;
      if(!pool.ready.length||!pool.unread)continue;
      const first=slots.get(pool.ready[0].bookmarkId);
      if(Date.now()-checkedAt.get(first)<preflightAge-10000)continue;
      const previous=Math.ceil((pool.ready.length+pool.unread)/chunkSize);
      m.remaining+=1+Math.ceil(pool.unread/chunkSize)-previous;
      await send(pool.ready.splice(0));
    }
  }
  async function drainPages(){
    for(const slot of unverified){
      await flushAged();
      if(pauseJob)return;
      const entries=pending.get(slot);
      if(entries.some(e=>e[field]==="pending"))continue;
      const sent=entries.filter(e=>e[field]==="accepted");
      if(sent.length){
        await verifyPage(slot,sent,"verify");
      }else if(fast&&(fast.stable||!deleting(j))){
        fastLeft--;
        if(!fastLeft){m.remaining=Math.max(0,m.remaining-fastBudget);fastBudget=0;}
      }else m.remaining=Math.max(0,m.remaining-1);
      unverified.delete(slot);
    }
  }
  async function send(batch){
    stopIfPaused();
    // Long background suspensions and sparse, mixed changes can age a preflight.
    // Refresh only the affected pages. Entries edited in the meantime are skipped.
    const sources=[...new Set(batch.map(e=>slots.get(e.bookmarkId)))];
    sources.sort((a,b)=>checkedAt.get(a)-checkedAt.get(b));
    for(const slot of sources){
      if(Date.now()-checkedAt.get(slot)<=preflightAge)break;
      if(pauseJob)return;
      const todo=pending.get(slot).filter(e=>e[field]==="pending");
      if(!todo.length)continue;
      await verifyPage(slot,todo,"refresh");
    }
    await pace(deleting(j)?tr("Удаляем указанные теги"):j.undo?tr("Восстанавливаем теги"):tr("Добавляем теги на Pixiv"));
    batch=batch.filter(e=>e[field]==="pending");
    if(!batch.length){m.remaining=Math.max(0,m.remaining-1);return;}
    if(batch.some(e=>Date.now()-checkedAt.get(slots.get(e.bookmarkId))>preflightAge)){
      // On very slow connections a full refresh itself may outlast the window.
      if(batch.length===1)throw Error("expired");
      const mid=Math.ceil(batch.length/2);
      m.remaining++;
      await send(batch.slice(0,mid));
      if(!pauseJob)await send(batch.slice(mid));
      return;
    }
    if(!batch.every(e=>validChange(j,e)))throw Error("damaged");
    for(const e of batch)e[field]="sending";
    await checkpoint(j,batch);
    const t=performance.now();
    let reply;
    activeMeter.waiting=t;
    try{
      stopIfPaused();
      const until=Math.min(...batch.map(e=>checkedAt.get(slots.get(e.bookmarkId))))+preflightAge;
      reply=await submitBatch(batch,deleting(j),signal,until,lookup);
    }catch(e){
      if(!["pause","timeout"].includes(e.message))throw e;
      reply={sent:false,error:e.message};
    }finally{activeMeter.waiting=null;}
    cache=null;
    if(reply.error==="timeout")m.timeouts++;
    if(reply.error==="network")m.networkErrors++;
    m.writeMs+=Math.round(performance.now()-t);
    m.forms+=reply.formReads||0;
    if(reply.sent){
      m.writes++;m.submitted+=batch.length;
      m.largestBatch=Math.max(m.largestBatch,batch.length);
    }
    if(reply.sent)m.remaining=Math.max(0,m.remaining-1);
    if(!reply.sent)for(const e of batch)e[field]="pending";
    if(reply.accepted)for(const e of batch)e[field]="accepted";
    await checkpoint(j,batch);
    if(!reply.accepted)throw Error(reply.error||"api");
    // Keep the minimum gap between request starts. Network time counts
    // towards it. Leave a short settling interval before verifying the write.
    next=Math.max(next,Date.now()+350);
  }
  try{
    const missing=absent.filter(e=>!checkOnly||e[field]!=="pending");
    if(missing.length){
      for(const e of missing)e[field]="conflict";
      await checkpoint(j,missing);
    }
    // A resumed job reconciles all previous sends before issuing any new writes.
    for(const [slot,entries] of recovery){
      await verifyPage(slot,entries,"recovery");
    }
    if(checkOnly)return;
    for(const [slot,entries] of pending){
      await flushAged();
      await verifyPage(slot,entries,"before");
      unverified.add(slot);
      const touched=new Set();
      for(const e of entries){
        const pool=pools.get(JSON.stringify(delta(e)));
        touched.add(pool);
        const size=pool.unread+pool.ready.length;
        pool.unread--;
        if(e[field]==="pending")pool.ready.push(e);
        else if(size%chunkSize===1)m.remaining=Math.max(0,m.remaining-1);
      }
      for(const pool of touched){
        while(pool.ready.length>=chunkSize||(!pool.unread&&pool.ready.length)){
          await send(pool.ready.splice(0,chunkSize));
          if(pauseJob)return;
        }
      }
      await drainPages();
      if(pauseJob)return;
    }
    if(pendingJob(j))throw Error("verify");
  }catch(e){
    if(e.message!=="pause")throw e;
  }finally{
    m.remaining=makeQueue(j,slots).requests;
    finishMeter(j);
  }
}
