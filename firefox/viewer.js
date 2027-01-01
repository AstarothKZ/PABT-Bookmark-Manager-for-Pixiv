"use strict";
let position=0, slide=0, currentWork=null, assetList=null, reader=null, frameUrls=[], animationTimer=null, playing=false;
const pagesCache=new Map();
function loadingStatus(text){
  $("loadText").dataset.busy="true";$("loadText").textContent=text;
}
function stopMedia(){
  resetNovel();reader?.abort(); clearTimeout(animationTimer); playing=false;
  $("frame").replaceChildren();$("frame").classList.remove("fullSize");
  for(const url of frameUrls)URL.revokeObjectURL(url);
  frameUrls=[];delete $("loadText").dataset.busy;$("loadText").textContent="";
}
function urlFor(blob){const url=URL.createObjectURL(blob);frameUrls.push(url);return url;}
function buttons(){
  const r=currentWork;
  $("position").textContent=tr("Работа ")+fmt(position+1)+tr(" из ")+fmt(results.length);
  $("backWork").disabled=position===0;$("nextWork").disabled=position===results.length-1;
  $("pageTools").hidden=novelMode||!(r.pages>1&&!r.unavailable&&r.type!==2&&reader);
  $("pageNum").textContent=(slide+1)+" / "+(assetList?.length||r.pages);
  $("backPage").disabled=slide===0;$("nextPage").disabled=slide+1>=(assetList?.length||r.pages);
  $("full").hidden=novelMode||r.type===2||!reader;
  $("play").hidden=r.type!==2||!reader;
  $("pick").hidden=r.unavailable;
  $("pick").disabled=!r.bookmarkId||r.unavailable;
  labelButton("pick",chosen.has(r.bookmarkId)?tr("Снять выделение"):tr("Выбрать"),"check");
  labelButton("play",playing?tr("Остановить"):tr("Воспроизвести"),playing?"pause":"play");
}
function displayError(e){
  delete $("loadText").dataset.busy;
  $("loadText").textContent=tr(faults[e.message])||tr("Не удалось загрузить файл. Откройте работу на Pixiv.");
}
function insertImage(src){
  const img=el("img");img.alt=currentWork.title;
  img.onerror=()=>{if(img.isConnected)delete $("loadText").dataset.busy;if(img.isConnected)$("loadText").textContent=tr("Не удалось показать изображение.");};
  img.onload=()=>{if(img.isConnected){delete $("loadText").dataset.busy;$("loadText").textContent="";}};
  // The full-size image can be panned with a mouse even without visible scrollbars.
  const frame=$("frame");let drag=null,moved=false;
  img.draggable=false;
  img.onpointerdown=e=>{
    moved=false;
    if(e.pointerType!=="mouse"||e.button!==0||!frame.classList.contains("fullSize"))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:frame.scrollTop};
    img.setPointerCapture(e.pointerId);
  };
  img.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!moved&&Math.hypot(dx,dy)<4)return;
    moved=true;img.style.cursor="grabbing";
    frame.scrollTo(drag.left-dx,drag.top-dy);
  };
  img.onlostpointercapture=()=>{drag=null;img.style.cursor="";};
  img.onclick=()=>{
    if(moved)return;
    if(!frame.classList.toggle("fullSize"))frame.scrollTo(0,0);
  };
  img.src=src;$("frame").replaceChildren(img);
}
async function loadSlide(original=false){
  stopMedia();reader=new AbortController();
  const signal=reader.signal,r=currentWork;
  buttons();
  loadingStatus(tr("Загрузка…"));
  $("full").disabled=true;
  labelButton("full",original?tr("Обычный размер"):tr("Оригинал"),"large");
  $("full").dataset.big=String(original);
  try{
    if(novelMode){await showNovel(r,signal);return;}
    if(r.type===2){
      insertImage(urlFor(await mediaForView(r.thumb,signal,"thumb")));return;
    }
    if(!assetList){
      const response=await requestPixiv(account,"pages",0,10,r.workId,{signal});
      if(signal.aborted)return;
      assetList=response.pages;
      pagesCache.set(r.workId,assetList);
      if(pagesCache.size>80)pagesCache.delete(pagesCache.keys().next().value);
    }
    if(!assetList[slide])throw Error("shape");
    const media=assetList[slide];
    const blob=await mediaForView(original?media.original:(media.normal||media.original),signal,"image");
    insertImage(urlFor(blob));
  }catch(e){
    if(signal.aborted)return;
    if(!novelMode&&!original&&!slide&&r.type!==2&&mediaAddress(r.thumb)){
      try{
        insertImage(urlFor(await mediaForView(r.thumb,signal,"thumb")));
        $("frame").firstChild.onload=()=>{if(!signal.aborted){
          delete $("loadText").dataset.busy;
          $("loadText").textContent=tr("Доступна только миниатюра.");
        }};
      }catch{if(!signal.aborted)displayError(e);}
    }else displayError(e);
  }finally{if(!signal.aborted){$("full").disabled=false;buttons();}}
}
async function mediaForView(src,signal,mode){
  const blob=await mediaBlob(src,signal,mode);
  if(signal.aborted)throw Error("closed");
  return blob;
}
async function animateWork(){
  if(playing){loadSlide();return;}
  stopMedia();reader=new AbortController();const signal=reader.signal;
  playing=true;buttons();loadingStatus(tr("Загрузка анимации…"));
  try{
    const meta=await requestPixiv(account,"ugoira_meta",0,10,currentWork.workId,{signal});
    if(signal.aborted)return;
    const archive=await mediaForView(meta.src,signal,"zip");
    const frames=await animationFrames(archive,meta.frames,signal);
    if(signal.aborted)return;
    const urls=frames.map(f=>urlFor(f.blob));
    const img=el("img");img.alt=currentWork.title;$("frame").append(img);
    let at=0;
    img.onerror=()=>{if(!signal.aborted){playing=false;buttons();displayError(Error("frame"));}};
    img.onload=()=>{
      if(signal.aborted)return;
      $("loadText").textContent="";
      animationTimer=setTimeout(()=>{at=(at+1)%urls.length;img.src=urls[at];},frames[at].delay);
    };
    img.src=urls[0];
  }catch(e){if(!signal.aborted){playing=false;buttons();displayError(e);}}
}
function workControls(message=""){
  const r=currentWork;
  if(!r)return;
  const busy=libraryBlocked()||pendingJob(journal);
  const known=operationTags(r,true);
  const locked=!!busy||!hasBookmarkPair(r)||!known||inTrash(r);
  $("saveWork").hidden=!downloadsEnabled()||!canDownload(r);
  $("saveWork").disabled=running||writing;
  $("workSearch").hidden=!canSearchWork(r);
  $("workSearch").title=tr("Найти в браузере · pixiv ")+r.workId;
  $("workTrash").disabled=locked;
  $("workAdd").disabled=locked||known?.length>=10;
  $("workAdd").title=known?.length>=10?tr("Достигнут лимит в 10 тегов"):tr("Добавить тег к этой закладке");
  $("myTags").replaceChildren();
  for(const tag of known||[]){
    const chip=btn("","pill plus removeWorkTag",()=>editWorkTags(r,tag),tr("Снять тег «")+tag+tr("» с этой закладки"));
    chip.append(el("span","",tag),icon("x"));chip.disabled=locked||!validLabel(tag);
    $("myTags").append(chip);
  }
  if(!known?.length)$("myTags").textContent=known?tr("Без моих тегов"):tr("Нет данных о тегах");
  $("workMessage").textContent=message||(busy?tr("Завершите текущую операцию, чтобы изменить закладку."):
      locked?tr("Для изменений нужны ID работы, ID закладки и данные о тегах."):"");
}
$("workSearch").onclick=()=>searchWork(currentWork);
$("workAdd").onclick=()=>editWorkTags(currentWork);
$("workTrash").onclick=()=>prepareAction("bin",{single:currentWork});

// Keep the current image, page and zoom when a verified tag edit does not
// remove the work from the active filter. Keep ordinary gallery selection intact.
function finishWorkEdit(job){
  if(!$("viewer").open||!currentWork||job?.area!=="single")return;
  const index=results.indexOf(currentWork);
  const success=job.items.length===1&&job.items[0].status==="done"&&!job.error;
  if(index<0){
    $("viewer").close();
    if(success)notice(tr("Теги изменены. Работа больше не соответствует фильтрам."));
  }else{
    position=index;buttons();
    workControls(success?(removalJob(job)?tr("Тег снят."):tr("Тег добавлен.")):"");
  }
  if(success&&$("log").open)$("log").close();
}
function viewWork(i){
  if(!results[i])return;
  stopMedia(); reader=null; position=i;slide=0;
  currentWork=results[i];const r=currentWork;
  assetList=pagesCache.get(r.workId)||null;
  $("artTitle").textContent=workTitle(r);$("author").replaceChildren(authorLink(r));
  const posted=publicationTime(r,true);
  $("workPublished").hidden=!posted;
  if(posted)$("workPublished").replaceChildren(tr("Дата публикации")+" · ",posted);
  else $("workPublished").replaceChildren();
  const traits=[tr(novelMode?"Новелла":kindTitle[r.type]),(r.pages?fmt(r.pages):"—")+tr(novelMode?" зн.":" стр."),tr(aiTitle[r.ai])||tr("ИИ не указан"),r.scope==="hide"?tr("Приватная"):tr("Публичная")];
  if(usePixels()&&knownPixels(r))traits.splice(1,0,r.width+" × "+r.height+" px");
  if(r.xRestrict===1)traits.push("R-18");
  if(r.xRestrict===2)traits.push("R-18G");
  if(blocked(r))traits.push(tr("Со скрытой обложкой"));
  $("traits").replaceChildren(...traits.map(t=>el("span","pill",t)));
  $("artTags").replaceChildren(...r.tags.map(t=>tagButton(t,"pill","#")));
  if(!r.tags.length)$("artTags").textContent=r.publicTags?tr("Нет тегов"):tr("Нет данных");
  workControls();rememberedPanel(r);
  $("ids").textContent=tr("ID работы ")+(r.workId||"—")+tr(" · ID закладки ")+(r.bookmarkId||"—");
  $("openSite").hidden=!r.workId;
  if(!$("openSite").hidden)$("openSite").href=workHref(r.workId);
  if(!$("viewer").open)$("viewer").showModal();
  savePanelPosition();
  planHints();
  document.querySelector(".detail").scrollTop=0; buttons();
  if(r.unavailable||!r.workId)$("loadText").textContent=tr("Работа недоступна");
  else if(blocked(r)){
    const gate=el("div","gate");
    gate.append(icon("lock"),el("p","",tr("У работы есть ограничение или отсутствует возрастная отметка.")),
      btn(tr("Показать эту работу"),"",()=>loadSlide()));
    $("frame").append(gate);
  }else loadSlide();
}
$("backWork").onclick=()=>viewWork(position-1);$("nextWork").onclick=()=>viewWork(position+1);
$("backPage").onclick=()=>{slide--;loadSlide();};$("nextPage").onclick=()=>{slide++;loadSlide();};
$("full").onclick=()=>loadSlide($("full").dataset.big!=="true");
$("play").onclick=animateWork;
$("pick").onclick=()=>{pickOne(currentWork);buttons();};
$("viewer").onclose=()=>{
  // The close event can arrive after a different work has reopened the dialog.
  if($("viewer").open)return;
  stopMedia();reader=null;currentWork=null;planHints();savePanelPosition();
  if(selectionOnly)filter();
};
// Only a click starting and ending on the backdrop closes the viewer.
// Dragging to select text or crossing the edge from inside must leave it open.
function outsideViewer(e){
  if(e.target!==$("viewer"))return false;
  const r=$("viewer").getBoundingClientRect();
  return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
}
let backdropStart=false;
$("viewer").onpointerdown=e=>{backdropStart=e.button===0&&outsideViewer(e);};
$("viewer").onclick=e=>{
  if(backdropStart&&outsideViewer(e))$("viewer").close();
  backdropStart=false;
};
$("viewer").onkeydown=e=>{
  if(e.target.closest("select,input,textarea")||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const id={ArrowLeft:"backWork",ArrowRight:"nextWork",ArrowUp:"backPage",ArrowDown:"nextPage"}[e.key];
  if(id&&!$(id).disabled&&(!id.endsWith("Page")||!$("pageTools").hidden)){
    e.preventDefault();$(id).click();
  }
};
