"use strict";
const $=id=>document.getElementById(id);
const releaseVersion=inExtension?browser.runtime.getManifest().version:"1.0.0";
for(const node of document.querySelectorAll("[data-version]"))node.textContent=releaseVersion;
function el(tag,cls="",text=""){
  const n=document.createElement(tag); n.className=cls;n.textContent=text;return n;
}
const glyphs={
  folder:"M3 5a2 2 0 0 1 2-2h5l3 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h19",
  book:"M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  shuffle:"M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 4-3h3m-3-3 3 3-3 3",
  dots:"M12 5v.1M12 12v.1M12 19v.1",
  globe:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
  bin:"M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7",
  plus:"M12 5v14M5 12h14",
  pencil:"M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4",
  flash:"M13 2 4 14h7l-1 8 10-13h-8z",
  gear:"M10 2h4l.6 2.4 1.7.7 2.1-1.2 2.7 2.8-1.2 2.1.7 1.6L23 11v3l-2.4.6-.7 1.6 1.2 2.1-2.7 2.8-2.1-1.2-1.7.7L14 23h-4l-.6-2.4-1.7-.7-2.1 1.2-2.7-2.8 1.2-2.1-.7-1.6L1 14v-3l2.4-.6.7-1.6-1.2-2.1 2.7-2.8 2.1 1.2 1.7-.7ZM15.7 12.5a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0",
  database:"M4 5.5a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0M4 5.5v13c0 4.5 16 4.5 16 0v-13M4 12c0 4.5 16 4.5 16 0",
  minusTag:"M3 3h9l10 10-9 9L3 12zM7 8h5",
  person:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a8 6 0 0 1 16 0v1",
  history:"M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2",
  undo:"M9 4 3 10l6 6M3 10h12a6 6 0 0 1 0 12h-2",
  side:"M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16",
  tools:"M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 10h18",
  moon:"M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z",
  sun:"M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  up:"M12 20V4m-7 7 7-7 7 7",down:"M12 4v16m-7-7 7 7 7-7",
  check:"M4 12l5 5L20 6",
  sync:"M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3",
  about:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.15",
  help:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1",
  download:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",picture:"M3 4h18v16H3zM3 16l6-6 7 7 3-3 2 2M16 8v.1",
  tag:"M3 3h9l10 10-9 9L3 12zM8 8v.1",tune:"M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  dense:"M3 3h3v3H3zM10.5 3h3v3h-3zM18 3h3v3h-3zM3 10.5h3v3H3zM10.5 10.5h3v3h-3zM18 10.5h3v3h-3zM3 18h3v3H3zM10.5 18h3v3h-3zM18 18h3v3h-3z",
  grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  large:"M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  search:"M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6",x:"M6 6l12 12M6 18 18 6",
  left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",play:"M6 3l14 9-14 9z",
  external:"M13 4h7v7m0-7L10 14M9 5H4v15h15v-5",pause:"M8 5v14m8-14v14",
  lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",pages:"M8 3h13v13H8zM3 8v13h13"
};
function icon(key){
  const n=document.createElementNS("http://www.w3.org/2000/svg","svg");
  n.setAttribute("viewBox","0 0 24 24");n.setAttribute("aria-hidden","true");
  const path=document.createElementNS(n.namespaceURI,"path");
  path.setAttribute("d",glyphs[key]);n.append(path);return n;
}
function labelButton(id,txt,glyph){$(id).replaceChildren(icon(glyph),txt);}
function btn(txt,cls,fn,title){
  const b=el("button",cls,txt);b.type="button";b.onclick=fn;
  if(title){b.title=title;b.setAttribute("aria-label",title);}return b;
}
document.querySelectorAll("[data-icon]").forEach(n=>n.prepend(icon(n.dataset.icon)));
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
const numberFormats=new Map();
function fmt(n){
  const lang=localeCode();
  if(!numberFormats.has(lang))numberFormats.set(lang,new Intl.NumberFormat(lang));
  return numberFormats.get(lang).format(n);
}
const norm=t=>t.trim().normalize("NFKC").toLowerCase();
let byName=new Intl.Collator(localeCode(),{numeric:true});
const kindTitle=["Иллюстрация","Манга","Анимация","Тип неизвестен"];
const aiTitle=["ИИ не указан","Без отметки ИИ","Отмечено как ИИ"];
const dateText=t=>new Date(t).toLocaleString(localeCode(),{dateStyle:"short",timeStyle:"short"});
let account=null,db=null,state={},running=false,paused=false,channel=null;
let rows=[],results=[],available=[],tagPool=[],allTags=[],page=0,partial=false;
let lastBase=null;
let include=new Set(),exclude=new Set(),chosen=new Set(),selectionOnly=false;
const perPage=48;
const typeInputs=[...document.querySelectorAll("#types input")];
let beforeSelection=null;
let translations=new Map(),catalogTags=new Set(),aliasIndex=new Map();
function indexLabel(tag){
  const local=glosses.get(tag)||[], remote=translations.get(tag)||englishHints.get(tag);
  if(!local.length&&!remote)return;
  const aliases=[...new Set([remote,englishHints.get(tag),...local].filter(Boolean))];
  aliasIndex.set(tag,{label:aliases[0],keys:aliases.map(norm),primary:local.length?norm(local[0]):""});
}
function rebuildNames(){
  aliasIndex=new Map();
  for(const tag of catalogTags)indexLabel(tag);
}
function nameRank(tag,q){
  if(!q)return 0;
  const key=norm(tag),names=aliasIndex.get(tag),keys=names?.keys;
  if(key===q)return 0;
  if(keys?.[0]===q||names?.primary===q)return 1;
  if(keys?.includes(q)||key.startsWith(q))return 2;
  if(keys?.some(k=>k.startsWith(q)))return 3;
  if(key.includes(q)||hintCache.get(q)?.has(tag))return 4;
  return keys?.some(k=>k.includes(q))?5:6;
}
function drawTheme(){
  const dark=document.documentElement.dataset.theme==="dark";
  $("theme").replaceChildren(icon(dark?"sun":"moon"));
  $("theme").title=dark?tr("Включить светлую тему"):tr("Включить тёмную тему");
  $("theme").setAttribute("aria-label",$("theme").title);
}
$("theme").onclick=()=>{
  const root=document.documentElement;
  root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";
  remember("theme",root.dataset.theme);drawTheme();
};
drawTheme();
function showPanel(id,show){
  const button=$(id==="filters"?"toggleFilters":"toggleTools");
  $(id).hidden=!show;
  button.setAttribute("aria-expanded",String(show));
  button.title=uiLanguage==="ja"?button.textContent+(show?"を隠す":"を表示"):
    (show?tr("Скрыть "):tr("Показать "))+button.textContent.toLowerCase();
  if(id==="filters")$("collection").classList.toggle("wide",!show);
}
// Restore layout without running any search or dismissal code. Register
// interactive handlers once, after all deferred scripts (including words.js).
function bindCollectionUI(){
  for(const id of ["filters","tools"]){
    const toggle=$(id==="filters"?"toggleFilters":"toggleTools");
    showPanel(id,preference(id,"show")==="show");
    toggle.onclick=()=>{
      const show=$(id).hidden;
      showPanel(id,show);
      if(!show){closeSuggestions();closeAuthors();closePersonal();}
      remember(id,show?"show":"hide");
      planHints();
    };
  }
  bindSearch();bindAuthors();bindPersonal();
}
let shuffleRanks=new Map();
function reshuffle(){
  // Give every work one rank, including works currently filtered out.
  const list=rows.slice();
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  shuffleRanks=new Map(list.map((r,i)=>[itemKey(r)||r,i]));
}
const sortLabels={random:[],published:["Сначала старые","Сначала новые"],new:["Сначала старые","Сначала новые"],pages:["Сначала меньше страниц","Сначала больше страниц"],name:["От А до Я","От Я до А"]};
const dateToggle=$("showDates"),publicationOption=$("sort").querySelector('[value="published"]');
let dateRevision=0;
function dateControls(enabled){
  dateToggle.checked=enabled;
  $("publicationBox").hidden=publicationOption.hidden=publicationOption.disabled=!enabled;
}
dateControls(preference("showDates","true")!=="false");
const oldOrder=preference("sort","new");
$("sort").value=Object.hasOwn(sortLabels,oldOrder)&&(dateToggle.checked||oldOrder!=="published")?oldOrder:"new";
function ascending(){
  return preference("asc."+$("sort").value,String($("sort").value==="name"))==="true";
}
let asc=ascending();
function drawDirection(){
  const button=$("direction"),labels=sortLabels[$("sort").value];
  if($("sort").value==="random"){
    button.replaceChildren(icon("shuffle"));
    button.setAttribute("aria-label",button.title=tr("Перемешать ещё раз"));
    button.dataset.order="random";return;
  }
  button.replaceChildren(icon(asc?"up":"down"));
  const names=novelMode&&$("sort").value==="pages"?["Сначала короче","Сначала длиннее"]:labels;
  button.title=tr(names[asc?0:1])+tr(". Нажмите, чтобы изменить порядок");
  button.setAttribute("aria-label",button.title);
  button.dataset.order=asc?"asc":"desc";
}
drawDirection();
$("sort").onchange=()=>{
  remember("sort",$("sort").value);
  if($("sort").value==="random")reshuffle();else shuffleRanks.clear();
  asc=ascending();drawDirection();resort();
};
$("direction").onclick=()=>{
  if($("sort").value==="random"){reshuffle();resort();return;}
  asc=!asc;remember("asc."+$("sort").value,asc);drawDirection();resort();
};
// Sorting changes the order, never the active set or its tag counts.
function resort(){
  closeAuthors();closeSuggestions();hideWords();publicationRange();page=0;
  sortWorks();
  available=results.filter(r=>!r.unavailable&&r.bookmarkId);
  drawPage();planHints();
}
function sortWorks(){
  const sign=asc?1:-1,order=$("sort").value;
  if(order==="random"){
    if(!shuffleRanks.size)reshuffle();
    for(const r of results){
      const key=itemKey(r)||r;
      if(!shuffleRanks.has(key))shuffleRanks.set(key,Math.random()*shuffleRanks.size);
    }
    const rank=r=>shuffleRanks.get(itemKey(r)||r);
    results.sort((a,b)=>rank(a)-rank(b));
    return;
  }
  // Bookmark IDs are decimal strings, which may exceed the safe integer range.
  function byId(a,b){
    const x=a.bookmarkId||"",y=b.bookmarkId||"";
    return x.length-y.length||(x===y?0:x>y?1:-1);
  }
  results.sort((a,b)=>{
    if(order==="new"){
      if(!!a.bookmarkId!==!!b.bookmarkId)return a.bookmarkId?-1:1;
      return sign*byId(a,b);
    }
    if(order==="published"){
      const av=hasPublication(a),bv=hasPublication(b);
      if(av!==bv)return av?-1:1;
      return (av?sign*(a.publishedAt-b.publishedAt):0)||byId(b,a);
    }
    const pages=order==="pages";
    const av=pages?a.pages>0:!!a.title&&a.title!=="-----";
    const bv=pages?b.pages>0:!!b.title&&b.title!=="-----";
    if(av!==bv)return av?-1:1;
    return (av?sign*(pages?a.pages-b.pages:byName.compare(a.title,b.title)):0)||byId(b,a);
  });
}
$("closeNotice").onclick=()=>notice();
function notice(msg="",warning=false) {
  // The permanent data warning already describes this condition.
  if(warning&&db&&writeBlocked()&&msg===tr(faults[lockReason()]))msg="";
  $("noticeChanges").hidden=true;
  $("noticeText").textContent=msg;$("notice").hidden=!msg;$("notice").classList.toggle("warning",warning);
}
function showFailure(e){logProblem(e.message);notice(tr(faults[e.message])||tr("Не удалось завершить операцию. Обновите панель и попробуйте ещё раз."),true);}
// Render the stage in the current locale even between two network requests.
let activeProgress=null,changingLanguage=false;
function progress(run,label,stats=null){
  if(running)activeProgress={run,label,stats};
  $("progressBox").hidden=false;
  $("stage").textContent=typeof label==="function"?label():label;
  const total=progressTotal(run),done=doneCount(run);
  $("amount").textContent=fmt(done)+" / "+(total?fmt(total):"…");
  $("progressBar").max=total||1;$("progressBar").value=done;
  $("progressNote").textContent=stats?
    tr("Прочитано страниц · ")+fmt(stats.reads)+tr("   ·   Из локальной копии · ")+fmt(stats.reused):
    tr("Публичные ")+fmt(run.counts.show)+tr("  ·  Приватные ")+fmt(run.counts.hide)+
    (running?tr("  ·  Оставьте PABT открытым."):state.current?tr("  ·  Показана предыдущая полная копия."):tr("  ·  Показана часть коллекции."));
  $("restart").hidden=running;
}
const accountToggle=$("showAccount");
accountToggle.checked=preference("showAccount","true")!=="false";
function drawAccount(){
  const show=!!(accountToggle.checked&&account&&db);
  $("accountNumber").textContent=show?"ID "+account:"";
  $("accountBadge").hidden=!show;
  $("startAccount").textContent=show?"ID "+account:"";
  $("startAccount").hidden=!show||$("start").hidden;
}
accountToggle.onchange=()=>{
  remember("showAccount",accountToggle.checked);
  drawAccount();
};
function updateSyncButton(){
  $("sync").hidden=panelStartup.failed;
  $("sync").disabled=!db||(!running&&panelStartup.pending)||writing||(running&&paused);
}
function controls(){
  if(syncRefresh)queueMicrotask(refreshSharedView);
  drawAccount();
  drawFeatureUI();
  $("language").disabled=writing||changingLanguage;
  const draft=state.draft;
  updateSyncButton();
  updateActions();
  $("erase").disabled=!db || running || writing || !!activeDownload || !(draft||state.current||transferState||downloadLog.length||recordsReadOnly.length||localTags.size||userDictionary||translations.size||pastWorks.size);
  $("chooseProfile").disabled=!db||running||writing||!!activeDownload;
  $("report").disabled=!db||running||writing;
  $("healthButton").disabled=!db;
  paintHealth();
  const sync=$("sync");
  const caption=running?(paused?tr("Останавливаем…"):quickRunning?tr("Остановить"):tr("Пауза")):draft?tr("Продолжить"):state.current?tr("Обновить коллекцию"):tr("Синхронизировать");
  sync.classList.toggle("compactSync",!!state.current&&!running&&!draft);
  sync.setAttribute("aria-label",caption);
  sync.replaceChildren(icon(running?"pause":draft?"play":"sync"),el("span","syncCaption",caption));
  if(!running){
    $("progressBox").hidden=!draft;
    if(draft)progress(draft,draft.error?tr("Синхронизация прервана"):tr("Синхронизация на паузе"));
  }
  $("dbInfo").textContent=!db?tr("Укажите ID профиля или откройте PABT из закладок Pixiv."):(tr("Профиль ")+account+". "+
    (state.current?formatCopy("Записей в полной копии — {n}.",{n:fmt(doneCount(state.current))})+" ":tr("Полной копии пока нет. "))+
    (draft?tr("В процессе загрузки сохранено ")+fmt(doneCount(draft))+".":""));
}
// A status check belongs only to the visible welcome screen. It never
// switches the selected catalog, gates local operations or starts a sync.
let connectionLookup=null,connectionState=null;
const connectionText={
  offline:"Нет подключения",waiting:"Проверяем вход в Pixiv…",
  connected:"Подключено к Pixiv",unknown:"Вход в Pixiv не подтверждён",
  guest:"Требуется вход в Pixiv",denied:"Pixiv отказал в доступе",
  different:"В Pixiv открыт другой аккаунт",failed:"Pixiv недоступен",
  limited:"Pixiv ограничил запросы"
};
function paintConnection(){
  const status=$("connection");
  const waiting=!!connectionLookup;
  const key=navigator.onLine===false?"offline":waiting?"waiting":
    connectionState||(panelStartup.pending?"waiting":"unknown");
  status.dataset.state=key;
  status.textContent=tr(connectionText[key]);
  // The old request failure must not look like a current denial after sign-in.
  const reason=state.draft?.error;
  if(key==="connected"&&!running&&["denied","accountChanged","signedOut","redirect","notJSON","network","timeout","http"].includes(reason)&&
     $("noticeText").textContent===tr(faults[reason]))notice();
  if(!running&&state.draft?.error&&!panelStartup.pending){
    const help=key==="connected"?"Нажмите «Продолжить», чтобы возобновить синхронизацию.":
      key==="different"?"Смените аккаунт в PABT или войдите в прежний профиль на Pixiv.":
      key==="guest"?"Войдите в Pixiv и нажмите «Продолжить».":"Синхронизация прервана";
    $("startPhase").textContent=tr(help);
  }
  const mismatch=key==="different"&&!!db&&!running&&!panelStartup.pending;
  $("switchProfile").hidden=!mismatch;
  $("start").hidden=mismatch||panelStartup.pending||!db||running||!!state.draft;
  drawAccount();
  $("checkConnection").hidden=!inExtension||!db||running||panelStartup.pending;
  $("checkConnection").disabled=waiting||key==="offline";
}
function cancelConnection(){
  const ctrl=connectionLookup;
  connectionLookup=null;
  ctrl?.abort();
}
// Initial discovery and the status button share a single cancellable lookup.
async function checkConnection(initial=false){
  if(!inExtension||connectionLookup||running||writing||panelStartup.failed)return;
  if(initial?panelProfile||db:!db||panelStartup.pending||document.hidden||$("welcome").hidden||navigator.onLine===false)return;
  const ctrl=connectionLookup=new AbortController();
  if(initial){
    panelStartup.begin("PROFILE");
    controls();landing();panelStartup.reveal();
  }else paintConnection();
  const result=await readSession(ctrl.signal);
  if(connectionLookup!==ctrl)return;
  connectionLookup=null;
  if(initial){
    connectionState=result.id?"connected":result.state;
    if(result.id&&!ctrl.signal.aborted)return openProfileId(result.id);
    panelStartup.done();landing();
  }else if(!$("welcome").hidden&&!running){
    connectionState=result.id?sessionLabel(result.id,account):result.state;
    paintConnection();
  }
}
$("checkConnection").onclick=()=>checkConnection();
// A separate document releases all old DB handles, queues and listeners together.
// Skip the last-catalog shortcut for this navigation only, including after erasure.
function chooseProfile(){
  if(running||writing||activeDownload)return;
  const url=new URL("index.html",location.href);
  url.searchParams.set("choose","1");
  if(novelMode)url.searchParams.set("mode","novels");
  location.replace(url.href);
}
$("switchProfile").onclick=$("chooseProfile").onclick=chooseProfile;
window.addEventListener("offline",()=>{
  if(db)cancelConnection();
  connectionState=null;paintConnection();
});
window.addEventListener("online",()=>{paintConnection();checkConnection();});
document.addEventListener("visibilitychange",()=>{
  if(!db||$("welcome").hidden)return;
  if(document.hidden){cancelConnection();connectionState=null;}
  else if(!connectionState){paintConnection();checkConnection();}
});
async function openProfileId(id){
  if(!validProfile(id)||panelProfile||db)return;
  panelProfile=id;
  panelParams.delete("choose");
  panelParams.set("profile",id);
  if(novelMode)panelParams.set("mode","novels");
  history.replaceState(null,"","?"+panelParams);
  await init();
}
$("findProfile").onclick=()=>{
  if(connectionLookup){connectionLookup.abort();return;}
  checkConnection(true).catch(panelStartup.fail);
};
$("openProfile").onsubmit=event=>{
  event.preventDefault();
  const id=$("profileNumber").value.trim();
  if(!validProfile(id)||connectionLookup||panelProfile)return;
  connectionState=null;
  panelStartup.begin("DB");
  openProfileId(id).catch(panelStartup.fail);
};
function welcomeState(){
  const profileLookup=!panelProfile&&!!connectionLookup;
  const pending=panelStartup.pending,manual=!pending&&!db&&!panelProfile;
  $("openProfile").hidden=!manual;
  $("findProfile").hidden=!inExtension||(!profileLookup&&!manual);
  $("findProfile").textContent=tr(profileLookup?"Ввести ID вручную":"Определить ID");
  const phase=$("startPhase");
  phase.hidden=!pending&&!manual&&!state.draft&&!running;
  phase.toggleAttribute("data-busy",pending||running);
  phase.toggleAttribute("data-help",manual);
  phase.textContent=tr(profileLookup?"Определяем ID профиля Pixiv…":
    pending?"Открываем коллекцию…":
    manual?"Войдите в Pixiv и повторите попытку или введите ID вручную.":
    running?"Собираем коллекцию":state.draft?.error?"Синхронизация прервана":"Синхронизация на паузе");
  paintConnection();
}
function landing(){
  if(panelStartup.failed)return;
  if(history.state?.pabt)history.replaceState(null,"");
  $("panels").hidden=true;$("collection").hidden=true;$("welcome").hidden=false;
  welcomeState();
  if(db&&!connectionState)checkConnection();
}
async function reload(keep=false,shared=false){
  await flushLabels();
  panelStartup.step("DATA");
  const firstCollection=!state.current&&!rows.length;
  const snapshot=await stateOf(db);
  const run=snapshot.current || snapshot.draft;
  const [data,selection,english,job,archive,extras]=await Promise.all([
    loadRows(db,run),loadSelection(),storeCall(db,"readonly",s=>s.get("english")),
    readJournal(),readArchive(),readExtras()
  ]);
  panelStartup.step("LOCAL");
  if(shared&&(!syncTabs()||localInteraction())){syncRefresh=syncTabs();return;}
  state=snapshot;partial=!!state.draft&&!state.current;
  journal=job;jobArchive=archive;viewedJob=null;
  loadExtras(extras,data);
  englishHints=new Map(english||[]);
  await Promise.all([useHintLanguage(),loadOrganizer(),loadInsights()]);
  if(shared&&(!syncTabs()||localInteraction())){syncRefresh=syncTabs();return;}
  chosen=new Set(selection||[]);
  if(selectionQueued&&!syncRefresh)queueMicrotask(receiveSelection);
  panelStartup.step("GALLERY");
  installRows(data,keep);
  // An empty section in another tab must not displace a saved gallery.
  if(inExtension&&firstCollection&&(state.current||data.length||
     panelStartup.pending&&(choosingProfile||!validProfile(preference("lastCatalog","").split("/")[0])))){
    remember("lastCatalog",account+"/"+collectionKind);
  }
  if(running)return; // synchronize renders the final state and any error once.
  controls();
  if(state.draft?.error)showFailure(Error(state.draft.error));
  else if(state.uncertain)showFailure(Error("reconcile"));
}
let syncController,quickRunning=false;
async function synchronize(restart=false,quick=false){
  if(!db||running||writing)return;
  cancelConnection();
  quickRunning=quick;syncController=new AbortController();running=true;closeSuggestions();paused=false;notice();controls();
  if($("collection").hidden) landing();
  if($("viewer").open)$("viewer").close();
  let outcome,err;
  try {
    const hooks={progress,paused:()=>paused,signal:syncController.signal,onResponse:status=>{
      // Public pages can be readable when signed out. A successful response
      // alone is insufficient to identify the signed-in user.
      if(status&&connectionState!==status){connectionState=status;paintConnection();}
    }};
    outcome=quick?await quickRefresh(hooks):await syncCatalog(account,db,restart,hooks);
  }catch(e){
    err=e;
    if(e.message==="denied")connectionState="denied";
    if(e.message==="signedOut")connectionState="guest";
    if(e.message==="accountChanged")connectionState="different";
    if(["redirect","notJSON"].includes(e.message))connectionState="unknown";
    if(["network","timeout","http"].includes(e.message))connectionState="failed";
    if(e.message==="rate")connectionState="limited";
  }
  $("sync").disabled=true;
  try {await reload(!!state.current);}catch(e){err=e;}
  running=false;quickRunning=false;activeProgress=null;planHints();
  if(!$("welcome").hidden)welcomeState();
  if(err)showFailure(err);
  else if(outcome==="kept")notice(tr(faults.reduced),true);
  else if(outcome==="quick")notice(tr("Быстрое обновление завершено. Новых закладок — ")+fmt(state.current.syncStats.added)+tr(". Из локальной копии — ")+fmt(state.current.syncStats.reused)+".");
  else if(outcome==="cancelled")notice(tr("Быстрое обновление остановлено. Предыдущая копия сохранена."));
  else if(outcome==="complete")notice(formatCopy("Синхронизация завершена. Закладок в локальной копии — {n}.",{n:fmt(rows.length)}));
  else notice(tr("Загрузка приостановлена. Продолжить можно после закрытия и повторного запуска панели."));
  controls();
  if(!err&&["quick","complete"].includes(outcome)&&changeSummary&&!changeSummary.initial){
    $("noticeChanges").hidden=false;
    $("noticeChanges").textContent=tr("Изменения")+" · "+fmt(changeSummary.events.length);
  }
  if(err?.message!=="busy")notifyPanels("updated");
}
$("sync").onclick=()=>{
  if(running){paused=true;syncController?.abort();controls();return;}
  if(!state.current||state.draft){synchronize(!!state.draft&&schemaFaults.includes(state.draft.error));return;}
  $("lastSync").textContent=state.uncertain?tr(faults.reconcile):
    tr("Последняя полная загрузка · ")+dateText(state.current.fullAt||state.current.finished);
  $("quickSync").disabled=!!state.uncertain||writeBlocked();
  if(writeBlocked())$("lastSync").textContent=tr(faults[lockReason()]);
  $("syncChoice").showModal();
};
$("quickSync").onclick=()=>{$("syncChoice").close();synchronize(false,true);};
$("fullSync").onclick=()=>{$("syncChoice").close();synchronize(true);};
$("start").onclick=()=>synchronize();
$("restart").onclick=()=>{
  if(confirm(tr("Начать загрузку заново? Неполная локальная копия будет заменена. Последняя полная копия сохранится.")))synchronize(true);
};
$("erase").onclick=async()=>{
  if(!db||running||writing||activeDownload||!confirm(tr("Удалить локальную копию этого раздела, включая журнал, пустые теги и корзину? Закладки на Pixiv останутся без изменений.")))return;
  try {
    stopHints(true);discardLabels();cacheEpoch++;
    await transferLock(()=>catalogLock(account,async()=>{
      await sweepArchives();
      await storeCall(db,"readwrite",s=>s.clear());
    }));
    if(preference("lastCatalog","")===account+"/"+collectionKind){
      try{localStorage.removeItem("pabt.lastCatalog");}catch{}
    }
    $("info").close();clearLocalSelection();cancelConnection();connectionState=null;
    notifyPanels("erased");
    if(inExtension&&navigator.onLine!==false){chooseProfile();return;}
    chosen.clear();previews.clear();spaceIssue=false;lastFault=null;translations.clear();hintCache.clear();
    await reload();notice(tr("Локальная копия удалена."));
  }catch(e){$("info").close();showFailure(e);}
};
function installRows(items,keep=false,keepViewer=false){
  stopHints();catalogTags=new Set();
  if($("viewer").open&&!keepViewer)$("viewer").close();
  if($("tagList").open)$("tagList").close();
  thumbs.reset();$("gallery").replaceChildren();
  if(items!==rows){shuffleRanks.clear();pagesCache.clear();}
  rows=items;lastBase=null;hints=[];quality=countQuality(rows);
  if(!apiLock&&state.current&&!state.current.restored){
    if(quality.broken)apiLock="unsafeTags";
    else if(quality.available&&quality.noIds===quality.available)apiLock="unsafeIds";
  }
  const validIds=new Set();let publicCount=0,emptyCount=0,unknownCount=0,missing=0;
  personalIndex.clear();
  for(const r of rows){
    r.type=[0,1,2].includes(r.kind)?r.kind:3;
    const tags=r.publicTags||[];
    r.tags=tags.length>1&&new Set(tags).size!==tags.length?[...new Set(tags)]:tags;
    for(const tag of r.tags)catalogTags.add(tag);
    r.personal=r.mine ?? (r.tagStatus==="noEntry" && !r.unavailable ? []:null);
    if(r.personal?.length)for(const t of r.personal.length===1?r.personal:new Set(r.personal)){
      personalIndex.set(t,(personalIndex.get(t)||0)+1);
    }
    if(r.scope==="show")publicCount++;
    if(!r.personal)unknownCount++;else if(!r.personal.length)emptyCount++;
    if(r.unavailable)missing++;
    if(chosen.size&&r.bookmarkId&&!r.unavailable&&!inTrash(r))validIds.add(r.bookmarkId);
  }
  rebuildNames();indexAuthors();tagTokens.clear();wordCache.clear();wordSource++;warmWords(true);
  chosen=new Set([...chosen].filter(id=>validIds.has(id)));
  rebuildPersonal();
  hasOldSizes=!novelMode&&rows.some(r=>!r.unavailable&&!Object.hasOwn(r,"width"));
  hasOldDates=rows.some(r=>!r.unavailable&&!Object.hasOwn(r,"publishedAt"));
  hasOldRatings=rows.some(r=>!r.unavailable&&!Object.hasOwn(r,"xRestrict"));
  $("otherType").hidden=!rows.some(r=>r.type===3);
  if(!rows.length&&!state.current){results=[];available=[];tagPool=[];allTags=[];hints=[];landing();return;}
  cancelConnection();connectionState=null;
  $("panels").hidden=false;$("collection").hidden=false;$("welcome").hidden=true;
  const counts=[
    [tr("Публичные"),publicCount],
    [tr("Приватные"),rows.length-publicCount],
    [tr("Без моих тегов"),emptyCount],
    [tr("Статус тегов неизвестен"),unknownCount],
    [tr("Недоступны"),missing],
    [tr("Нет ссылки на превью"),quality.noPreview]
  ];
  $("catalogInfo").replaceChildren();
  for(const [text,n] of counts){
    const line=el("div","row",text);line.append(el("b","",fmt(n)));$("catalogInfo").append(line);
  }
  if(keep)filter(page);else resetFilters();
}
function resetFilters(skipDraw=false){
  setWords();clearPixels();changeFilter=null;
  for(const id of ["mine","visibility","access","match","ai"])$(id).selectedIndex=0;
  for(const input of typeInputs)input.checked=true;
  for(const id of ["min","max","publishedFrom","publishedTo","query"])$(id).value="";
  resetAuthor();resetPersonal();closeSuggestions(); include.clear();exclude.clear();selectionOnly=false;
  if(skipDraw!==true){setAgeRange(0,2,false);beforeSelection=null;filter();}
}
$("reset").onclick=$("resetEmpty").onclick=resetFilters;
for(const input of [...typeInputs,...["ai","visibility","access","match"].map($)])input.onchange=()=>filter();
$("mine").onchange=()=>{resetPersonal();filter();};
let debounce,hasOldRatings=false,hasOldDates=false;
const hasPublication=r=>Number.isFinite(r.publishedAt);
const publicationFormats=new Map();
function publicationTime(r,detail=false){
  if(!dateToggle.checked||!hasPublication(r))return null;
  const lang=localeCode();
  if(!publicationFormats.has(lang)){
    const day={day:"2-digit",month:"2-digit",year:"numeric"};
    publicationFormats.set(lang,[
      new Intl.DateTimeFormat(lang,day),
      new Intl.DateTimeFormat(lang,{...day,hour:"2-digit",minute:"2-digit"})
    ]);
  }
  const [short,full]=publicationFormats.get(lang);
  const time=el("time","published",(detail?full:short).format(r.publishedAt));
  time.dateTime=new Date(r.publishedAt).toISOString();
  time.title=tr("Дата публикации")+" · "+full.format(r.publishedAt);
  return time;
}
const fromDate=$("publishedFrom"),toDate=$("publishedTo");
for(const input of [fromDate,toDate])input.oninput=()=>filter();
$("clearDates").onclick=()=>{fromDate.value=toDate.value="";filter();fromDate.focus();};
function applyDateSetting(enabled){
  const reorder=!enabled&&$("sort").value==="published";
  const reset=!enabled&&(reorder||fromDate.value||toDate.value||!fromDate.validity.valid||!toDate.validity.valid);
  dateControls(enabled);
  if(!enabled){
    // Invalidate date conditions saved by “selected only” and solo author views.
    dateRevision++;
    fromDate.value=toDate.value="";
    if(reorder){
      $("sort").value="new";remember("sort","new");asc=ascending();drawDirection();
    }
  }
  if($("collection").hidden)return;
  if(reset)filter();else drawPage();
}
dateToggle.onchange=()=>{
  remember("showDates",dateToggle.checked);
  applyDateSetting(dateToggle.checked);
};
function readDateSetting(){
  const enabled=preference("showDates","true")!=="false";
  if(dateToggle.checked===enabled)return;
  // Do not change a selection or a viewer's navigation order under an open modal.
  const modal=document.querySelector("dialog[open]:not(#info)");
  if(modal){modal.addEventListener("close",readDateSetting,{once:true});return;}
  applyDateSetting(enabled);
}
window.addEventListener("storage",e=>{
  if(e.key==="pabt.showDates"||e.key===null)readDateSetting();
  if(e.key==="pabt.showAccount"||e.key===null){
    accountToggle.checked=preference("showAccount","true")!=="false";
    drawAccount();
  }
});
function publicationRange(){
  // Local calendar days, including the end date even on a 23- or 25-hour day.
  const start=fromDate.value?new Date(fromDate.value+"T00:00:00").getTime():-Infinity;
  const last=toDate.value?new Date(toDate.value+"T00:00:00"):null;
  const end=last?last.setDate(last.getDate()+1):Infinity;
  const badInput=!fromDate.validity.valid||!toDate.validity.valid||Number.isNaN(start)||Number.isNaN(end);
  const error=badInput?tr("Проверьте введённые даты."):start>=end?tr("Начальная дата позже конечной."):"";
  const active=!!(fromDate.value||toDate.value||error);
  $("clearDates").hidden=!active;
  for(const input of [fromDate,toDate])input.setAttribute("aria-invalid",String(!!error));
  const note=$("dateNote");
  note.textContent=error||(hasOldDates&&(active||$("sort").value==="published")?
    tr("Для загрузки дат старых закладок выполните полную синхронизацию."):"");
  note.hidden=!note.textContent;
  return {start,end,active,error};
}
for(const n of [$("min"),$("max")])n.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>filter(),150);};
// Ranking is stable within a frequency. Bucket common counts instead of
// sorting tens of thousands of one-off tags on every change.
function countTags(list){
  const map=new Map();
  for(const r of list){
    const untagged=r.personal?.length===0;
    for(const tag of r.tags){
      let item=map.get(tag);
      if(!item){item={tag,n:0,left:0};map.set(tag,item);}
      item.n++;if(untagged)item.left++;
    }
  }
  const buckets=new Map(),ranked=[];
  for(const item of map.values()){
    let group=buckets.get(item.n);
    if(!group){group=[];buckets.set(item.n,group);}
    group.push(item);
  }
  for(const n of [...buckets.keys()].sort((a,b)=>b-a))for(const t of buckets.get(n))ranked.push(t);
  return ranked;
}
function filter(targetPage=0){
  if(selectionOnly&&!chosen.size){restoreFilter();return;}
  closeAuthors();closeSuggestions();
  page=0;
  const mine=$("mine").value;
  $("personalBox").hidden=mine!=="some";
  drawPersonal();
  const [low,high]=ageRange,limited=low!==0||high!==2;
  $("ratingNote").hidden=!limited||!hasOldRatings;
  const dates=publicationRange();
  const min=Number($("min").value),max=Number($("max").value);
  const geometry=pixelFilter();
  const matcher=compileSpec(filterSnapshot(),dates,geometry);
  const narrowed=include.size||exclude.size||terms.length,base=[];
  let same=!!lastBase;
  results=[];
  for(let i=0;i<rows.length;i++){
    const r=rows[i];
    if(changeFilter&&!changeFilter.pairs.has(workPair(r)))continue;
    if(selectionOnly&&!chosen.has(r.bookmarkId)||!matcher.base(r))continue;
    if(same&&lastBase[base.length]!==r)same=false;
    base.push(r);
    if(!narrowed||matcher.tags(r,i))results.push(r);
  }
  // Reuse counts only for the identical, ordered set of row objects.
  // installRows invalidates it even on in-place journal edits.
  if(!same||lastBase.length!==base.length)tagPool=countTags(base);
  lastBase=base.length===rows.length?rows:base;
  allTags=results.length===base.length?tagPool:countTags(results);
  sortWorks();
  available=results.filter(r=>!r.unavailable&&r.bookmarkId);
  drawUnavailableActions();
  $("found").textContent=fmt(results.length);
  const summary=uiLanguage==="en"?fmt(rows.length)+(partial?" in partial copy":" in collection"):
    tr("Из ")+fmt(rows.length)+tr(" в ")+(partial?tr("неполной копии"):tr("коллекции"));
  $("subtitle").textContent=summary+
    (state.current?.restored?" · "+tr("Резервная копия коллекции"):"")+
    (state.current?" · "+dateText(state.current.finished)+(state.current.mode==="quick"?tr(" · Быстрое обновление"):""):"")+
    (trashMap.size?tr(" · В корзине ")+fmt(trashMap.size):"")+
    (selectionOnly?tr(" · Только выбранные"):"");
  $("emptyText").textContent=geometry.error||dates.error||(limited&&hasOldRatings?tr("Обновите коллекцию для отбора по возрастным отметкам."):min&&max&&min>max?tr("Значение «От» больше «До»."):rows.length?tr("Измените фильтры или снимите условия поиска."):tr("В обоих разделах нет закладок."));
  if(Number.isSafeInteger(targetPage)&&targetPage>0&&results.length){
    page=Math.min(targetPage,Math.floor((results.length-1)/perPage));
  }
  drawTags();drawPage();
}
function changeTag(tag,negative=false){
  const set=negative?exclude:include;
  (negative?include:exclude).delete(tag);
  if(set.has(tag))set.delete(tag);else set.add(tag);
  $("query").value="";
  if($("tagList").open)$("tagList").close();
  if($("viewer").open)$("viewer").close();
  filter();window.scrollTo(0,0);
}
function drawTags(){
  const active=$("activeTags"),popular=$("popular");active.replaceChildren();popular.replaceChildren();
  drawAuthor(active);drawTerms(active);drawChangeChip(active);
  for(const [set,negative] of [[include,false],[exclude,true]])for(const t of set){
    const b=tagButton(t,negative?"minus pill":"plus pill",negative?"− ":"+ ",negative,tr("Снять условие · ")+t);
    b.append(icon("x"));active.append(b);
  }
  popular.append(btn(tr("Все теги · ")+fmt(allTags.length),"browse",openTags));
  let shown=0;
  for(const item of allTags){
    if(include.has(item.tag))continue;
    if(shown++===6)break;
    const b=tagButton(item.tag,"tagPill","",false,item.tag+tr(" · без моих тегов ")+fmt(item.left));
    b.append(el("small","",fmt(item.n)));popular.append(b);
  }
  planHints();
}
function tagLine(item,full){
  const {tag,n,left}=item;
  const line=el("div","tagLine");
  const name=tagButton(tag,"name");
  line.append(name,el("span","",fmt(n)));
  if(full)line.append(el("span","",fmt(left)));
  const acts=el("div","actions");
  acts.append(btn(include.has(tag)?"✓":"+","add",()=>changeTag(tag),tr("Включить ")+tag),
    btn(exclude.has(tag)?"✓":"−","sub",()=>changeTag(tag,true),tr("Исключить ")+tag));
  line.append(acts);return line;
}
let tagLimit;
function openTags(){
  $("tagQuery").value="";tagLimit=100;renderTagList();$("tagList").showModal();$("tagScroll").scrollTop=0;planHints();
}
function renderTagList(){
  const order=$("tagSort").value,q=norm($("tagQuery").value);
  const list=q?allTags.filter(i=>nameRank(i.tag,q)<6):order==="alpha"||order==="left"?allTags.slice():allTags;
  if(order==="left")list.sort((a,b)=>b.left-a.left);
  if(order==="alpha")list.sort((a,b)=>byName.compare(a.tag,b.tag));
  $("tagRows").replaceChildren(...list.slice(0,tagLimit).map(i=>tagLine(i,true)));
  if(!list.length)$("tagRows").append(el("p","",tr("Нет совпадений")));
  $("moreTags").hidden=tagLimit>=list.length;
  planHints();
}
$("tagQuery").oninput=$("tagSort").onchange=()=>{tagLimit=100;renderTagList();$("tagScroll").scrollTop=0;};
$("moreTags").onclick=()=>{tagLimit+=100;renderTagList();};

function blocked(r){
  return !!r.masked||($("hideCovers").checked&&(r.sensitive||r.xRestrict!==0));
}
function drawPage(){
  savePanelPosition();
  stopHover();hideCardTags();thumbs.reset();
  const grid=$("gallery");grid.replaceChildren();
  $("empty").hidden=results.length!==0;
  results.slice(page*perPage,(page+1)*perPage).forEach((r,i)=>{
    const card=el("article","card"),index=page*perPage+i;
    const title=workTitle(r);
    const cover=btn("","cover",()=>viewWork(index));
    if(r.unavailable || blocked(r)){
      cover.classList.add("covered");cover.append(icon(r.unavailable?"picture":"lock"),r.unavailable?tr("Недоступно"):tr("Обложка скрыта"));
    }else{
      const img=el("img");img.alt="";img.decoding="async";cover.append(img);
      if(mediaAddress(r.thumb))thumbs.add(img,r.thumb);
      else if(novelMode){cover.replaceChildren(icon("book"),el("span","bookCoverTitle",workTitle(r)));}
      else{img.remove();cover.classList.add("failed");}
    }
    const badges=el("div","badges");
    if(r.private||r.scope==="hide")badges.append(icon("lock"));
    if(r.ai===2)badges.append(el("span","",tr("ИИ")));
    if(r.type===2){badges.append(icon("play"));if(!blocked(r)&&!r.unavailable)hoverAnimation(cover,r);}
    else if(r.novel&&r.pages)badges.append(el("span","",fmt(r.pages)+tr(" зн.")));
    else if(r.pages>1){const p=el("span","",r.pages);p.prepend(icon("pages"));badges.append(p);}
    if(badges.children.length)cover.append(badges);
    const visible=[...cover.childNodes].map(n=>n.textContent).filter(Boolean);
    cover.setAttribute("aria-label",[tr("Просмотреть · ")+title,...visible.filter(t=>t!==title)].join(" · "));
    const check=btn("","check",()=>pickOne(r),tr("Выбрать · ")+r.title);
    check.append(icon("check"));check.disabled=r.unavailable||!r.bookmarkId;
    const desc=el("div","desc");
    desc.append(btn(title,"cardTitle",()=>viewWork(index),title));
    const by=el("div","by");
    by.append(authorLink(r),el("span","",tr(r.novel?"Новелла":kindTitle[r.type])));
    const tags=el("div","miniTags");
    for(const tag of r.tags.slice(0,2))tags.append(tagButton(tag,"mini","#"));
    if(r.tags.length>2)tags.append(cardTagButton(r));
    const personal=el("div","personal");
    personal.append(icon("tag"),el("span","",r.personal===null?tr("Нет данных о тегах"):r.personal.length?r.personal.join(" · "):tr("Без моих тегов")));
    if(r.personal?.length)personal.classList.add("tagged");
    personal.lastElementChild.title=personal.lastElementChild.textContent;
    const posted=publicationTime(r);
    if(posted)personal.append(posted);
    desc.append(by,tags,personal);
    const media=el("div","cardMedia");
    media.append(cover,check);
    if(r.unavailable)attachMissingTools(media,r);
    card.append(media,desc);grid.append(card);
  });
  const nav=$("pagination"),last=Math.ceil(results.length/perPage)-1;
  nav.replaceChildren();
  if(trashMap.size)nav.append(trashButton());
  function go(p){page=p;drawPage();window.scrollTo(0,0);}
  if(last>0){
    const pages=el("div","pageLinks");
    function arrow(way,label){
      const b=btn("","pageArrow",()=>go(page+way),label);
      b.append(icon(way<0?"left":"right"));
      b.disabled=way<0?page===0:page===last;
      return b;
    }
    pages.append(arrow(-1,tr("Предыдущая страница")));
    const start=Math.max(0,Math.min(page-2,last-4));
    const end=Math.min(last,start+4);
    let prev=-1;
    for(let i=0;i<=last;i++)if(i===0||i===last||i>=start&&i<=end){
      if(i>prev+1)pages.append(el("span","ellipsis","…"));
      const b=btn(String(i+1),i===page?"current":"",()=>go(i));
      b.setAttribute("aria-label",tr("Страница ")+(i+1));
      if(i===page)b.setAttribute("aria-current","page");
      pages.append(b);prev=i;
    }
    pages.append(arrow(1,tr("Следующая страница")));
    nav.append(pages);
    if(last>8){
      const manual=el("div","jumpPage"),jump=el("input");
      jump.type="number";jump.inputMode="numeric";jump.min=1;jump.max=last+1;jump.placeholder="№";
      jump.setAttribute("aria-label",tr("Номер страницы"));
      const move=()=>{if(jump.value&&jump.reportValidity())go(jump.valueAsNumber-1);else jump.focus();};
      jump.onkeydown=e=>{if(e.key==="Enter")move();};
      manual.append(jump,btn(tr("Перейти"),"",move));nav.append(manual);
    }
  }
  scheduleCompactTags();selectionState();
}
function onPage(){return results.slice(page*perPage,(page+1)*perPage).filter(r=>r.bookmarkId&&!r.unavailable);}
function selectionState(){
  updateActions();
  const here=onPage(),count=here.filter(r=>chosen.has(r.bookmarkId)).length;
  $("pageCheck").disabled=!here.length;
  $("pageCheck").checked=!!count&&count===here.length;
  $("pageCheck").indeterminate=count>0&&count!==here.length;
  $("all").disabled=partial||!available.length;
  $("all").textContent=partial?tr("Неполная копия"):tr("Выбрать все ")+fmt(available.length);
  $("all").title=partial?tr("Дождитесь завершения загрузки"):tr("Все доступные работы на всех страницах выдачи");
  let hidden=chosen.size;
  if(hidden)for(const r of available)if(chosen.has(r.bookmarkId)&&!--hidden)break;
  $("chosen").textContent=(selectionOnly?tr("К коллекции"):tr("Выбрано ")+fmt(chosen.size))+(hidden?tr(" · скрыто ")+fmt(hidden):"");
  $("choice").classList.toggle("hasChoice",chosen.size>0);
  $("chosen").disabled=!chosen.size&&!selectionOnly;
  $("clear").hidden=$("clear").disabled=!chosen.size;
  $("chosen").setAttribute("aria-pressed",String(selectionOnly));
  [...$("gallery").children].forEach((card,i)=>{
    const selected=chosen.has(results[page*perPage+i].bookmarkId);
    card.classList.toggle("selected",selected);
    card.querySelector(".check").setAttribute("aria-pressed",String(selected));
  });
}
function pickOne(r){
  if(!r.bookmarkId||r.unavailable)return;
  if(chosen.has(r.bookmarkId))chosen.delete(r.bookmarkId);else chosen.add(r.bookmarkId);
  if(chosen.has(r.bookmarkId))saveSelection([r.bookmarkId]);else saveSelection([],[r.bookmarkId]);
  selectionState();
  if(selectionOnly&&!$("viewer").open)filter();
}
// Chromium can unload a background panel without dispatching a final event.
// Save only navigation state, never an editor, pending action or hidden media.
let panelPositionTimer;
function savePanelPosition(){
  if(!inExtension||!account)return;
  clearTimeout(panelPositionTimer);
  panelPositionTimer=setTimeout(()=>{
    if($("collection").hidden)return;
    const viewer=$("viewer").open&&currentWork?workPair(currentWork):null;
    try{history.replaceState({pabt:{filters:filterSnapshot(),viewer}},"");}catch{}
  },100);
}
function resumeDiscardedPanel(){
  const view=document.wasDiscarded&&history.state?.pabt;
  if(!view||$("collection").hidden)return;
  try{
    restoreFilter(view.filters);
    if(view.viewer){
      const index=results.findIndex(row=>workPair(row)===view.viewer);
      if(index>=0)viewWork(index);
    }
  }catch{resetFilters();}
}
function filterSnapshot(){
  return {page,asc,changeFilter,dateRevision,pixels:snapshotPixels(),searchRevision,terms:terms.map(t=>({...t})),searchText:isBroad()&&$("searchText").checked,ages:[...ageRange],authorYes:new Set(authorYes),authorNo:new Set(authorNo),backFromAuthor,selectionOnly,beforeSelection,
    mineYes:[...mineYes],mineNo:[...mineNo],mineAny,
    fields:["ai","mine","visibility","access","match","min","max","publishedFrom","publishedTo","sort"].map(id=>[id,$(id).value]),
    types:typeInputs.map(box=>box.checked),include:new Set(include),exclude:new Set(exclude)};
}
function restoreFilter(prior=beforeSelection){
  selectionOnly=false;
  beforeSelection=null;
  if(prior){
    changeFilter=prior.changeFilter||null;
    include=prior.include;exclude=prior.exclude;authorYes=new Set(prior.authorYes);authorNo=new Set(prior.authorNo);
    restorePersonal(prior);setWords(prior.searchRevision===searchRevision?prior.terms:[]);restorePixels(prior.pixels);
    setAgeRange(...prior.ages,false);
    backFromAuthor=prior.backFromAuthor;selectionOnly=prior.selectionOnly;
    beforeSelection=prior.beforeSelection;
    const useDates=dateToggle.checked&&prior.dateRevision===dateRevision;
    asc=prior.asc;
    for(const [id,value] of prior.fields){
      if(!useDates&&(id==="publishedFrom"||id==="publishedTo"))$(id).value="";
      else if(!useDates&&id==="sort"&&value==="published"){$("sort").value="new";asc=ascending();}
      else $(id).value=value;
    }
    drawDirection();
    remember("sort",$("sort").value);remember("asc."+$("sort").value,asc);
    typeInputs.forEach((box,i)=>box.checked=prior.types[i]);
  }
  $("query").value="";$("authorQuery").value="";
  filter(prior?.page);
}
$("pageCheck").onchange=()=>{
  const ids=onPage().map(r=>r.bookmarkId),on=$("pageCheck").checked;
  for(const id of ids)if(on)chosen.add(id);else chosen.delete(id);
  if(on)saveSelection(ids);else saveSelection([],ids);
  if(selectionOnly)filter();else selectionState();
};
$("all").onclick=()=>{if(partial)return;for(const r of available)chosen.add(r.bookmarkId);saveSelection(available.map(r=>r.bookmarkId));selectionState();};
$("clear").onclick=()=>{const before=[...chosen];chosen.clear();saveSelection([],before);if(selectionOnly)restoreFilter();else selectionState();};
$("chosen").onclick=()=>{
  if(selectionOnly)restoreFilter();
  else{
    beforeSelection=filterSnapshot();
    resetFilters(true);selectionOnly=true;filter();
  }
  window.scrollTo(0,0);
};
for(const b of $("size").children)b.onclick=()=>{
  $("gallery").dataset.size=b.dataset.size;scheduleCompactTags();
  for(const a of $("size").children)a.setAttribute("aria-pressed",String(a===b));
};
async function init(){
  account=panelProfile;
  if(!account){
    panelStartup.done();controls();landing();return;
  }
  panelStartup.begin("DB");
  if(!$("welcome").hidden)welcomeState();
  try{
    // Finish ordinary scratch cleanup before exposing actions that use its
    // transfer lock. A stalled optional storage service must not block startup.
    const cleanup=bounded(cleanScratch,2000).catch(()=>{});
    db=await openCatalog(account);
    prepareImages();
    channel=new BroadcastChannel("probe-"+catalogPrefix+account);
    channel.onmessage=event=>{
      if(event.data==="erased"){
        // Explicit local deletion invalidates the displayed copy everywhere.
        syncRefresh=false;clearLocalSelection();stopHints(true);discardLabels();cacheEpoch++;
        for(const d of document.querySelectorAll("dialog[open]"))d.close();
        reload().catch(showFailure);
        return;
      }
      if(!syncTabs())return;
      if(event.data==="selection"){receiveSelection();return;}
      if(event.data==="downloads"){if(!activeDownload)loadTransfers().catch(showFailure);return;}
      syncRefresh=true;
      refreshSharedView();
    };
    await Promise.all([reload(),cleanup]);
    resumeDiscardedPanel();
    panelStartup.done();
    if($("collection").hidden)landing();
    updateSyncButton();
  }catch(e){
    channel?.close();channel=null;
    panelStartup.fail(e);
  }
}
$("report").onclick=()=>{
  if(!db||running||writing)return;
  const count=fn=>{let n=0;for(const r of rows)if(fn(r))n++;return n;};
  const run=state.current || state.draft;
  const summary={
    diagnostics:healthSummary(),version:releaseVersion,collection:novelMode?"novels":"artworks",inTrash:trashMap.size,localTags:localTags.size,needsFull:!!state.uncertain||writeBlocked(),syncMode:run?.mode||"full",historyCount:jobArchive.length+Number(!!journal),tagJob:journal?{operation:journal.operation||"add",undo:journal.undo,counts:summarize(journal),
      performance:performanceReport(journal),additions:removalJob(journal)?null:summarize({...journal,undo:false}),removals:removalJob(journal)?summarize({...journal,undo:false}):null,reversal:journal.undo?summarize(journal):null,skipped:journal.skip,
      error:Object.hasOwn(faults,journal.error)?journal.error:null}:null,complete:!!state.current&&!state.current.restored,displayed:rows.length,
    sections:run?.counts||null,sync:run?.syncStats||null,
    pending:state.draft?{sync:state.draft.syncStats||null,saved:state.draft.counts,totals:state.draft.totals,
      error:Object.hasOwn(faults,state.draft.error)?state.draft.error:state.draft.error?"other":null}:null,
    authorsWithAvatar:authorPool.filter(a=>!!a.avatar).length,
    loadedAvatarsOnPage:document.querySelectorAll("#gallery .avatar img").length,
    ratingR18:count(r=>r.xRestrict===1),ratingR18G:count(r=>r.xRestrict===2),ratingRefresh:hasOldRatings,
    ...(!novelMode?{withDimensions:count(knownPixels),missingDimensions:count(r=>!r.unavailable&&!knownPixels(r))}:{}),
    withDescription:count(r=>!!r.description),withTranslatedText:count(r=>!!r.translatedText),withPublicationDate:count(hasPublication),availableNoPublicationDate:count(r=>!r.unavailable&&!hasPublication(r)),
    withAuthorId:count(r=>!!r.authorId),publicTags:count(r=>Array.isArray(r.publicTags)),withMyTags:count(r=>r.personal?.length),
    inferredEmpty:count(r=>r.tagStatus==="noEntry"&&r.personal?.length===0),
    unknownMyTags:count(r=>r.personal===null),noThumbnailURL:count(r=>!hasPreviewLink(r.thumb)),
    unavailableWithWorkId:count(canSearchWork),
    unavailableWithTagData:count(r=>r.unavailable&&hasBookmarkPair(r)&&operationTags(r,true)!==null),
    unavailable:count(r=>r.unavailable),novels:count(r=>r.novel),illustrations:count(r=>r.kind===0),manga:count(r=>r.kind===1),
    available:count(r=>!r.unavailable),availableNoPublicTags:count(r=>!r.unavailable&&r.tags.length===0),
    availableNoMyTags:count(r=>!r.unavailable&&r.personal?.length===0),
    availableWithMyTags:count(r=>!r.unavailable&&r.personal?.length),
    availableUnknownMyTags:count(r=>!r.unavailable&&r.personal===null),
    unavailableUnknownMyTags:count(r=>r.unavailable&&r.personal===null),
    unavailableWithMyTags:count(r=>r.unavailable&&r.personal?.length),
    unavailableNoThumbnail:count(r=>r.unavailable&&!hasPreviewLink(r.thumb)),
    withAnyPublicTags:count(r=>r.tags.length>0),englishLabels:aliasIndex.size,
    animations:count(r=>r.kind===2),aiMarked:count(r=>r.ai===2),
    loadedPreviewCount:document.querySelectorAll(".cover img").length?
      [...document.querySelectorAll(".cover img")].filter(img=>img.naturalWidth>0).length:0,
    failedPreviewsOnPage:document.querySelectorAll(".cover.failed").length
  };
  const a=el("a");
  const url=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:"application/json"}));
  a.download="pabt-"+summary.version+"-report.json";a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
};
// The entry point runs after the tagging controls have loaded.
