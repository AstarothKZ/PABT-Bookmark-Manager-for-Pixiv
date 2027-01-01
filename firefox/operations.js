"use strict";
// Per-account extras are stored outside catalog generations. A re-bookmarked
// work has a different bookmark ID and must never inherit an old trash flag.
const extrasKey="pabtLibrary";
let trashMap=new Map(),localTags=new Set(),extraRevision=null;
const inTrash=r=>!!r.bookmarkId&&!!r.workId&&trashMap.get(r.bookmarkId)===r.workId;
const libraryBlocked=()=>running||writing||writeBlocked()||!db||!state.current||!!state.draft||!!state.uncertain;
function readExtras(){return storeCall(db,"readonly",s=>s.get(extrasKey));}
function loadExtras(extras,data){
  trashMap=new Map();
  localTags=new Set(extras?.labels||[]);
  const bin=new Map(extras?.bin||[]);
  if(bin.size||localTags.size)for(const r of data){
    if(r.bookmarkId&&r.workId&&bin.get(r.bookmarkId)===r.workId)trashMap.set(r.bookmarkId,r.workId);
    if(localTags.size)for(const tag of realTags(r)||[])localTags.delete(tag);
  }
  extraRevision=extras?.revision??null;
}
function packExtras(bin=trashMap,labels=localTags){
  return {bin:[...bin],labels:[...labels],revision:crypto.randomUUID()};
}
async function promoteLabels(){
  if(!localTags.size)return;
  const before=localTags.size;
  for(const row of rows)for(const tag of realTags(row)||[])localTags.delete(tag);
  if(localTags.size===before)return;
  const value=packExtras();
  await storeCall(db,"readwrite",s=>{
    const req=s.get(extrasKey);
    req.onsuccess=()=>{
      if((req.result?.revision??null)!==extraRevision)return;
      s.put(value,extrasKey);extraRevision=value.revision;
    };
  });
}
async function checkLibrarySnapshot(){
  await ensureWritable();
  const [snapshot,job,extras]=await Promise.all([stateOf(db),storeCall(db,"readonly",s=>s.get(jobKey)),readExtras()]);
  if(!state.current||snapshot.current?.id!==state.current.id||snapshot.draft||snapshot.uncertain||
     job?.revision!==journal?.revision||(extras?.revision??null)!==extraRevision)throw Error("stale");
  return snapshot;
}
// Local operations never send a request. Commit trash flags together with the selection.
async function updateExtras(change){
  if(libraryBlocked())return false;
  const bin=new Map(trashMap),labels=new Set(localTags),selection=new Set(chosen);
  change(bin,labels,selection);
  const value=packExtras(bin,labels);
  writing=true;controls();
  try{
    await catalogLock(account,async()=>{
      await checkLibrarySnapshot();
      await storeCall(db,"readwrite",s=>{
        s.put(value,extrasKey);
        if(bin.size)mergeSelection(s,[],bin.keys());
      });
    });
    trashMap=bin;localTags=labels;extraRevision=value.revision;chosen=selection;
    if(!syncTabs())saveLocalSelection();
    notifyPanels("updated");
    return true;
  }catch(e){
    closeLibraryDialogs();showFailure(e);
    return false;
  }finally{writing=false;controls();}
}
const actionTitles={show:"Сделать публичными",hide:"Сделать приватными",bin:"Переместить в корзину",purge:"Удалить навсегда",rename:"Переименовать тег"};
let stopOperation=false;
$("stopOp").onclick=()=>{stopOperation=true;$("stopOp").disabled=true;$("stopOp").textContent=tr("Завершаем группу…");};
$("opStatus").oncancel=e=>{if(writing)e.preventDefault();};
function updateOperation(text,done,total){
  $("opLabel").textContent=text+" · "+fmt(done)+tr(" из ")+fmt(total);
  $("opBar").max=total||1;$("opBar").value=done;
}
function renameActiveFilters([oldName,newName]){
  for(const set of [mineYes,mineNo])if(set.delete(oldName))set.add(newName);
}
function applyRename(data,oldName,newName){
  for(const r of data){
    if(!r.mine?.includes(oldName))continue;
    r.mine=r.mine.map(t=>t===oldName?newName:t);
  }
}
function applyBatch(groups,batch,action){
  const ids=new Set(batch.map(r=>r.bookmarkId)),changed=[];
  for(const scope of sections){
    groups[scope]=groups[scope].filter(r=>{
      if(!ids.has(r.bookmarkId))return true;
      if(action!=="purge")changed.push({...r,scope:action,private:action==="hide"});
      return false;
    });
  }
  if(action!=="purge"){
    groups[action].push(...changed);
    // Compare decimal IDs without the precision loss of Number().
    groups[action].sort((a,b)=>{
      const x=a.bookmarkId||"",y=b.bookmarkId||"";
      return y.length-x.length||(x===y?0:x>y?-1:1);
    });
  }
}
async function runLibraryAction(action,targets,names=[]){
  if(libraryBlocked()||pendingJob(journal)||!targets.length||!["show","hide","purge","rename"].includes(action))return;
  if(action==="purge"&&!targets.every(inTrash))return;
  if(action!=="rename"&&action!=="purge"&&!targets.every(r=>!inTrash(r)&&r.scope!==action))return;
  if(new Set(targets.map(r=>r.bookmarkId)).size!==targets.length)return;
  const total=targets.length;
  closeLibraryDialogs();stopHints();
  writing=true;controls();stopOperation=false;
  $("opTitle").textContent=tr(actionTitles[action]);
  $("stopOp").hidden=action==="rename"||total<=100;
  $("stopOp").disabled=false;$("stopOp").textContent=tr("Остановить после группы");
  $("closeOp").hidden=true;
  updateOperation(tr("Подготовка"),0,total);$("opStatus").showModal();
  let done=0,failure;
  try{
    await catalogLock(account,async()=>{
      const snapshot=await checkLibrarySnapshot();
      if(Math.max(snapshot.retryAfter||0,journal?.retryAfter||0,Number(preference("hintPause","0")))>Date.now())throw Error("rate");
      const data=await loadRows(db,snapshot.current);
      const groups=splitCatalog(data),byId=new Map(data.map(r=>[r.bookmarkId,r]));
      for(const target of targets){
        const saved=byId.get(target.bookmarkId);
        if(!sameBookmark(target,saved)||!target.bookmarkId||!target.workId||
           (action!=="rename"&&action!=="purge"&&saved.unavailable))throw Error("stale");
      }
      let next=0,uncertain=false;
      const signal=new AbortController().signal;
      const pace=async()=>{if(next>Date.now())await sleep(next-Date.now());next=Date.now()+requestGap;};
      async function read(scope,offset=0,tag=""){
        await pace();
        const reply=await requestPixiv(account,scope,offset,catalogPageSize,null,{compact:true,signal,tag});
        if(!Number.isSafeInteger(reply.total)||!Array.isArray(reply.rows)||
           reply.rows.length!==Math.min(catalogPageSize,reply.total-offset))throw Error("shape");
        return reply;
      }
      async function submit(batch,started){
        await pace();
        if(stopOperation)return false;
        // If the tab closes after dispatch, a full read must reconcile Pixiv
        // before the next write. Never replay a possibly accepted deletion.
        snapshot.uncertain={action,started:Date.now()};
        await saveState(db,snapshot);
        uncertain=true;
        const result=await dispatchWrite(batch,action,names,signal,started+preflightAge);
        if(!result.sent){uncertain=false;delete snapshot.uncertain;}
        if(!result.accepted)throw Error(result.error==="expired"?"actionExpired":result.error||"api");
        next=Date.now()+requestGap;
        return true;
      }
      async function tagIndex(scope,tag,expected,oldName){
        let offset=0;
        const seen=new Set();
        do{
          const reply=await read(scope,offset,tag);
          if(reply.total!==expected.size)return false;
          for(const r of reply.rows){
            const prior=expected.get(r.bookmarkId);
            if(!sameBookmark(r,prior)||seen.has(r.bookmarkId)||r.private!==prior.private||
               !sameTags(realTags(r),prior.mine?.map(t=>t===oldName?tag:t)))return false;
            seen.add(r.bookmarkId);
          }
          offset+=reply.rows.length;
        }while(offset<expected.size);
        return true;
      }
      async function rename(){
        const [oldName,newName]=names;
        let started=Date.now();
        const scopes=sections.map(scope=>[scope,new Map(groups[scope].filter(r=>r.mine?.includes(oldName)).map(r=>[r.bookmarkId,r]))]);
        if(scopes.reduce((n,[,map])=>n+map.size,0)!==total)throw Error("tagMismatch");
        updateOperation(tr("Проверяем оба раздела"),0,total);
        for(const [scope,map] of scopes){
          if(!await tagIndex(scope,oldName,map,oldName)||!await tagIndex(scope,newName,new Map(),newName))throw Error("tagMismatch");
        }
        // A tag may cover more than 100 pages. Reconfirm the membership counts
        // immediately before dispatch if the page-by-page pass took a long time.
        if(Date.now()-started>preflightAge-30000){
          started=Date.now();
          for(const [scope,map] of scopes){
            if((await read(scope,0,oldName)).total!==map.size||(await read(scope,0,newName)).total!==0)
              throw Error("tagMismatch");
          }
        }
        if(!await submit([targets[0]],started))return;
        updateOperation(tr("Ожидаем переименования на Pixiv"),0,total);
        for(const [scope,map] of scopes){
          if(!map.size)continue;
          let ready=false;
          for(let attempt=0;attempt<10;attempt++){
            if((await read(scope,0,oldName)).total===0){ready=true;break;}
            await sleep(1200);
          }
          if(!ready||!await tagIndex(scope,newName,map,oldName))throw Error("reconcile");
        }
        applyRename(data,oldName,newName);
        done=total;uncertain=false;delete snapshot.uncertain;
      }
      // Verify positional IDs and counts before sending, then check the
      // affected source and destination pages against the expected result.
      async function checkPage(scope,offset,strict){
        const list=groups[scope];
        offset=list.length?Math.min(offset,Math.floor((list.length-1)/catalogPageSize)*catalogPageSize):0;
        const page=await read(scope,offset);
        if(page.total!==list.length)throw Error("shifted");
        for(const [i,row] of page.rows.entries()){
          const local=list[offset+i];
          if(!sameBookmark(row,local)||row.private!==null&&row.private!==(scope==="hide"))throw Error("shifted");
          if(strict.has(row.bookmarkId)){
            const missing=action==="purge"&&inTrash(local)&&!!local.unavailable;
            if(!!row.unavailable!==missing||row.private!==local.private||(!missing&&row.private!==(scope==="hide"))||
               !sameTags(operationTags(row,missing),operationTags(local,missing)))throw Error("shifted");
          }
        }
      }
      async function move(){
        for(const scope of sections){
          const selected=new Set(targets.filter(t=>t.scope===scope).map(t=>t.bookmarkId));
          // Start at the end so removing a later record never shifts a pending index.
          const order=groups[scope].map((r,i)=>[r,i]).filter(([r])=>selected.has(r.bookmarkId)).reverse();
          while(order.length&&!stopOperation){
            // Cap both the number of IDs and the number of sparse source pages.
            const sourcePages=new Set();
            let count=0;
            for(const [,index] of order){
              sourcePages.add(Math.floor(index/catalogPageSize));
              if(sourcePages.size>50||count>=100)break;
              count++;
            }
            const parts=order.splice(0,count),batch=parts.map(([r])=>r);
            const strict=new Set(batch.map(r=>r.bookmarkId));
            const offsets=new Set(parts.map(([,i])=>Math.floor(i/catalogPageSize)*catalogPageSize));
            const started=Date.now();
            updateOperation(tr("Проверяем выбранные закладки"),done,total);
            for(const offset of offsets){
              if(stopOperation)return;
              await checkPage(scope,offset,strict);
            }
            if(action!=="purge")await checkPage(action,0,new Set());
            updateOperation(tr("Отправляем изменения"),done,total);
            if(!await submit(batch,started))return;
            applyBatch(groups,batch,action);
            updateOperation(tr("Проверяем результат на Pixiv"),done,total);
            const after=new Set([...offsets].map(i=>groups[scope].length?Math.min(i,Math.floor((groups[scope].length-1)/catalogPageSize)*catalogPageSize):0));
            for(const offset of after)await checkPage(scope,offset,strict);
            if(action!=="purge"){
              const dest=new Set();
              groups[action].forEach((r,i)=>{if(strict.has(r.bookmarkId))dest.add(Math.floor(i/catalogPageSize)*catalogPageSize);});
              for(const offset of dest)await checkPage(action,offset,strict);
            }
            done+=batch.length;
            uncertain=false;delete snapshot.uncertain;
          }
        }
      }
      try{
        if(action==="rename")await rename();else await move();
      }catch(e){
        failure=e;
        if(e.message==="rate")snapshot.retryAfter=Date.now()+300000;
      }
      if(uncertain){
        await saveState(db,snapshot);
        failure=Error("reconcile");
      }else if(done){
        const nextData=[...groups.show,...groups.hide];
        const valid=new Set(nextData.map(r=>r.bookmarkId));
        const bin=new Map([...trashMap].filter(([id])=>valid.has(id)));
        await commitCatalog(snapshot.current,nextData,{},s=>{
          if(snapshot.retryAfter>Date.now()){
            const req=s.get("state");
            req.onsuccess=()=>s.put({...req.result,retryAfter:snapshot.retryAfter},"state");
          }
          s.put(packExtras(bin),extrasKey);
        });
        if(action==="rename")renameActiveFilters(names);
      }else await saveState(db,snapshot);
    });
  }catch(e){failure=e;}
  finally{
    try{await reload(true);}catch(e){state.uncertain=true;failure=e;}
    notifyPanels("updated");
    writing=false;controls();planHints();
    $("stopOp").hidden=true;$("closeOp").hidden=false;
    const message=failure?(tr(faults[failure.message])||tr(faults.storage)):done===total?tr("Готово"):tr("Остановлено");
    updateOperation(message,done,total);
    $("opLabel").classList.toggle("danger",!!failure);
    $("closeOp").focus();
  }
}
