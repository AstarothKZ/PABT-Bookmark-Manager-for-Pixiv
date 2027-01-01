"use strict";
// Rebuild the same catalog pages used by the normal loader and tag journal.
// Never expose mixed generations, even when disk space runs out mid-commit.
function splitCatalog(data){
  const sectionsData={show:[],hide:[]};
  const seen=new Set();
  for(const row of data){
    const key=itemKey(row);
    if(!sections.includes(row.scope)||row.private!==null&&row.private!==(row.scope==="hide")||
       (!key&&!row.unavailable)||key&&seen.has(key))throw Error("needFull");
    if(key)seen.add(key);
    sectionsData[row.scope].push(row);
  }
  return sectionsData;
}
async function commitCatalog(previous,data,extra={},append=null){
  const grouped=splitCatalog(data);
  const run={...previous,...extra,id:crypto.randomUUID(),first:{},counts:{},totals:{}};
  const pages=[];
  for(const [index,scope] of sections.entries()){
    const section=grouped[scope];
    run.first[scope]=fingerprint(section);
    run.counts[scope]=run.totals[scope]=section.length;
    for(let i=0;i<section.length;i+=catalogPageSize){
      const key=run.id+"/"+index+"/"+String(i).padStart(10,"0");
      const records=section.slice(i,i+catalogPageSize).map((row,j)=>({...row,order:i+j}));
      pages.push([key,records]);
    }
  }
  await storeCall(db,"readwrite",s=>{
    if(previous.id)s.delete(rangeOf(previous.id));
    for(const [key,records] of pages)s.put(records,key);
    s.put({current:run,draft:null},"state");
    append?.(s);
  });
  return run;
}
function sameBookmark(a,b){
  return !!a&&!!b&&a.bookmarkId===b.bookmarkId&&a.workId===b.workId&&a.scope===b.scope;
}
async function quickRefresh(hooks){
  return catalogLock(account,async()=>{
    const snapshot=await stateOf(db),old=snapshot.current;
    await ensureWritable();
    if(!old||snapshot.draft||snapshot.uncertain||old.id!==state.current?.id)throw Error("stale");
    if(Math.max(snapshot.retryAfter||0,journal?.retryAfter||0,Number(preference("hintPause","0")))>Date.now())throw Error("rate");
    const start=performance.now(),previous=await loadRows(db,old),prior=splitCatalog(previous);
    const stats={reads:0,readMs:0,elapsedMs:0,added:0,reused:0,retries:0};
    const merged=[],heads=[],run=newRun();
    const fetchPage=syncPageReader(account,run,hooks,stats);
    async function read(scope,offset,limit){
      const reply=await fetchPage(scope,offset,limit);
      if(reply.rows.length!==Math.min(limit,reply.total-offset)||
         reply.rows.some(r=>r.scope!==scope)||
         (run.totals[scope]!==null&&run.totals[scope]!==reply.total))throw Error("needFull");
      return reply;
    }
    function step(label){hooks.progress(run,label,stats);}
    try{
      for(const scope of sections){
        const known=prior[scope],fresh=[];
        const label=()=>tr("Быстрое обновление · ")+sectionTitle(scope).toLowerCase();
        step(label);
        const first=await read(scope,0,catalogPageSize);
        run.totals[scope]=first.total;
        const added=first.total-known.length;
        if(added<0)throw Error("needFull");
        fresh.push(...first.rows);
        // A matching head alone is not sufficient when a deletion reduced the net growth.
        // Match a window inside the old prefix at precisely the expected displacement.
        while(fresh.length<first.total&&fresh.length<added+20){
          run.counts[scope]=fresh.length;step(label);
          fresh.push(...(await read(scope,fresh.length,catalogPageSize)).rows);
        }
        const overlap=fresh.length-added;
        if(overlap<0||!fresh.slice(added).every((r,i)=>sameBookmark(r,known[i])))throw Error("needFull");
        let remainder=known.slice(overlap);
        if(fresh.length<first.total){
          if(!fresh.slice(added).some(r=>r.bookmarkId))throw Error("needFull");
          const tail=await read(scope,first.total-10,10);
          if(!tail.rows.every((r,i)=>sameBookmark(r,known[known.length-10+i])))throw Error("needFull");
          const reread=Math.min(remainder.length,tail.rows.length);
          remainder.splice(-reread,reread,...tail.rows.slice(-reread));
          heads.push([scope,first.rows.slice(0,10)]);
        }else if(first.total>catalogPageSize)heads.push([scope,first.rows.slice(0,10)]);
        stats.added+=added;
        stats.reused+=remainder.filter((r,i)=>r===known[i+overlap]).length;
        for(const row of fresh)merged.push(row);
        for(const row of remainder)merged.push(row);
        run.counts[scope]=first.total;step(label);
      }
      for(const [scope,head] of heads){
        step(()=>tr("Проверяем начало списка"));
        const page=await read(scope,0,10);
        if(!page.rows.every((r,i)=>sameBookmark(r,head[i])))throw Error("needFull");
      }
      if(hooks.signal.aborted)throw Error("pause");
      stats.elapsedMs=Math.round(performance.now()-start);
      const archive=await storeCall(db,"readonly",s=>s.get(recordMapKey));
      const diff=compareCollections(previous,merged,archive||[],"quick",old.finished,merged.length-stats.reused);
      if(hooks.signal.aborted)throw Error("pause");
      await commitCatalog(old,merged,{mode:"quick",finished:Date.now(),fullAt:old.fullAt||old.finished,syncStats:stats},s=>saveChanges(s,diff));
      return "quick";
    }catch(e){
      if(e.message==="pause")return "cancelled";
      if(schemaFaults.includes(e.message))await setWriteLock(e.message);
      if(e.message==="rate"){snapshot.retryAfter=Date.now()+300000;await saveState(db,snapshot);}
      throw e;
    }
  });
}
