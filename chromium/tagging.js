"use strict";
let planned=null,scopeRows={},labels=[],planLimit=0,proposedRevision=null;
let removing=false,knownTags=[],knownCursor=-1;
function updateActions(){
  const blocked=libraryBlocked();
  $("assign").hidden=!db;
  $("assign").disabled=blocked||!!pendingJob(journal)||(!results.length&&!chosen.size);
  $("assign").title=pendingJob(journal)?tr("Завершите или остановите очередь в журнале"):blocked?tr("Завершите синхронизацию"):tr("Выбрать закладки и проверить теги");
  updateLibraryActions();
  $("history").hidden=!journal;
  $("history").disabled=running||writing;
  labelButton("history",pendingJob(journal)?tr("Журнал · пауза"):tr("Журнал"),"history");
}
function stats(node,pairs){
  node.replaceChildren();
  for(const [title,count] of pairs){
    const row=el("div","row",title);
    row.append(el("b","",fmt(count)));node.append(row);
  }
}
let tagScope=null;
function editWorkTags(r,tag=null){
  if(!hasBookmarkPair(r)||!rows.includes(r)||inTrash(r)||!operationTags(r,true))return;
  compose(!!tag,null,{kind:"single",list:[r]},tag);
}
$("tagUnavailable").onclick=()=>{
  if($("access").value!=="no")return;
  const list=results.filter(r=>r.unavailable&&!inTrash(r));
  if(list.length)compose(false,null,{kind:"missing",list},tr("Недоступно"));
};
function compose(remove=false,manage=null,scope=null,initialTag=null){
  if(libraryBlocked()||pendingJob(journal)||!manage&&$("assign").disabled)return;
  const previous=$("compose").open?$("target").value:null;
  tagScope=scope;
  const single=scope?.kind==="single",missing=scope?.kind==="missing";
  $("compose").classList.toggle("single",single);
  $("scopeField").hidden=single;
  $("consentRow").hidden=single;
  $("editMode").hidden=!!manage;
  $("addMode").setAttribute("aria-pressed",String(!remove));
  $("removeMode").setAttribute("aria-pressed",String(remove));
  removing=remove;
  $("compose").classList.toggle("removing",remove);
  $("assignTitle").replaceChildren(icon(remove?"minusTag":"tag"),manage?tr("Снять тег со всех закладок"):missing?tr("Недоступные работы"):single?(remove?tr("Снять тег"):tr("Добавить тег")):tr("Редактирование тегов"));
  $("removeNote").hidden=!remove;
  $("custom").placeholder=remove?tr("Существующий тег"):tr("Новый или существующий тег");
  $("tagHint").textContent=remove?tr("Выберите один или несколько тегов из списка. Учитывается точное написание."):tr("Enter закрепляет тег. Пробел разделяет теги. Для составного названия используйте подчёркивание.");
  closeKnown();
  const picked=rows.filter(r=>chosen.has(r.bookmarkId));
  scopeRows={selected:results.filter(r=>chosen.has(r.bookmarkId)),filtered:results.slice(),picked};
  const hidden=picked.length-scopeRows.selected.length;
  $("target").replaceChildren();
  for(const [value,title] of [["selected",tr("Выбранные в выдаче")],["filtered",tr("Вся выдача на всех страницах")],["picked",tr("Весь выбор, включая скрытые")]]){
    if(value==="picked"&&!hidden)continue;
    const length=scopeRows[value].length;
    const option=new Option(title+" · "+fmt(length),value);
    option.disabled=!length;$("target").add(option);
  }
  if(picked.length&&!scopeRows.selected.length){
    const empty=new Option(tr("Выберите область…"),"");empty.disabled=true;
    $("target").add(empty,0);$("target").value="";
  }else $("target").value=picked.length?"selected":"filtered";
  $("targetNote").textContent=(tr("Профиль ")+account)+tr("  ·  В выдаче ")+fmt(results.length)+tr("  ·  Выбрано ")+fmt(picked.length);
  if(previous&&scopeRows[previous]?.length)$("target").value=previous;
  if(manage){
    scopeRows.managed=rows.filter(r=>r.personal?.includes(manage));
    $("target").replaceChildren(new Option(tr("Оба раздела, включая корзину · ")+fmt(scopeRows.managed.length),"managed"));
    $("targetNote").textContent=tr("Все закладки с тегом «")+manage+tr("», независимо от фильтров и выделения.");
  }
  if(scope){
    scopeRows[scope.kind]=scope.list;
    const r=scope.list[0];
    const caption=single?tr("Только эта закладка"):tr("Недоступные в выдаче · ")+fmt(scope.list.length);
    $("target").replaceChildren(new Option(caption,scope.kind));
    $("targetNote").textContent=single?workTitle(r)+" · "+(r.scope==="hide"?tr("Приватная"):tr("Публичная"))+" · № "+r.workId:
      tr("Только недоступные работы из текущей выдачи на всех страницах. Выберите свой тег. Закладки сохранятся в своих разделах.");
  }
  $("target").disabled=!!manage||!!scope;
  for(const id of ["tagInput","tagHint","newTags"])$(id).hidden=!!manage;
  document.querySelector('label[for="custom"]').hidden=!!manage;
  refreshKnown();
  labels=manage?[manage]:[];$("custom").value=initialTag||"";proposedRevision=journal?.revision;
  $("replaceNote").hidden=jobArchive.length<historyLimit-1;
  $("planBox").querySelector("details").open=false;
  planSlots=null;if(!$("compose").open)$("compose").showModal();$("composeBody").scrollTop=0;preview();prepareEstimate();
  if(!manage){$("custom").focus();if(initialTag){$("custom").select();closeKnown();}else if(single)showKnown();}
}
function tagInput(){
  const typed=$("custom").value.trim().split(/\s+/u).filter(Boolean);
  const unique=new Map();
  for(const name of [...labels,...typed]){
    const key=removing?name:norm(name);
    if(!unique.has(key))unique.set(key,name);
  }
  return [...unique.values()];
}
function allowUnavailableTags(){
  return ["single","missing","managed"].includes($("target").value);
}
function refreshKnown(){
  const counts=new Map();
  for(const r of scopeRows[$("target").value]||[]){
    if(!hasBookmarkPair(r)||(r.unavailable&&!allowUnavailableTags()))continue;
    for(const t of r.personal||[])counts.set(t,(counts.get(t)||0)+1);
  }
  knownTags=(removing?[...counts.keys()]:[...new Set([...personalIndex.keys(),...localTags])])
    .filter(t=>t.length<=100&&!/[\s\x00-\x1f]/.test(t))
    .map(t=>({name:t,n:counts.get(t)||0})).sort((a,b)=>b.n-a.n||byName.compare(a.name,b.name));
}
function closeKnown(){
  $("known").hidden=true;knownCursor=-1;
  $("custom").setAttribute("aria-expanded","false");
  $("custom").removeAttribute("aria-activedescendant");
}
function showKnown(){
  closeKnown();
  const input=$("custom"),list=$("known"),q=norm(input.value.split(/\s+/u).pop());
  const matches=knownTags.filter(t=>!labels.includes(t.name)&&norm(t.name).includes(q))
    .sort((a,b)=>Number(norm(b.name)===q)-Number(norm(a.name)===q)).slice(0,40);
  if(!matches.length)return;
  list.replaceChildren(...matches.map(({name,n},i)=>{
    const option=el("div","knownOption");
    option.id="kt-"+i;option.setAttribute("role","option");option.setAttribute("aria-selected","false");
    option.append(el("span","",name),el("small","",fmt(n)));
    option.onmousedown=e=>e.preventDefault();
    option.onclick=()=>{
      input.value=input.value.replace(/\S*$/u,()=>name);
      addLabel();closeKnown();
    };
    return option;
  }));
  list.hidden=false;list.scrollTop=0;input.setAttribute("aria-expanded","true");
}
function addLabel(){
  const names=tagInput();
  if(names.length>10||names.some(t=>t.length>100||/[\x00-\x1f]/.test(t)))return;
  labels=names;$("custom").value="";preview();$("custom").focus();closeKnown();
}
function showMore(){
  if(!planned)return;
  for(const e of planned.items.slice(planLimit,planLimit+50)){
    const row=el("div","example");
    row.append(el("b","",plannedTitles.get(e.bookmarkId)||tr("Без названия")),
      el("small","",(e.scope==="hide"?tr("Приватная"):tr("Публичная"))+" · "+(e.before.join(" · ")||tr("Без тегов"))),
      el("span","",(removing?"− ":"+ ")+delta(e).join(" · ")));
    $("planRows").append(row);
  }
  planLimit+=50;$("morePlan").hidden=planLimit>=planned.items.length;
}
let plannedTitles=new Map(),titleSource=null;
function preview(){
  $("authorize").checked=false;
  $("newTags").replaceChildren(...labels.map(t=>{
    const b=btn(t,removing?"pill minus":"pill plus",()=>{labels=labels.filter(name=>name!==t);preview();},tr("Убрать ")+t);
    b.append(icon("x"));return b;
  }));
  const target=$("target").value,tags=tagInput();
  const hidden=allowUnavailableTags()?0:scopeRows.picked.length-scopeRows.selected.length;
  const summary=allowUnavailableTags()?"":authorSummary();
  $("authorNote").hidden=!summary;
  $("authorNote").textContent=target==="picked"?tr("Весь выбор может включать других авторов."):summary;
  $("hiddenNote").textContent=hidden?(target==="picked"?tr("Будут включены скрытые фильтрами работы · "):tr("Не попадут в операцию скрытые работы · "))+fmt(hidden):"";
  $("hiddenNote").classList.toggle("danger",target==="picked");
  const single=target==="single";
  const invalid=single&&tags.length>1?tr("Для быстрого изменения выберите один тег."):!scopeRows[target]?.length?tr("Все выбранные работы скрыты фильтрами. Укажите область вручную."):
    tags.length>10?tr("Выберите не более 10 тегов."):tags.some(t=>t.length>100||/[\x00-\x1f]/.test(t))?tr("Проверьте длину и символы тега."):"";
  const unknown=removing&&tags.some(t=>!knownTags.some(item=>item.name===t));
  planned=invalid||!tags.length?null:planChange(scopeRows[target],tags,removing?"remove":"add",allowUnavailableTags());
  showPlanEstimate();
  $("planBox").hidden=!planned;
  $("planError").textContent=invalid||(removing&&!knownTags.length?tr("В этой выборке нет доступных личных тегов."):
    unknown?tr("В выборке нет одного из указанных тегов. Проверьте написание."):"");
  $("apply").disabled=true;
  $("consentText").textContent=
    removing?tr("Подтверждаю удаление указанных тегов на Pixiv."):tr("Подтверждаю добавление этих тегов на Pixiv.");
  $("authorize").disabled=unknown||!planned?.items.length;
  const action=single?(removing?tr("Снять на Pixiv"):tr("Добавить на Pixiv")):removing?tr("Удалить теги на Pixiv"):tr("Применить на Pixiv");
  $("apply").textContent=action;
  if(!planned)return;
  planned.area=target;planned.hidden=target==="picked"?hidden:0;
  const {skip,items}=planned;
  const priv=items.filter(e=>e.scope==="hide").length;
  $("planTags").replaceChildren(...tags.map(t=>el("span","pill",(removing?"− ":"+ ")+t)));
  $("planTotal").textContent=fmt(items.length)+tr(" из ")+fmt(planned.total);
  $("apply").textContent=single?action:action+" · "+fmt(items.length);
  if(single){
    if(!items.length&&!$("planError").textContent)$("planError").textContent=skip.limit?tr("На закладке уже 10 тегов."):
      skip.existing?tr("Этот тег уже есть."):tr("В этой закладке нет указанного тега.");
    $("apply").disabled=$("authorize").disabled;
    return;
  }
  $("consentText").textContent=
    (removing?tr("Подтверждаю удаление указанных тегов"):tr("Подтверждаю добавление тегов"))+tr(" на Pixiv. Закладок к изменению — ")+fmt(items.length)+
    (target==="filtered"?tr(" на всех страницах выдачи."):target==="picked"?tr(", включая скрытые фильтрами."):target==="missing"?tr(" из числа недоступных работ."):".");
  stats($("planStats"),[[tr("Публичные"),items.length-priv],[tr("Приватные"),priv],...(removing?[[tr("Нет указанных тегов"),skip.absent],[tr("Всего снятий тегов"),items.reduce((n,e)=>n+e.removed.length,0)]]:
    [[tr("Уже есть все теги"),skip.existing],[tr("Не хватает места для всех тегов"),skip.limit]]),[allowUnavailableTags()?tr("Нет ID или повтор"):tr("Недоступны или нет ID"),skip.missing],[tr("Нет данных о тегах"),skip.unknown]]);
  if(titleSource!==scopeRows[target]){
    titleSource=scopeRows[target];plannedTitles.clear();
    for(const r of titleSource)plannedTitles.set(r.bookmarkId,workTitle(r));
  }
  $("planRows").replaceChildren();$("planRows").scrollTop=0;planLimit=0;showMore();
}
$("compose").oncancel=e=>{if(writing)e.preventDefault();};
$("target").onchange=()=>{closeKnown();refreshKnown();preview();};
$("custom").oninput=()=>{preview();showKnown();};
$("custom").onclick=showKnown;
$("custom").onfocus=()=>{if(removing)showKnown();};
$("custom").onblur=e=>{
  // The compact list is in normal flow. Hiding it between pointerdown and
  // click would move the confirmation button away from the pointer.
  if($("compose").classList.contains("single")&&$("compose").contains(e.relatedTarget))return;
  closeKnown();
};
$("compose").addEventListener("close",()=>{
  if($("compose").open)return;
  closeKnown();planSlots=null;planned=null;tagScope=null;scopeRows={};
  plannedTitles.clear();titleSource=null;knownTags=[];labels=[];
  $("planRows").replaceChildren();$("known").replaceChildren();
});
$("addCustom").onclick=addLabel;
$("custom").onkeydown=e=>{
  if(e.isComposing)return;
  const list=$("known");
  if(e.key==="Escape"&&!list.hidden){e.preventDefault();closeKnown();return;}
  if(["ArrowDown","ArrowUp"].includes(e.key)){
    e.preventDefault();if(list.hidden)showKnown();if(list.hidden)return;
    const items=list.children;
    items[knownCursor]?.setAttribute("aria-selected","false");
    knownCursor=Math.max(0,Math.min(items.length-1,knownCursor+(e.key==="ArrowDown"?1:-1)));
    const cur=items[knownCursor];cur.setAttribute("aria-selected","true");
    $("custom").setAttribute("aria-activedescendant",cur.id);cur.scrollIntoView({block:"nearest"});
  }
  if(e.key==="Enter"){
    e.preventDefault();
    if(!list.hidden&&knownCursor>=0)list.children[knownCursor].click();else addLabel();
  }
};
$("morePlan").onclick=showMore;
$("authorize").onchange=()=>{$("apply").disabled=!$("authorize").checked||!planned?.items.length;};
$("assign").onclick=()=>compose(false);
$("addMode").onclick=()=>{if(removing)compose(false,null,tagScope);};
$("removeMode").onclick=()=>{if(!removing)compose(true,null,tagScope);};

const displayedJob=()=>viewedJob||journal;
let pickingJob=false;
function drawHistory(j){
  const field=$("historyField"),pick=$("historyPick");
  field.hidden=writing||!jobArchive.length;
  if(field.hidden)return;
  pick.replaceChildren();
  for(const [i,entry] of [journal,...jobArchive].entries()){
    const operation=removalJob(entry)?(entry.undo?tr("Восстановление"):tr("Удаление")):(entry.undo?tr("Отмена"):tr("Добавление"));
    const tags=entry.tags.join(", ");
    const short=tags.length>38?tags.slice(0,37)+"…":tags;
    const caption=(i?"":tr("Последняя · "))+dateText(entry.created)+" · "+operation+" · "+short+" ("+fmt(entry.items?.length??entry.length)+")";
    const option=new Option(caption,entry.id);
    option.title=tags;pick.add(option);
  }
  pick.value=j.id;
}
$("historyPick").onchange=async()=>{
  if(writing||pickingJob)return;
  const id=$("historyPick").value,current=journal;
  pickingJob=true;$("logButtons").inert=true;$("historyPick").disabled=true;
  try{
    const selected=id===current.id?null:await readJournal(id);
    if(!$("log").open||journal!==current)return;
    viewedJob=selected;$("issueList").open=false;renderLog();
  }catch(e){
    viewedJob=null;$("log").close();showFailure(e);
  }finally{
    pickingJob=false;$("logButtons").inert=false;$("historyPick").disabled=false;
  }
};
function renderLog(label){
  const j=displayedJob();if(!j)return;
  drawHistory(j);
  drawMeter(j);
  const c=summarize(j),left=c.todo>0,uncertain=(c.sending||0)+(c.accepted||0);
  const completed=c.total-c.todo,issues=(c.conflict||0)+(c.unchanged||0)+(c.unconfirmed||0);
  const removal=removalJob(j);
  const retryable=!writing&&!left&&!viewedJob&&!j.stopped&&!!c.unchanged;
  $("retryJob").hidden=!retryable;
  $("retryJob").disabled=!retryable||!!state.draft||!!state.uncertain||writeBlocked();
  if(retryable)labelButton("retryJob",tr("Повторить")+" · "+fmt(c.unchanged),"sync");
  $("logTitle").textContent=removal?(j.undo?tr("Восстановление тегов"):tr("Удаление тегов")):(j.undo?tr("Отмена добавлений"):tr("Добавление тегов"));
  labelButton("undoJob",removal?tr("Восстановить теги"):tr("Отменить добавления"),"undo");
  $("logHeader").textContent=(tr("Профиль ")+account)+" · "+dateText(j.created)+" · "+(j.tags.length>10?j.tags.slice(0,10).join(" · ")+" … ("+j.tags.length+")":j.tags.join(" · "));
  $("logStatus").textContent=writing&&pauseJob?tr("Сохраняем очередь…"):label||(left?tr("На паузе"):j.stopped?tr("Остановлено"):issues?tr("Завершено с пропусками"):tr("Завершено"));
  $("issueList").hidden=writing||!(issues||uncertain);
  if(!writing&&(issues||uncertain)){
    const titles=new Map(rows.map(r=>[r.bookmarkId,r.title]));
    const status={conflict:tr("Расхождение"),unchanged:tr("Без изменений"),unconfirmed:tr("Нет ответа"),
      sending:tr("Исход отправки неизвестен"),accepted:tr("Приняты, ждут сверки")};
    const field=fieldOf(j),relevant=j.items.filter(e=>Object.hasOwn(status,e[field]));
    const types=Object.entries(status).filter(([key])=>relevant.some(e=>e[field]===key));
    const select=pick([["all",tr("Все работы")],...types]);
    select.setAttribute("aria-label",tr("Статус операции"));
    const previous=btn("‹","",()=>{index--;render();},tr("Предыдущая страница"));
    const next=btn("›","",()=>{index++;render();},tr("Следующая страница"));
    const amount=el("small");amount.setAttribute("role","status");
    $("issueTools").replaceChildren(select,previous,amount,next);
    let index=0,items=relevant;
    select.onchange=()=>{
      items=select.value==="all"?relevant:relevant.filter(e=>e[field]===select.value);
      index=0;render();
    };
    function render(){
      const count=Math.ceil(items.length/50);
      previous.disabled=index===0;next.disabled=index+1>=count;
      amount.textContent=fmt(index+1)+" / "+fmt(count)+" · "+fmt(items.length);
      $("issueRows").scrollTop=0;
      $("issueRows").replaceChildren(...items.slice(index*50,index*50+50).map(e=>{
      const line=el("div");
      const title=titles.get(e.bookmarkId)||tr("Недоступно");
      const link=el("a","",title+" · "+e.workId);
      if(/^[1-9]\d{0,19}$/.test(e.workId)){
        link.href=workHref(e.workId);
        link.target="_blank";link.rel="noopener noreferrer";
      }
      line.append(link,el("small","",e.newerChange?tr("Более поздняя операция"):status[e[fieldOf(j)]]));return line;
    }));
    }
    render();
  }
  $("logAmount").textContent=fmt(completed)+" / "+fmt(c.total);
  $("logBar").max=c.total||1;$("logBar").value=completed;
  stats($("logStats"),[[removal?(j.undo?tr("Восстановлено и проверено"):tr("Удалено и проверено")):j.undo?tr("Отменено и проверено"):tr("Добавлено и проверено"),c.done||0],
    [tr("Ожидают отправки"),c.pending||0],[tr("Приняты, ждут сверки"),c.accepted||0],[writing?tr("Идёт отправка"):tr("Исход отправки неизвестен"),c.sending||0],[tr("Данные изменились"),c.conflict||0],
    [tr("Ответ потерян, теги совпадают"),c.unconfirmed||0],[tr("Без изменений"),c.unchanged||0],
    [tr("Снято с очереди"),c.stopped||0]].filter(([,n],i)=>n||!i));
  const msg=$("logMessage");
  msg.classList.toggle("danger",!!j.error&&!writing);
  msg.textContent=writing?(pauseJob?tr("Новые запросы не отправляются."):tr("Оставьте PABT открытым до завершения.")):
    [(tr(faults[j.error])||""),uncertain?tr("Уже отправленные изменения можно проверить без записи на Pixiv."):"",
     retryable?tr("Повтор доступен только для записей «Без изменений». Перед отправкой PABT ещё раз сверит теги и видимость."):"",
     issues>(retryable?c.unchanged:0)?tr("Проверьте пропущенные работы на Pixiv. Для подробностей сохраните копию журнала."):"",
     !left&&!j.undo&&c.done?(removal?tr("Можно восстановить снятые теги, если остальные теги не менялись."):tr("Можно отменить подтверждённые добавления, если состав тегов не менялся.")):"",
     left&&!uncertain?tr("Продолжение обработает только оставшуюся очередь."):""].filter(Boolean).join(" ");
  if(!writing&&j.stopped&&j.items.some(e=>["sending","accepted"].includes(e.stateAtStop)))
    msg.textContent+=tr(" Были несверенные отправки. Обновите коллекцию и проверьте их на сайте.");
  $("logClose").hidden=writing;
  $("pauseJob").hidden=!writing;$("pauseJob").disabled=pauseJob;
  $("resumeJob").hidden=writing||!left;
  $("resumeJob").disabled=!!state.draft;
  labelButton("resumeJob",uncertain&&!c.pending?tr("Сверить результат"):tr("Продолжить"),"play");
  $("checkJob").hidden=writing||!uncertain||!c.pending;
  $("checkJob").disabled=!!state.draft;
  $("stopJob").hidden=writing||!left;
  $("undoJob").hidden=writing||left||j.undo||!c.done;
  $("undoJob").disabled=!!state.draft||!!(viewedJob&&pendingJob(journal));
  $("backup").hidden=$("backupNote").hidden=writing;
  if(viewedJob&&pendingJob(journal))msg.textContent=tr("Сначала завершите или остановите очередь в последней операции.");
  if(state.draft&&!writing)msg.textContent+=tr(" Сначала завершите синхронизацию.");
  if((state.uncertain||writeBlocked())&&!writing){
    for(const id of ["resumeJob","checkJob","undoJob"])$(id).disabled=true;
    msg.textContent+=" "+tr(faults[writeBlocked()?lockReason():"reconcile"]);
  }
}
$("history").onclick=()=>{viewedJob=null;$("issueList").open=false;renderLog();$("log").showModal();};
$("log").onclose=()=>{if(!$("log").open)viewedJob=null;};
$("log").oncancel=e=>{if(writing)e.preventDefault();};
$("pauseJob").onclick=()=>{if(!writing||pauseJob)return;pauseJob=true;jobController?.abort();renderLog();};
$("backup").onclick=()=>{
  const j=displayedJob();
  if(writing||pickingJob||!j)return;
  const a=el("a");
  const url=URL.createObjectURL(new Blob([JSON.stringify(j,null,2)],{type:"application/json"}));
  a.download="pabt-"+(novelMode?"novels-":"")+"bookmark-backup-"+j.created+".json";a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
};
// Single-item confirmation is the explicit action button in the compact dialog.
// Never let a change of mode turn that confirmation into a bulk write.
function planAuthorized(){
  if(!$("compose").open||!planned?.items.length||$("authorize").disabled||$("apply").disabled||pendingJob(journal))return false;
  if(planned.area!=="single")return tagScope?.kind!=="single"&&$("authorize").checked;
  const r=tagScope?.list?.[0];
  return tagScope?.kind==="single"&&tagScope.list.length===1&&planned.items.length===1&&planned.tags.length===1&&
    planned.items[0].bookmarkId===r.bookmarkId&&planned.items[0].workId===r.workId&&rows.includes(r)&&!inTrash(r);
}
async function executeJob(action){
  if(writing||running||pickingJob)return;
  const fromArchive=action==="undo"?viewedJob:null;
  if((viewedJob&&action!=="undo"&&action!=="start")||(fromArchive&&pendingJob(journal)))return;
  if(!account||!db||!state.current||state.draft&&action!=="stop")return;
  const fresh=action==="start";
  const revision=fresh?proposedRevision:journal?.revision;
  const snapshotPlan=fresh?planned:null;
  if(fresh&&!planAuthorized())return;
  const quickView=fresh&&snapshotPlan.area==="single"&&$("viewer").open;
  writing=true;pauseJob=false;jobController=new AbortController();controls();closeSuggestions();clearTimeout(hintTimer);
  $("compose").inert=true;
  $("historyPick").disabled=true;$("logClose").disabled=true;$("logButtons").inert=true;
  let changed=false,error;
  try{
    await catalogLock(account,async()=>{
      const snapshot=await stateOf(db);
      const active=await storeCall(db,"readonly",s=>s.get(jobKey));
      if(snapshot.current?.id!==state.current.id||(snapshot.draft||snapshot.uncertain)&&action!=="stop"||
         active?.revision!==revision||active?.id!==journal?.id)throw Error("stale");
      if(action!=="stop"){
        await ensureWritable();
        if(Math.max(snapshot.retryAfter||0,journal?.retryAfter||0,Number(preference("hintPause","0")))>Date.now())throw Error("rate");
      }
      const older=fresh||fromArchive?await readArchive():null;
      const j=fresh?{...snapshotPlan,id:crypto.randomUUID(),created:Date.now(),undo:false}:
        fromArchive?await readJournal(fromArchive.id):structuredClone(journal);
      if(!j||j.account!==account||fresh&&j.catalog!==snapshot.current.id||
          fromArchive&&(j.revision!==fromArchive.revision||pendingJob(journal)))throw Error("stale");
      if(action==="retry")prepareRetry(j);
      if(action==="undo"){
        prepareReversal(j);
        if(fromArchive)await protectLaterChanges(j,journal,older);
      }
      if(action==="stop"){
        for(const e of j.items)if(waiting(e[fieldOf(j)])){
          e.stateAtStop=e[fieldOf(j)];e[fieldOf(j)]="stopped";
        }
        j.stopped=true;
        if(jobMeter(j))jobMeter(j).remaining=0;
      }
      j.error=null;
      const rotation=older?rotateJobs(active,older,j.id):null;
      await checkpoint(j,j.items,null,rotation);
      if(rotation)jobArchive=rotation.headers;
      viewedJob=null;journal=j;changed=true;$("logButtons").inert=false;
      if($("compose").open)$("compose").close();
      $("issueList").open=false;renderLog(tr("Готовим очередь"));
      if(!$("log").open)$("log").showModal();
      try{
        if(action!=="stop")await processQueue(j,snapshot.current,renderLog,jobController.signal,action==="check");
      }catch(e){
        j.error=Object.hasOwn(faults,e.message)?e.message:"storage";
        if(j.error==="rate"){
          j.retryAfter=snapshot.retryAfter=state.retryAfter=Date.now()+300000;
          await saveState(db,snapshot);
        }
      }
      await checkpoint(j);
    });
  }catch(e){error=e;}
  finally{
    // Keep actions locked through the final asynchronous read and gallery refresh.
    try{
      if(changed){
        journal=await readJournal();
        await promoteLabels();
        installRows(rows,true,quickView);notifyPanels("updated");
      }
    }catch(e){error=e;}
    writing=false;jobController=null;$("compose").inert=false;
    $("historyPick").disabled=false;$("logClose").disabled=false;$("logButtons").inert=false;
    controls();planHints();
    if(error&&error.message!=="pause"){
      if($("compose").open)$("planError").textContent=tr(faults[error.message])||tr(faults.storage);
      else{if($("log").open)$("log").close();showFailure(error);}
    }else{renderLog();if(quickView&&changed)finishWorkEdit(journal);}
  }
}
$("apply").onclick=()=>executeJob("start");
$("checkJob").onclick=()=>executeJob("check");
$("resumeJob").onclick=()=>{
  const c=summarize(journal);
  if(!c.pending){executeJob("check");return;}
  const action=journal.undo?tr("отмену"):removalJob(journal)?tr("удаление тегов"):tr("добавление");
  if(confirm(formatCopy("Продолжить {action} на Pixiv? Осталось отправить {n}. Теги — {tags}",
    {action,n:fmt(c.pending),tags:journal.tags.join(" · ")})))executeJob("resume");
};
$("stopJob").onclick=()=>{
  if(confirm(tr("Снять остаток очереди без продолжения? Уже выполненные изменения останутся на Pixiv. Несверенные отправки не попадут в отмену.")))executeJob("stop");
};
$("retryJob").onclick=()=>{
  if(!$("log").open||$("retryJob").hidden||$("retryJob").disabled||viewedJob||!journal)return;
  const count=summarize(journal).unchanged;
  if(!count||journal.stopped||pendingJob(journal))return;
  const prompt=deleting(journal)?"Повторить удаление тегов на Pixiv?":"Повторить добавление тегов на Pixiv?";
  const details=formatCopy("Только записи «Без изменений» — {count}. Теги — {tags}. При расхождениях пропустим работу.",
    {count:fmt(count),tags:journal.tags.join(" · ")});
  if(confirm(tr(prompt)+"\n"+details))executeJob("retry");
};
$("undoJob").onclick=()=>{
  const selected=displayedJob();
  const action=removalJob(selected)?tr("Восстановить только снятые этой операцией теги на Pixiv?"):tr("Удалить только добавленные этой операцией теги на Pixiv?");
  if(confirm(action+"\n"+dateText(selected.created)+" · "+selected.tags.join(" · ")+tr("\nЗакладок для проверки — ")+fmt(summarize(selected).done)+tr(". При расхождениях пропустим работу.")))executeJob("undo");
};
