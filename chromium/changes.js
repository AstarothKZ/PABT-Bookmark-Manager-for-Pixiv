"use strict";
const diffNames={added:"Новые закладки",hidden:"Стали недоступны",back:"Снова доступны",lost:"Исчезли из закладок",
  public:"Публичные теги",mine:"Мои теги",title:"Название работы",author:"Имя автора",visibility:"Видимость"};
const recordMapKey="pastWorks";
let pastByBookmark=new Map(),pastWorks=new Map(),changeSummary=null,fullSummary=null,changeFilter=null,recordsReadOnly=[];
function pastRecord(r){return r.workId?pastWorks.get(r.workId):pastByBookmark.get(r.bookmarkId);}
function workPair(r){return (r.bookmarkId||"")+"#"+(r.workId||"");}
function rememberRow(r,at){
  const copy={at};
  for(const name of ["bookmarkId","workId","authorId","author","title","pages","kind","width","height","xRestrict","sensitive","masked","scope","thumb","publishedAt","publicTags","unavailable","tagStatus","mine"])
    if(r[name]!==undefined)copy[name]=r[name];
  return copy;
}
function compareCollections(previous,current,archive,mode,baseline,checked=current.length){
  const at=Date.now(),past=new Map(archive),events=[],counts=Object.fromEntries(Object.keys(diffNames).map(k=>[k,0]));
  const old=new Map(previous.filter(itemKey).map(row=>[itemKey(row),row]));
  function event(kinds,before,after){
    for(const kind of kinds)counts[kind]++;
    events.push({kinds,before:before?rememberRow(before,baseline):null,after:after?rememberRow(after,at):null});
  }
  function keep(r){
    if(!r.unavailable&&validProfile(r.workId))past.set(r.workId,rememberRow(r,baseline));
  }
  for(const row of current){
    const key=itemKey(row),prior=old.get(key);
    if(!key)continue;
    if(prior?.workId&&row.workId&&prior.workId!==row.workId)throw Error("conflict");
    old.delete(key);
    if(!baseline)continue;
    if(!prior){event(["added"],null,row);continue;}
    if(prior===row)continue;
    const kinds=[];
    if(!prior.unavailable&&row.unavailable){keep(prior);kinds.push("hidden");}
    if(prior.unavailable&&!row.unavailable)kinds.push("back");
    if(prior.scope!==row.scope)kinds.push("visibility");
    if(!prior.unavailable&&!row.unavailable){
      if(prior.title&&row.title&&prior.title!==row.title)kinds.push("title");
      if(prior.author&&row.author&&prior.author!==row.author)kinds.push("author");
      if(Array.isArray(prior.publicTags)&&Array.isArray(row.publicTags)&&!sameTags(prior.publicTags,row.publicTags))kinds.push("public");
    }
    const a=realTags(prior),b=realTags(row);
    if(a&&b&&!sameTags(a,b))kinds.push("mine");
    if(kinds.length)event(kinds,prior,row);
  }
  if(mode==="full")for(const r of old.values()){keep(r);event(["lost"],r,null);}
  // Re-bookmarking can create a new bookmark ID while keeping the work ID.
  for(const r of current)if(!r.unavailable)past.delete(r.workId);
  return {past,summary:{mode,at,baseline,counts,events,total:current.length,checked,initial:!baseline}};
}
function saveChanges(store,diff){
  const {summary,past}=diff;
  store.put([...past],recordMapKey);
  store.put(summary,"lastComparison");
  if(summary.mode==="full"){
    store.delete("previousFull");
    store.delete("apiLock");
  }else if(changeSummary?.mode==="full")store.put(changeSummary,"previousFull");
}
async function loadInsights(){
  const data=await storeCall(db,"readonly",s=>({result:["lastComparison","previousFull",recordMapKey,"apiLock","readOnlyEvents"].map(key=>s.get(key))}));
  const [last,full,past,lock,records]=data.map(req=>req.result);
  changeSummary=last||null;fullSummary=full||null;pastWorks=new Map(past||[]);
  pastByBookmark=new Map([...pastWorks.values()].filter(r=>r.bookmarkId).map(r=>[r.bookmarkId,r]));
  apiLock=schemaFaults.includes(lock)?lock:null;recordsReadOnly=records||[];
  $("openChanges").disabled=!last;
  $("openPast").disabled=!pastWorks.size;
  $("openRecords").hidden=!recordsReadOnly.length;
  if(changeFilter&&changeFilter.at!==last?.at&&changeFilter.at!==full?.at)changeFilter=null;
}
function declineRisk(prev,diff){
  const s=diff.summary;
  if(!s.baseline||!prev.length)return false;
  const limit=Math.min(100,Math.ceil(prev.length*.05));
  if(prev.length-s.total<limit&&s.counts.hidden<limit&&s.counts.lost<limit)return false;
  return !confirm([tr("Коллекция заметно изменилась."),fmt(prev.length)+" → "+fmt(s.total),
    tr("Исчезли из закладок")+" · "+fmt(s.counts.lost),tr("Стали недоступны")+" · "+fmt(s.counts.hidden),
    tr("Заменить локальную копию? При отмене останется прежняя коллекция.")].join("\n"));
}
async function finishFullSync(storage,snapshot,final,hooks){
  const prev=snapshot.current;
  const [before,after,archive]=await Promise.all([loadRows(storage,prev),loadRows(storage,final),
    storeCall(storage,"readonly",s=>s.get(recordMapKey))]);
  const diff=compareCollections(before,after,archive||[],"full",prev?.finished||0);
  const check=countQuality(after);
  if(check.broken)throw Error("unsafeTags");
  if(check.available&&check.noIds===check.available)throw Error("unsafeIds");
  if(hooks.paused()||hooks.signal?.aborted)throw Error("pause");
  if(declineRisk(before,diff)){
    await storeCall(storage,"readwrite",s=>{
      s.delete(rangeOf(final.id));s.put({...snapshot,draft:null},"state");s.put("reduced","apiLock");
    });
    return "kept";
  }
  if(hooks.paused()||hooks.signal?.aborted)throw Error("pause");
  await storeCall(storage,"readwrite",s=>{
    if(prev)s.delete(rangeOf(prev.id));
    s.put({current:final,draft:null},"state");saveChanges(s,diff);
  });
  lastFault=null;
  return "complete";
}
function infoText(value){
  return Array.isArray(value)?value.join(" · ")||"—":value||"—";
}
function archiveExtra(r){
  const meta=[r.author,r.authorId?"ID "+r.authorId:"",knownPixels(r)?r.width+" × "+r.height+" px":"",r.at?dateText(r.at):""].filter(Boolean);
  return meta.join(" · ");
}
function relatedActions(r){
  const controls=el("div","actions");
  if(!validProfile(r.workId))return controls;
  const link=el("a","link",tr("Открыть на Pixiv"));link.href=workHref(r.workId);link.target="_blank";link.rel="noopener noreferrer";
  const author=r.authorId&&authorIndex.get("id:"+r.authorId);
  if(author)controls.append(action(tr("Работы автора"),()=>{
    if($("desk").open)$("desk").close();if($("info").open)$("info").close();
    soloAuthor(author);
  },"link"));
  controls.append(link,action(tr("Поиск"),()=>searchWork({...r,unavailable:true}),"link","search"));
  return controls;
}
let historyURLs=new Map();
function releasePastImages(){
  for(const [image,url] of historyURLs){
    if(image.isConnected&&image.closest("dialog[open]"))continue;
    URL.revokeObjectURL(url);historyURLs.delete(image);
  }
}
async function cachedPicture(r,node){
  if(!r||blocked(r)||!mediaAddress(r.thumb)||!canCache())return;
  const img=el("img","pastCover");img.alt="";img.hidden=true;node.prepend(img);
  const cached=await getPreview(r.thumb);
  if(!cached?.blob||!img.isConnected||!img.closest("dialog[open]")||blocked(r))return;
  const url=URL.createObjectURL(cached.blob);historyURLs.set(img,url);
  img.onload=()=>{img.hidden=false;};img.src=url;
}
function downloadInfo(id){
  const saved=downloadIndex.get(id+":txt")||historyByWork.get(id);
  return saved?tr("Скачано")+" · "+dateText(saved.at)+" · "+saved.path:tr("Нет в истории загрузок");
}
function describePrevious(target,r){
  target.append(el("small","muted",archiveExtra(r)));
  if(r.publicTags?.length)target.append(el("small","archiveDesc",r.publicTags.map(t=>"#"+t).join("  ")));
  if(r.mine?.length)target.append(el("small","archiveDesc",tr("Мои теги")+" · "+infoText(r.mine)));
  target.append(el("small","archiveDesc",downloadInfo(r.workId)));
}
function rememberedPanel(r){
  const node=$("rememberedWork"),past=r.unavailable&&pastRecord(r);
  node.replaceChildren();node.hidden=!past;releasePastImages();
  if(!past)return;
  node.append(el("b","",tr("Последние сведения")),el("p","",past.title));
  describePrevious(node,past);node.append(relatedActions(past));
  if(!r.masked)void cachedPicture(past,node);
}
function displayEvent(e){
  const r=e.after||e.before,prior=pastRecord(r),record=r.unavailable?prior||e.before||r:r;
  const node=el("div","archiveItem"),desc=el("div");
  desc.append(el("b","",workTitle(record)+" · "+(r.workId||record.workId||"—")));
  if(r.unavailable||!e.after)describePrevious(desc,record);
  else desc.append(el("small","muted",archiveExtra(r)));
  const old=e.before,now=e.after;
  if(old&&now)for(const kind of e.kinds){
    const key={title:"title",author:"author",public:"publicTags",mine:"mine",visibility:"scope"}[kind];
    if(!key)continue;
    const value=row=>kind==="visibility"?sectionTitle(row.scope):infoText(kind==="mine"?realTags(row):row[key]);
    desc.append(el("small","",tr(diffNames[kind])+" · "+value(old)+" → "+value(now)));
  }
  desc.append(relatedActions(record));node.append(desc);
  if(!r.masked)void cachedPicture(record,node);
  return node;
}
function openGroup(summary,key,events){
  const pairs=new Set(events.filter(e=>e.after).map(e=>workPair(e.after)));
  $("desk").close();if($("info").open)$("info").close();
  resetFilters(true);beforeSelection=null;setAgeRange(0,2,false);
  changeFilter={key,pairs,at:summary.at};
  showPanel("tools",true);filter();window.scrollTo(0,0);
}
function drawChangeChip(target){
  if(!changeFilter)return;
  const button=btn(tr(diffNames[changeFilter.key]),"pill plus",()=>{changeFilter=null;filter();});
  button.append(icon("x"));target.prepend(button);
}
function eventResults(body,events,summary,key){
  const query=field(tr("Название, тег или ID"),"","search"),list=el("div"),count=el("small","diffCount");
  const open=action(tr("Показать в галерее"),()=>openGroup(summary,key,shown),"link","grid");
  const live=new Set(rows.filter(r=>!inTrash(r)).map(workPair));
  let shown=[];
  function render(){
    const q=norm(query.value);
    shown=q?events.filter(e=>[e.after,e.before,pastRecord(e.after||e.before)].some(r=>r&&
      norm([r.title,r.author,r.workId,r.authorId,...r.publicTags||[],...r.mine||[]].join(" ")).includes(q))):events;
    count.textContent=fmt(shown.length)+" / "+fmt(events.length);
    open.hidden=!summary||!shown.some(e=>e.after&&live.has(workPair(e.after)));
    listWorks(list,shown,displayEvent);releasePastImages();
  }
  query.oninput=render;body.append(line(query,count,open),list);render();
}
function showChanges(summary=changeSummary,key=""){
  if(!summary)return;
  const body=panel(tr("Изменения")),partial=summary.mode==="quick";
  body.append(el("small","muted",tr(partial?"Быстрое обновление":"Полная синхронизация")+" · "+dateText(summary.at)));
  body.append(el("small","muted",tr("Проверено работ")+" · "+fmt(summary.checked)+" / "+fmt(summary.total)));
  if(partial)body.append(el("p","muted",tr("Только перечитанные страницы. Для поиска исчезнувших закладок нужна полная синхронизация.")));
  if(summary.initial)body.append(el("p","muted",tr("Первая копия сохранена. Изменения появятся после следующего обновления.")));
  if(fullSummary&&changeSummary?.mode==="quick")body.append(action(tr(partial?"Последнее полное сравнение":"Быстрое обновление"),()=>showChanges(partial?fullSummary:changeSummary),"link"));
  const grid=el("div","archiveGrid");body.append(grid);
  for(const [name,label] of Object.entries(diffNames)){
    const n=summary.counts[name],button=action(tr(label),()=>showChanges(summary,name));
    button.disabled=!n;button.setAttribute("aria-pressed",String(name===key));
    button.append(el("b","",partial&&name==="lost"?"—":fmt(n)));grid.append(button);
  }
  if(key)eventResults(body,summary.events.filter(e=>e.kinds.includes(key)),summary,key);
  releasePastImages();
}
function archiveWorks(){
  const body=panel(tr("Архив работ"));
  body.append(el("small","muted",tr("Последние сведения из предыдущих копий. Обложки доступны, пока они есть в кэше.")));
  eventResults(body,[...pastWorks.values()].sort((a,b)=>b.at-a.at).map(before=>({before,kinds:[]})));
}
$("openChanges").onclick=$("noticeChanges").onclick=()=>showChanges();
$("openPast").onclick=archiveWorks;
for(const modal of [$("viewer"),$("desk")])modal.addEventListener("close",releasePastImages);
