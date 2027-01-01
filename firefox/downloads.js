"use strict";
// A preview freezes the selection and file names for the whole queue.
let activeDownload=null;
function canDownload(r){
  return !!r&&!r.unavailable&&!inTrash(r)&&/^[1-9]\d{0,19}$/.test(r.workId)&&!!r.novel===novelMode;
}
function folderName(text,limit=72){
  const safe=String(text||"").normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"_")
    .replace(/\.{2,}/g,"_").replace(/\s+/g," ").trim().replace(/^\.+/,"");
  const short=Array.from(safe).slice(0,limit).join("").replace(/[ .]+$/,"");
  return /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])([ .]|$)/i.test(short)?"_"+short:short;
}
function downloadPlan(works){
  const authors=new Map(),used=new Set();
  for(const r of works){
    if(!/^[1-9]\d{0,19}$/.test(r.authorId))continue;
    const author=authors.get(r.authorId)||{count:0,name:folderName(r.author,44)};
    author.count++;authors.set(r.authorId,author);
  }
  for(const [id,a] of authors)if(a.count>1){
    a.folder=(a.name||tr("Автор"))+" ["+id+"]";
    used.add(a.folder.toLowerCase());
  }
  return works.map(r=>{
    const author=authors.get(r.authorId)?.folder;
    const root=author?author+"/":"";
    const title=folderName(workTitle(r))||r.workId;
    let path=root+title;
    if(used.has(path.toLowerCase()))path+=" ["+r.workId+"]";
    while(used.has(path.toLowerCase()))path+="_";
    used.add(path.toLowerCase());
    return {r,folder:path,stem:path+"/"+r.workId+"_P"};
  });
}
function previewFilename(entry,config){
  const {r,stem}=entry;
  if(r.novel)return stem+"0.txt";
  if(r.kind===2)return stem+(config.webm?"0.webm":"0.zip + JSON");
  const urls=pagesCache.get(r.workId),ext=urls?.[0]?.original?.match(/\.(jpe?g|png|gif|webp|avif)(?:\?|$)/i)?.[1];
  return stem+"0"+(ext?"."+ext:"")+(r.pages>1?"  –  P"+(r.pages-1):"");
}
function openDownloads(single=null,resume=null){
  if(!downloadsEnabled()||activeDownload||writing||running)return;
  hideMore();
  if(transferState&&!resume){showLedger().catch(showFailure);return;}
  const config=resume?.task.config||captureDestination();
  const skip=$("skipThis");skip.checked=!resume&&$("skipSaved").checked;skip.disabled=false;
  $("downloadNote").textContent=config.display+(resume?.rejected?.length?
    " · "+tr("Изменены или недоступны")+" · "+fmt(resume.rejected.length):"");
  const selected=r=>chosen.has(r.bookmarkId)&&canDownload(r);
  const visible=single?[single].filter(canDownload):results.filter(selected);
  const known=new Set(visible);
  const hidden=single||resume?[]:rows.filter(r=>!known.has(r)&&selected(r));
  const other=$("includeOther"),start=$("startDownload"),cancel=$("cancelDownload"),modal=$("downloadDialog");
  $("includeOtherLine").hidden=!hidden.length;
  $("includeOtherText").textContent=tr("Включить скрытые фильтрами работы · ")+fmt(hidden.length);
  other.checked=false;other.disabled=false;
  start.hidden=false;cancel.disabled=false;cancel.textContent=tr("Отмена");
  $("closeDownloads").disabled=false;$("downloadBar").hidden=true;
  const status=$("downloadStatus");
  status.classList.remove("danger");
  let plan=[];
  function renderPlan(){
    const all=other.checked?[...visible,...hidden]:visible;
    const dupes=resume?0:all.filter(r=>downloadIndex.has(keyFor(r,config))).length;
    $("skipLine").hidden=!dupes;
    $("skipText").textContent=tr("Пропускать скачанное")+" · "+fmt(dupes);
    plan=resume?resume.plan:downloadPlan(skip.checked?all.filter(r=>!downloadIndex.has(keyFor(r,config))):all);
    listWorks($("downloadPaths"),plan,item=>{
      const line=el("div","savePath");
      line.append(icon(item.r.novel?"book":item.r.kind===2?"play":"picture"),el("bdi","",previewFilename(item,config)));
      return line;
    });
    status.textContent=config.invalid?tr("Выберите папку заново или сбросьте путь."):
      !plan.length&&dupes?tr("Эти работы уже скачаны. Снимите отметку для повторной загрузки."):!plan.length?tr("Все подходящие работы скрыты фильтрами."):
      "";
    start.disabled=config.invalid||!plan.length;
    labelButton("startDownload",tr("Скачать")+" · "+fmt(plan.length),"download");
  }
  skip.onchange=other.onchange=renderPlan;renderPlan();
  cancel.onclick=()=>{
    if(!activeDownload){modal.close();return;}
    cancel.disabled=true;activeDownload.abort();
  };
  start.onclick=async()=>{
    if(!downloadsEnabled()||!plan.length||writing||running||activeDownload)return;
    if(resume?.rejected?.length&&!confirm(tr("Исключить недоступные и изменённые работы из очереди и скачать остальные?")+" ("+fmt(resume.rejected.length)+")"))return;
    const ctrl=new AbortController();
    activeDownload=ctrl;other.disabled=true;start.hidden=true;$("closeDownloads").disabled=true;
    const bar=$("downloadBar");bar.max=plan.length;bar.value=0;bar.hidden=false;
    skip.disabled=true;cancel.textContent=tr("Пауза");
    try{
      await allowDestination(config);
      if(config.zip){
        const free=await spaceAvailable();
        if(free!==null&&free<128*1048576&&!confirm(tr("Для общего ZIP мало свободного места. Всё равно продолжить?")))return;
      }
      await transferLock(async()=>{
        if(ctrl.signal.aborted)return;
        await transferBegin(plan,config,resume?.task.id,skip.checked,resume?.rejected);
        await runDownloadBatch(plan,config,ctrl,status,bar);
      });
    }catch(e){
      status.classList.add("danger");
      status.textContent=e.message==="permission"?tr("Браузер не разрешил скачивание."):tr(faults[e.message])||tr("Не удалось начать скачивание.");
    }finally{
      try{await loadTransfers();notifyPanels("downloads");}catch{status.textContent=tr(faults.storage);}
      if(transferState)status.textContent+=" "+tr("Продолжение доступно в истории загрузок.");
      activeDownload=null;
      cancel.disabled=false;cancel.textContent=tr("Закрыть");$("closeDownloads").disabled=false;
    }
  };
  modal.showModal();
}
// At most two works are prepared at a time. Page N+1 can load while N
// is being saved. Writes always follow the frozen gallery order.
function preparedParts(r){
  if(!transferState)return [];
  const parts=Array.from(partGroups.get(r.workId)||[]);
  return parts.sort((a,b)=>parseInt(a)-parseInt(b));
}
function prepareDownload(item,signal){
  const r=item.r;
  async function prepare(){
    if(!canDownload(r)||!rows.includes(r)||!downloadsEnabled())throw Error("stale");
    const parts=preparedParts(r);
    const needed=r.novel?1:r.kind===2?transferState?.config.webm?1:2:r.pages;
    if(needed&&parts.length===needed)return {staged:parts};
    if(r.novel){
      const data=await getNovel(r,signal);
      return {text:plainNovel(data.content)};
    }
    if(r.kind===2){
      const meta=await requestPixiv(account,"ugoira_meta",0,10,r.workId,{signal});
      const archive=await mediaBlob(mediaAddress(meta.originalSrc,true)||meta.src,signal,"zip");
      return {meta,archive};
    }
    const pages=pagesCache.get(r.workId)||(await requestPixiv(account,"pages",0,10,r.workId,{signal})).pages;
    if(!pages?.length||r.pages&&pages.length!==r.pages)throw Error("shape");
    const page=async index=>{
      if(signal.aborted)throw Error("pause");
      const saved=parts.find(suffix=>suffix.startsWith(index+"."));
      if(saved)return {suffix:saved};
      const src=mediaAddress(pages[index]?.original);
      if(!src)throw Error("shape");
      const ext=new URL(src).pathname.split(".").pop().toLowerCase();
      return {blob:await mediaBlob(src,signal,"image"),suffix:index+"."+ext};
    };
    return {count:pages.length,first:await page(0),page};
  }
  return prepare();
}
async function runDownloadBatch(plan,config,ctrl,status,bar){
  const signal=ctrl.signal,errors=[];
  let done=0,files=0,stopped="",zip=null,committed=false,readyAt=0;
  let fatal=null;
  const queued=new Map();
  function prefetch(index){
    if(index>=plan.length||queued.has(index)||fatal||signal.aborted)return;
    const start=Math.max(Date.now(),readyAt);
    readyAt=start+1050;
    const task=interruptibleWait(Math.max(0,start-Date.now()),signal).then(()=>{
      if(fatal||signal.aborted)throw Error("pause");
      return prepareDownload(plan[index],signal);
    }).catch(error=>{
      if(error.message==="HTTP 429"||error.message==="rate")fatal=Error("rate");
      return {error};
    });
    queued.set(index,task);
  }
  const check=()=>{
    if(signal.aborted||!downloadsEnabled())throw Error("pause");
    if(fatal)throw fatal;
  };
  try{
    if(!transferState)await allowDestination(config);check();
    if(config.zip){
      try{zip=await startArchive(signal,transferState);}catch{throw Error("disk");}
    }
    for(let i=0;i<plan.length;i++){
      check();
      prefetch(i);prefetch(i+1);
      const {r,stem}=plan[i];
      const show=detail=>{status.textContent=fmt(i+1)+" / "+fmt(plan.length)+" · "+workTitle(r)+detail;};
      show("");
      try{
        const data=await queued.get(i);
        queued.delete(i);check();
        if(data.error)throw data.error;
        async function save(blob,suffix){
          check();
          const cached=completedPart(r,suffix);
          if(zip){
            if(cached)blob=await storeCall(db,"readonly",s=>s.get(blobRange+"/"+cached.key));
            if(!blob?.size)throw Error("storage");
            if(!cached)await markFile(r,suffix,blob,stem+suffix);
            try{await zip.add(stem+suffix,blob);}catch{throw Error("disk");}
          }else if(!cached){
            await writeDestination(config,stem+suffix,blob,signal);
            await markFile(r,suffix,null,stem+suffix);
          }
          files++;
        }
        if(data.staged){
          for(const suffix of data.staged)await save(null,suffix);
        }else if(r.novel){
          await save(new Blob(["\ufeff",data.text],{type:"text/plain;charset=utf-8"}),"0.txt");
        }else if(r.kind===2){
          if(config.webm){
            let video;
            try{
              video=await animationWebM(data.archive,data.meta,signal,(num,total)=>show(" · WebM "+num+" / "+total));
            }catch{throw Error("webm");}
            await save(video,"0.webm");
          }else{
            await save(data.archive,"0.zip");
            await save(new Blob([JSON.stringify({frames:data.meta.frames},null,2)],{type:"application/json"}),"0.json");
          }
        }else{
          let part=data.first;
          for(let index=0;index<data.count;index++){
            check();
            show(data.count>1?" · P"+index+" / P"+(data.count-1):"");
            const next=index+1<data.count?interruptibleWait(240,signal).then(()=>data.page(index+1)).catch(error=>({error})):null;
            await save(part.blob,part.suffix);
            part=await next;
            if(part?.error)throw part.error;
          }
        }
        if(!zip)await markWork(plan[i],config);
        done++;
      }catch(e){
        if(signal.aborted)throw Error("pause");
        if(e.message==="HTTP 429"||mediaCooldown>Date.now()||fatal)throw Error("rate");
        if(["storage","space","stale","denied","redirect","rate","pause","permission","disk","cancelled","timeout","network"].includes(e.message))throw e;
        errors.push(r.workId+" · "+(e.message==="webm"?tr("Ошибка WebM. Выберите ZIP в настройках загрузки."):
          tr(faults[e.message])||tr("Не удалось загрузить файл. Откройте работу на Pixiv.")));
      }
      bar.value=i+1;
    }
    if(!zip&&done===plan.length)await transferFinish(plan,config);
    if(zip&&files&&done===plan.length){
      check();status.textContent=tr("Сохраняем архив…");
      let blob;
      try{blob=await zip.finish();}catch{throw Error("disk");}
      const finalName=await writeDestination(config,config.name,blob,signal);
      if(finalName)$("downloadNote").textContent=destinationText(config.dir,config.prefix)+finalName;
      committed=true;await transferFinish(plan,config,finalName||config.name);
    }
  }catch(e){
    if(e.message==="space")warnSpace();
    stopped=signal.aborted||["pause","cancelled"].includes(e.message)?tr("Остановлено"):
      e.message==="permission"?tr("Браузер не разрешил скачивание."):
      e.message==="destination"?tr("Выберите папку заново или сбросьте путь."):
      e.message==="disk"?tr("Не удалось сохранить файл. Проверьте папку загрузок."):
      tr(faults[e.message])||tr("Не удалось начать скачивание.");
    ctrl.abort();
  }finally{
    await zip?.cleanup();
    if(config.zip&&!committed){
      done=files=0;stopped=[stopped,tr("Архив не сохранён.")].filter(Boolean).join(" ");
    }
    status.classList.toggle("danger",!!errors.length||!!stopped);
    status.textContent=[stopped,tr("Скачано работ")+" · "+fmt(done)+" / "+fmt(plan.length),tr("Файлов")+" · "+fmt(files)].filter(Boolean).join("  ·  ");
    if(errors.length)listWorks($("downloadPaths"),errors,reason=>el("p","danger",reason));
  }
}

$("downloadDialog").oncancel=e=>{if(activeDownload){e.preventDefault();$("cancelDownload").click();}};
$("downloadDialog").onclose=()=>{
  if($("downloadDialog").open)return;
  $("downloadPaths").replaceChildren();
  $("skipThis").onchange=$("startDownload").onclick=$("includeOther").onchange=$("cancelDownload").onclick=null;
};
$("saveWork").onclick=()=>openDownloads(currentWork);
$("savePicked").onclick=()=>openDownloads();

// Keep at most one original in flight. Release the object URL only after Chrome
// reports completion or an interruption, including downloads that finish instantly.
async function saveBlob(blob,filename,signal){
  if(signal.aborted)throw Error("pause");
  const api=browser.downloads,url=URL.createObjectURL(blob);
  try{
    const id=await api.download({url,filename,conflictAction:"uniquify",saveAs:false});
    await new Promise((resolve,reject)=>{
      let finished=false;
      const end=code=>{
        if(finished)return;
        finished=true;clearTimeout(timeout);
        api.onChanged.removeListener(onChange);signal.removeEventListener("abort",cancel);
        if(code)reject(Error(code));else resolve();
      };
      const cancel=()=>{
        api.cancel(id).catch(()=>{});end("cancelled");
      };
      const check=(state,error)=>{
        if(state==="complete")end();
        if(state==="interrupted")end(error==="USER_CANCELED"?"cancelled":"disk");
      };
      const onChange=delta=>{if(delta.id===id)check(delta.state?.current,delta.error?.current);};
      const timeout=setTimeout(()=>{api.cancel(id).catch(()=>{});end("timeout");},Math.max(180000,Math.min(3600000,blob.size/1024)));
      api.onChanged.addListener(onChange);
      if(signal.aborted){cancel();return;}
      signal.addEventListener("abort",cancel,{once:true});
      api.search({id}).then(([d])=>{if(d)check(d.state,d.error);},()=>end("disk"));
    });
  }catch(e){
    if(["cancelled","pause","timeout"].includes(e.message))throw e;
    throw Error("disk");
  }finally{URL.revokeObjectURL(url);}
}
