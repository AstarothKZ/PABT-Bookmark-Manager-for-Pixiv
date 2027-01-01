"use strict";

function closeLibraryDialogs(){
  for(const id of ["confirmAction","trash","editMine","tagManager"])if($(id).open)$(id).close();
  hideCardTags();hideMore();
}
// These two shortcuts use the filtered results across pages, never the selection.
function canTrashUnavailable(r){
  return r.unavailable&&!inTrash(r)&&operationTags(r,true)!==null;
}
function drawUnavailableActions(){
  const show=$("access").value==="no"&&results.length>0;
  $("tagUnavailable").hidden=$("trashUnavailable").hidden=!show;
  if(!show)return;
  labelButton("tagUnavailable",tr("Тег для недоступных · ")+fmt(results.length),"tag");
  const count=results.filter(canTrashUnavailable).length;
  labelButton("trashUnavailable",tr("В корзину")+" · "+fmt(count),"bin");
  $("trashUnavailable").dataset.locked=String(!count);
}
function updateLibraryActions(){
  const blocked=libraryBlocked()||!!pendingJob(journal);
  $("manageTags").disabled=partial;
  $("tagUnavailable").disabled=blocked;
  const trash=$("trashUnavailable"),locked=trash.dataset.locked==="true";
  trash.disabled=blocked||locked;
  trash.title=blocked?tr("Завершите текущую операцию"):locked?tr("Недостаточно данных об ID или тегах"):
    tr("Переместить в корзину недоступные работы со всех страниц текущей выдачи");
  $("tagUnavailable").title=blocked?tr("Завершите текущую операцию"):tr("Назначить свой тег недоступным работам текущей выдачи");
  for(const button of document.querySelectorAll(".missingTag"))button.disabled=blocked||button.dataset.locked==="true";
  const picked=chosen.size?rows.filter(r=>chosen.has(r.bookmarkId)&&!inTrash(r)):[];
  const save=$("savePicked");
  save.hidden=!downloadsEnabled();
  save.disabled=running||writing||!picked.some(canDownload);

  $("moreActions").disabled=!picked.length||(blocked&&(save.hidden||save.disabled));
  $("moreActions").title=!$("moreActions").disabled?tr("Действия с выбранными закладками"):state.uncertain?tr(faults.reconcile):blocked?tr("Сначала завершите текущую операцию"):
    picked.length?tr("Действия с выбранными закладками"):tr("Выберите работы");
  $("pickedSummary").textContent=tr("Выбрано · ")+fmt(picked.length);
  $("setPublic").disabled=blocked||!picked.some(r=>r.scope==="hide");
  $("setPrivate").disabled=blocked||!picked.some(r=>r.scope==="show");
  $("moveTrash").disabled=blocked||!picked.length;
  if($("moreActions").disabled)hideMore();
  if($("trashButton"))$("trashButton").disabled=running||writing||partial;
}
let hideMenuTimer;
function hideMore(){
  clearTimeout(hideMenuTimer);
  $("moreMenu").hidden=true;$("moreActions").setAttribute("aria-expanded","false");
}
function showMoreActions(){
  if($("moreActions").disabled)return;
  clearTimeout(hideMenuTimer);
  $("moreMenu").hidden=false;$("moreActions").setAttribute("aria-expanded","true");
}
$("moreWrap").onpointerenter=e=>{if(e.pointerType==="mouse")showMoreActions();};
$("moreWrap").onpointerleave=()=>{hideMenuTimer=setTimeout(hideMore,210);};
$("moreWrap").onfocusout=e=>{if(!$("moreWrap").contains(e.relatedTarget))hideMore();};
$("moreActions").onclick=e=>{
  if(e.detail&&e.pointerType==="touch"&&!$("moreMenu").hidden)hideMore();
  else showMoreActions();
};
$("moreWrap").onkeydown=e=>{
  if(e.key==="Escape"){hideMore();$("moreActions").focus();}
  if(e.key==="ArrowDown"){e.preventDefault();showMoreActions();$("moreMenu").querySelector("button:enabled:not([hidden])")?.focus();}
};
for(const [id,action] of [["setPublic","show"],["setPrivate","hide"],["moveTrash","bin"]]){
  $(id).onclick=()=>{hideMore();prepareAction(action);};
}

let cardTrigger=null,cardTimer,cardOpenTimer;
function hideCardTags(){
  clearTimeout(cardOpenTimer);clearTimeout(cardTimer);
  if(cardTrigger)cardTrigger.setAttribute("aria-expanded","false");
  cardTrigger=null;$("cardTags").hidden=true;$("cardTagRows").replaceChildren();
}
function delayCardClose(){
  clearTimeout(cardOpenTimer);clearTimeout(cardTimer);cardTimer=setTimeout(hideCardTags,180);
}
function openCardTags(button,r){
  clearTimeout(cardOpenTimer);clearTimeout(cardTimer);
  if(cardTrigger===button)return;
  hideCardTags();cardTrigger=button;button.setAttribute("aria-expanded","true");
  const box=$("cardTags"),list=$("cardTagRows");
  $("cardTagCount").textContent=tr("Публичные теги · ")+r.tags.length;
  for(const tag of r.tags){
    const row=el("div","hoverTag");
    row.append(tagButton(tag,"name","#"),
      btn(include.has(tag)?"✓":"+","add",()=>changeTag(tag),tr("Включить ")+tag),
      btn(exclude.has(tag)?"✓":"−","sub",()=>changeTag(tag,true),tr("Исключить ")+tag));
    list.append(row);
  }
  box.style.maxHeight="none";
  box.hidden=false;
  const rect=button.getBoundingClientRect();
  const below=innerHeight-rect.bottom-16,above=rect.top-16;
  const up=below<Math.min(290,box.scrollHeight)&&above>below;
  box.style.maxHeight=Math.min(290,Math.max(80,up?above:below))+"px";
  box.style.left=bound(rect.left+rect.width/2-box.offsetWidth/2,8,innerWidth-box.offsetWidth-12)+"px";
  box.style.top=up?"auto":rect.bottom+6+"px";
  box.style.bottom=up?innerHeight-rect.top+6+"px":"auto";
  list.scrollTop=0;planHints();
}
function cardTagButton(r){
  const button=btn("+"+(r.tags.length-2),"mini tagCount",e=>{
    openCardTags(button,r);
    if(!e.detail)$("cardTags").querySelector("button")?.focus();
  });
  button.setAttribute("aria-label",tr("Все теги работы · ")+r.tags.length);
  button.setAttribute("aria-controls","cardTags");button.setAttribute("aria-expanded","false");
  button.onpointerenter=e=>{
    if(e.pointerType!=="mouse")return;
    if(cardTrigger===button){clearTimeout(cardTimer);return;}
    hideCardTags();
    cardOpenTimer=setTimeout(()=>{
      if(button.isConnected&&button.matches(":hover"))openCardTags(button,r);
    },250);
  };
  button.onpointerleave=delayCardClose;
  return button;
}
$("cardTags").onpointerenter=()=>clearTimeout(cardTimer);
$("cardTags").onpointerleave=delayCardClose;
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&cardTrigger){cardTrigger.focus({preventScroll:true});hideCardTags();}
});
for(const event of ["pointerdown","focusin"])document.addEventListener(event,e=>{
  if(!e.target.closest("#cardTags,.tagCount"))hideCardTags();
  if(!e.target.closest("#moreWrap"))hideMore();
});
window.addEventListener("scroll",hideCardTags,{passive:true});
window.addEventListener("resize",hideCardTags);

function workTitle(r){
  if(r.unavailable&&pastRecord(r))return pastRecord(r).title||"Pixiv · "+pastRecord(r).workId;
  return r.unavailable&&(!r.title||r.title==="-----")?
    (r.workId?"Pixiv · "+r.workId:tr("Недоступная работа")):r.title||tr("Без названия");
}
const canSearchWork=r=>r?.unavailable&&/^[1-9]\d{0,19}$/.test(r.workId);
async function searchWork(r){
  if(!canSearchWork(r))return;
  const text="pixiv "+r.workId;
  if(globalThis.chrome?.search?.query){
    try{await chrome.search.query({text,disposition:"NEW_TAB"});return;}catch{}
  }
  prompt(tr("Скопируйте запрос в поисковую строку браузера"),text);
}
function attachMissingTools(container,r){
  const tools=el("div","missingTools");
  function tool(kind,caption,title,fn){
    const button=btn("","",fn,title);
    button.append(icon(kind),el("span","",caption));
    tools.append(button);return button;
  }
  if(canSearchWork(r))tool("search",tr("Поиск"),tr("Найти в браузере · pixiv ")+r.workId,()=>searchWork(r));
  const tag=tool("tag",tr("Тег"),tr("Назначить тег этой закладке"),()=>editWorkTags(r));
  tag.className="missingTag";
  tag.dataset.locked=String(!hasBookmarkPair(r)||!operationTags(r,true));
  if(tag.dataset.locked==="true"){
    tag.title=tr("Pixiv не вернул оба ID или список тегов");
    tag.setAttribute("aria-label",tag.title);
  }
  container.append(tools);
}

// Catalog-wide tag management. Blank labels have no remote row until first use.
let editingName=null;
function validLabel(name){
  return !!name&&name!=="未分類"&&name.length<=100&&!/[\s\x00-\x1f]/u.test(name);
}
function editLabel(oldName=null){
  editingName=oldName;
  const used=personalIndex.get(oldName)||0;
  $("editTitle").textContent=oldName?tr("Переименовать тег"):tr("Новый тег");
  $("mineError").textContent="";
  $("mineName").value=oldName||"";
  $("editNote").textContent=used?"«"+oldName+"» · "+fmt(used)+tr(" закл. Переименование затронет оба раздела и корзину. Отменить через журнал нельзя."):
    tr("До первого назначения тег хранится в PABT. Для названия из нескольких слов используйте подчёркивание.");
  if(used)$("editNote").textContent+=tr(" Профиль Pixiv · ")+account+".";
  $("saveMine").textContent=used?tr("Переименовать на Pixiv"):oldName?tr("Переименовать"):tr("Создать");
  $("editMine").showModal();$("mineName").select();
}
function filterByMine(tag){
  closeLibraryDialogs();resetFilters(true);beforeSelection=null;setAgeRange(0,2,false);
  $("mine").value="some";choosePersonal(tag,false);window.scrollTo(0,0);
}
function renderManage(){
  const q=norm($("findMine").value);
  const known=[...new Set([...personalIndex.keys(),...localTags])].sort((a,b)=>byName.compare(a,b));
  const names=known.filter(t=>norm(t).includes(q));
  const disabled=libraryBlocked()||!!pendingJob(journal);
  $("newMine").disabled=disabled;
  $("tagSummary").textContent=tr("Всего · ")+fmt(known.length)+tr("   ·   На закладках · ")+fmt(personalIndex.size)+tr("   ·   Локальные · ")+fmt(localTags.size)+
    (disabled?(state.uncertain?tr(" · Нужна полная синхронизация"):tr(" · Завершите текущую операцию")):"");
  const list=$("manageRows");
  listWorks(list,names,name=>{
    const count=personalIndex.get(name)||0;
    const line=el("div","manageLine");
    const link=btn(name,"mineLink",()=>filterByMine(name),name);
    link.disabled=!count;
    const select=btn("","icon",()=>{
      closeLibraryDialogs();compose(false);$("custom").value=name;addLabel();
    },tr("Назначить тег «")+name+"»");
    select.append(icon("plus"));select.disabled=disabled||$("assign").disabled||!validLabel(name);
    const rename=btn("","icon",()=>editLabel(name),tr("Переименовать «")+name+"»");
    rename.append(icon("pencil"));rename.disabled=disabled||!validLabel(name);
    const erase=btn("","icon danger",async()=>{
      if(count){closeLibraryDialogs();compose(true,name);return;}
      if(!confirm(tr("Удалить локальный тег «")+name+"»?"))return;
      if(await updateExtras((_,tags)=>tags.delete(name)))renderManage();
    },tr("Удалить тег «")+name+"»");
    erase.append(icon("bin"));erase.disabled=disabled||!validLabel(name);
    line.append(link,el("small","",count?fmt(count):tr("Локальный")),select,rename,erase);
    return line;
  });
  if(!names.length)list.append(el("p","",q?tr("Совпадений нет"):tr("Создайте первый тег для закладок.")));
}
$("manageTags").onclick=()=>{
  $("findMine").value="";renderManage();$("tagManager").showModal();$("manageRows").scrollTop=0;$("findMine").focus();
};
$("newMine").onclick=()=>editLabel();
$("findMine").oninput=renderManage;
$("mineName").oninput=()=>{$("mineError").textContent="";};
$("mineName").onkeydown=e=>{if(e.key==="Enter"&&!editingName&&!e.isComposing)$("saveMine").click();};
$("saveMine").onclick=async()=>{
  if(libraryBlocked()||pendingJob(journal))return;
  const name=$("mineName").value.trim(),old=editingName;
  if(!validLabel(name)){$("mineError").textContent=tr("Введите одно название без пробелов и служебных символов. «未分類» зарезервировано.");return;}
  if([...personalIndex.keys(),...localTags].some(t=>norm(t)===norm(name))){
    $("mineError").textContent=tr("Такой тег уже существует. Выберите другое имя.");return;
  }
  if(old&&personalIndex.has(old)){
    const targets=rows.filter(r=>r.personal?.includes(old));
    if(targets.some(r=>!r.bookmarkId||!r.workId)){
      $("mineError").textContent=tr("Есть закладки без ID. Нельзя подтвердить переименование всей группы.");return;
    }
    await runLibraryAction("rename",targets,[old,name]);return;
  }
  if(await updateExtras((_,tags)=>{if(old)tags.delete(old);tags.add(name);})){
    $("editMine").close();$("findMine").value=name;renderManage();
  }
};

function trashButton(){
  const b=btn("","icon",openTrash,tr("Корзина · ")+fmt(trashMap.size));
  b.id="trashButton";b.append(icon("bin"));
  if(trashMap.size)b.append(el("span","",fmt(trashMap.size)));
  return b;
}
const listThumbs=thumbnailLoader();
for(const id of ["confirmAction","trash"])$(id).addEventListener("close",()=>{
  if(!$("confirmAction").open&&!$("trash").open){
    listThumbs.reset();
    $("actionRows").replaceChildren();$("trashRows").replaceChildren();
    $("doAction").onclick=null;$("includeHidden").onchange=null;$("actionOK").onchange=null;
  }
});
function itemLine(r){
  const line=el("div","bookLine");
  if(r.unavailable||blocked(r))line.append(icon("lock"));
  else if(mediaAddress(r.thumb)){
    const img=el("img");img.alt="";img.decoding="async";line.append(img);listThumbs.add(img,r.thumb);
  }else line.append(icon("picture"));
  const text=el("div");
  const name=workTitle(r);
  if(/^[1-9]\d{0,19}$/.test(r.workId)){
    const link=el("a","",name);link.target="_blank";link.rel="noopener noreferrer";link.href=workHref(r.workId);text.append(link);
  }else text.append(el("strong","",name));
  text.append(el("small","",[r.author,r.scope==="hide"?tr("Приватная"):tr("Публичная"),"№ "+r.workId].filter(Boolean).join(" · ")));
  line.append(text);return line;
}
function listWorks(container,items,makeRow){
  container.replaceChildren();container.scrollTop=0;
  let index=0;
  const more=btn(tr("Ещё 50"),"link",append);
  function append(){
    more.remove();
    for(const r of items.slice(index,index+50))container.append(makeRow(r));
    index+=50;
    if(index<items.length)container.append(more);
  }
  append();
}
let trashItems=[],marked=new Set();
function updateTrash(){
  const count=marked.size;
  $("trashCount").textContent=tr("Выбрано ")+fmt(count)+tr(" из ")+fmt(trashItems.length);
  $("trashAll").checked=!!count&&count===trashItems.length;
  $("trashAll").indeterminate=count>0&&count<trashItems.length;
  $("trashAll").disabled=!trashItems.length;
  $("returnTrash").disabled=libraryBlocked()||!count;
  $("emptyTrash").disabled=libraryBlocked()||pendingJob(journal)||!count;
  $("emptyTrash").title=pendingJob(journal)?tr("Завершите или остановите очередь тегов"):tr("Удалить из закладок Pixiv");
  for(const box of $("trashRows").querySelectorAll("input"))box.checked=marked.has(box.value);
}
function openTrash(){
  const lookup=new Map(rows.map(r=>[r.bookmarkId,r]));
  trashItems=[...trashMap.keys()].reverse().map(id=>lookup.get(id)).filter(r=>r&&inTrash(r));
  marked.clear();
  listWorks($("trashRows"),trashItems,r=>{
    const row=el("label","trashLine"),box=el("input");
    box.type="checkbox";box.value=r.bookmarkId;box.checked=marked.has(box.value);
    box.onchange=()=>{if(box.checked)marked.add(box.value);else marked.delete(box.value);updateTrash();};
    row.append(box,itemLine(r));return row;
  });
  if(!trashItems.length)$("trashRows").append(el("p","",tr("Корзина пуста")));
  updateTrash();if(!$("trash").open)$("trash").showModal();
}
$("trashAll").onchange=()=>{
  marked=new Set($("trashAll").checked?trashItems.map(r=>r.bookmarkId):[]);updateTrash();
};
$("returnTrash").onclick=async()=>{
  const count=marked.size;
  if(!count||!await updateExtras(bin=>{for(const id of marked)bin.delete(id);}))return;
  installRows(rows,true);
  if(trashMap.size)openTrash();else $("trash").close();
  notice(tr("Возвращено в галерею · ")+fmt(count)+tr(". На Pixiv ничего не изменилось."));
};
$("emptyTrash").onclick=()=>prepareAction("purge");

$("trashUnavailable").onclick=()=>prepareAction("bin",{unavailableOnly:true});

function prepareAction(action,{single=null,unavailableOnly=false}={}){
  if(libraryBlocked()||pendingJob(journal))return;
  const bin=action==="bin",purge=action==="purge";
  if(unavailableOnly&&(!bin||single||$("access").value!=="no"))return;
  const visible=new Set(results.map(r=>r.bookmarkId));
  if(single&&(!bin||!hasBookmarkPair(single)||!rows.includes(single)||inTrash(single)))return;
  const source=unavailableOnly?results.filter(canTrashUnavailable):
    single?[single]:purge?trashItems.filter(r=>marked.has(r.bookmarkId)):
    rows.filter(r=>chosen.has(r.bookmarkId)&&!inTrash(r)&&(bin||r.scope!==action));
  if(unavailableOnly&&!source.length)return;
  const hidden=purge||single||unavailableOnly?0:source.filter(r=>!visible.has(r.bookmarkId)).length;
  $("includeHiddenLine").hidden=!hidden;$("includeHidden").checked=false;
  $("includeHiddenText").textContent=tr("Включить скрытые фильтрами работы · ")+fmt(hidden);
  $("actionTitle").textContent=unavailableOnly?tr("Переместить недоступные работы в корзину?"):tr(actionTitles[action]);
  $("actionNote").textContent=bin?tr("Работы будут скрыты только в PABT. Вернуть их можно через красную корзину под карточками."):
    purge?formatCopy("Работы будут удалены из закладок {source} вместе с личными тегами. Отменить это действие нельзя.",{source:"Pixiv"}):
    action==="show"?tr("Эти закладки станут видны другим пользователям. Личные теги сохранятся."):
    tr("Эти закладки будете видеть только вы. Личные теги сохранятся.");
  if(unavailableOnly){
    const skipped=results.length-source.length;
    $("actionNote").textContent=tr("В списке недоступные работы со всех страниц текущей выдачи. Закладки на Pixiv не изменятся.")+
      (skipped?" "+formatCopy("Пропущено из-за неполных данных об ID или тегах — {n}.",{n:fmt(skipped)}):"");
  }
  if(!bin)$("actionNote").textContent+=tr(" Профиль Pixiv · ")+account+".";
  $("actionConsent").hidden=bin;
  $("doAction").className=purge?"destructive":"primary";
  let targets=[];
  function render(){
    targets=source.filter(r=>single||purge||$("includeHidden").checked||visible.has(r.bookmarkId));
    listWorks($("actionRows"),targets,itemLine);
    if(!targets.length)$("actionRows").append(el("p","",tr("Все подходящие работы скрыты фильтрами.")));
    $("actionText").textContent=(purge?tr("Подтверждаю окончательное удаление из закладок Pixiv. "):tr("Подтверждаю смену приватности на Pixiv. "))+tr("Работ · ")+fmt(targets.length);
    $("actionOK").checked=false;$("doAction").disabled=!bin||!targets.length;
    $("doAction").textContent=tr(actionTitles[action])+" · "+fmt(targets.length);
  }
  $("includeHidden").onchange=render;
  $("actionOK").onchange=()=>{$("doAction").disabled=!$("actionOK").checked||!targets.length;};
  $("doAction").onclick=async()=>{
    if(!targets.length||(!bin&&!$("actionOK").checked)||libraryBlocked())return;
    if(!bin){await runLibraryAction(action,targets);return;}
    if(unavailableOnly){
      const current=new Set(results.filter(canTrashUnavailable));
      if($("access").value!=="no"||pendingJob(journal)||!targets.every(r=>current.has(r))){
        closeLibraryDialogs();showFailure(Error("stale"));return;
      }
    }
    const batch=targets.slice();
    if(!await updateExtras((map,_,selection)=>{
      for(const r of batch){map.set(r.bookmarkId,r.workId);selection.delete(r.bookmarkId);}
    }))return;
    closeLibraryDialogs();installRows(rows,true);
    notice(tr("В корзине · ")+fmt(trashMap.size)+tr(". Вернуть работы можно через корзину под карточками."));
  };
  render();$("confirmAction").showModal();
}
