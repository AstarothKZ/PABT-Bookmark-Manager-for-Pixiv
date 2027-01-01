"use strict";
// JSON is untrusted. Never import write commands, URLs outside the image host,
// browser permissions, resumable jobs, checkpoints or synchronization state.
const backupTime=n=>Number.isSafeInteger(n)&&n>0&&n<8640000000000000;
const settingDefaults={
  theme:"light",language:"en",filters:"show",tools:"show",sort:"new",
  "asc.new":false,"asc.pages":false,"asc.name":true,"asc.published":false,
  showDates:true,showAccount:true,allowNovels:true,allowDownloads:true,
  animationFormat:"webm",bundleZip:false,subfolder:"",translationTarget:"",
  autoTranslate:false,hideCovers:true,keepThumbs:true,animateThumb:true,
  syncTabs:true,skipSaved:true,showSize:true,searchStyle:"exact",searchText:false,allowLauncher:true
};
const settingValues={theme:["light","dark"],language:Object.keys(localeCodes),filters:["show","hide"],
  tools:["show","hide"],sort:["new","pages","name","published","random"],animationFormat:["webm","zip"],searchStyle:["exact","near"]};
const labelKey=lang=>lang==="en"?"english":"tagLabels."+lang;
function portableSettings(){
  const prefs={};
  for(const [key,fallback] of Object.entries(settingDefaults)){
    const value=preference(key,null);
    if(value!==null)prefs[key]=value;
    else if(typeof fallback==="boolean"&&$(key)?.type==="checkbox")prefs[key]=String($(key).checked);
    else prefs[key]=String(fallback);
  }
  prefs.theme=document.documentElement.dataset.theme;prefs.language=uiLanguage;
  if($("launcherSetting").hidden)delete prefs.allowLauncher;
  return prefs;
}
function expectBackup(condition){if(!condition)throw Error("invalidBackup");}
function checkSettings(source){
  const values={};
  for(const [key,fallback] of Object.entries(settingDefaults)){
    if(!source||!Object.hasOwn(source,key))continue;
    const value=source[key];
    expectBackup(typeof value==="string"&&(typeof fallback==="boolean"?["false","true"].includes(value):
      key==="subfolder"?value.length<=512&&validSubfolder(value)!==null:
      key==="translationTarget"?/^([a-zA-Z]{2,3}(-[a-zA-Z]{2,8})?)?$/.test(value):settingValues[key].includes(value)));
    values[key]=value;
  }
  return values;
}
async function applyPortableSettings(prefs){
  if(inExtension&&prefs.allowLauncher!==undefined)await browser.storage.local.set({launcherEnabled:prefs.allowLauncher==="true"});
  for(const [key,value] of Object.entries(prefs))if(key!=="allowLauncher")localStorage.setItem("pabt."+key,value);
}
function backupText(value,max=300){
  expectBackup(typeof value==="string"&&value.length<=max);return value;
}
function backupList(list,fn){
  expectBackup(Array.isArray(list));return list.map(fn);
}
function backupTags(list){
  expectBackup(Array.isArray(list)&&list.length<=100);return list.map(t=>backupText(t));
}
function backupPair(pair){
  expectBackup(Array.isArray(pair)&&pair.length===2&&pair.every(validProfile));return pair;
}
function backupRow(r,archived=false){
  expectBackup(r&&sections.includes(r.scope)&&[true,false].includes(r.unavailable)&&
    (r.workId==null||validProfile(r.workId))&&(r.bookmarkId==null||validProfile(r.bookmarkId))&&
    (r.authorId==null||validProfile(r.authorId))&&(r.private==null||r.private===(r.scope==="hide"))&&
    (r.unavailable||validProfile(r.workId))&&(archived||!!r.novel===novelMode));
  const result={workId:r.workId??null,bookmarkId:r.bookmarkId??null,authorId:r.authorId??null,scope:r.scope,
    private:r.private??null,unavailable:r.unavailable,novel:novelMode,masked:!!r.masked};
  for(const key of ["title","author","language","series","description","translatedText"])
    result[key]=backupText(r[key]??"",["description","translatedText"].includes(key)?6000:300);
  for(const key of ["width","height","kind","ai","pages","xRestrict","publishedAt"]){
    const value=r[key];
    expectBackup(value==null||Number.isSafeInteger(value)&&value>=0&&value<=(key==="publishedAt"?8640000000000000:100000000));
    if(Object.hasOwn(r,key))result[key]=value;
  }
  result.sensitive=r.xRestrict!==0||result.masked||!!r.sensitive;
  result.mine=r.mine==null?null:backupTags(r.mine);
  result.publicTags=r.publicTags==null?null:backupTags(r.publicTags);
  result.tagStatus=["noEntry","empty","tagged","noId","noMap","invalid"].includes(r.tagStatus)?r.tagStatus:"invalid";
  for(const key of ["thumb","avatar"])result[key]=mediaAddress(r[key]);
  return result;
}
function backupDownload(rec){
  expectBackup(rec&&validProfile(rec.workId)&&backupTime(rec.at)&&typeof rec.key==="string"&&
    rec.key.startsWith(rec.workId+":")&&/^\d+:(txt|webm|ugoira|pages-[1-9]\d*)$/.test(rec.key)&&
    typeof rec.job==="string"&&/^[\w-]{1,80}$/.test(rec.job));
  return {workId:rec.workId,job:rec.job,key:rec.key,bundle:!!rec.bundle,at:rec.at,
    path:backupText(rec.path||"",4096),title:backupText(rec.title||"",512)};
}
function backupJournal(job){
  expectBackup(job&&backupTime(job.created)&&typeof job.id==="string"&&/^[\w-]{1,80}$/.test(job.id));
  const items=backupList(job.items,e=>{
    expectBackup(e&&validProfile(e.workId)&&validProfile(e.bookmarkId));
    const delta=job.operation==="remove"?"removed":"added";
    return {workId:e.workId,bookmarkId:e.bookmarkId,before:backupTags(e.before),[delta]:backupTags(e[delta]),
      status:backupText(e.status||"",32),revert:backupText(e.revert||"",32)};
  });
  return {id:job.id,created:job.created,updated:backupTime(job.updated)?job.updated:job.created,
    tags:backupTags(job.tags),undo:!!job.undo,operation:job.operation==="remove"?"remove":"add",items};
}
async function readLabels(){
  const pairs=await Promise.all(Object.keys(localeCodes).map(async lang=>
    [lang,await storeCall(db,"readonly",s=>s.get(labelKey(lang)))||[]]));
  return Object.fromEntries(pairs);
}
async function stableCopy(importing,fn){
  if(!db||activeDownload||running||writing||state.draft||importing&&(state.uncertain||pendingJob(journal)))throw Error("busy");
  return transferLock(()=>catalogLock(account,async()=>{
    const [snapshot,job,extras,ws]=await Promise.all([stateOf(db),storeCall(db,"readonly",s=>s.get(jobKey)),readExtras(),
      storeCall(db,"readonly",s=>s.get("workspace"))]);
    if(snapshot.current?.id!==state.current?.id||snapshot.draft||!!snapshot.uncertain!==!!state.uncertain||
       job?.revision!==journal?.revision||(extras?.revision??null)!==extraRevision||
       (ws?.revision??null)!==dictionaryRevision)throw Error("stale");
    await loadTransfers();
    return fn();
  }));
}
function mergeJournal(items){
  const grouped=new Map();
  for(const j of items)if(!grouped.has(j.id)||grouped.get(j.id).updated<j.updated)grouped.set(j.id,j);
  return [...grouped.values()].sort((a,b)=>b.created-a.created);
}
async function buildPortable(parts=null){
  await flushLabels();
  return stableCopy(false,async()=>{
    if(!state.current)throw Error("stale");
    const take=k=>!parts||parts.has(k);
    const result=catalogBackup(take("catalog"));
    if(!take("catalog")){result.rows=[];delete result.past;}
    if(!take("words"))delete result.workspace;
    if(!take("settings")&&!take("translations"))delete result.language;
    if(take("translations")){
      result.lexicons=await readLabels();
      result.lexicons[uiLanguage]=result.titles;
    }
    delete result.titles;
    if(take("history")){
      const history=journal?[backupJournal(journal)]:[];
      for(const entry of jobArchive)history.push(backupJournal(await readJournal(entry.id)));
      result.history=mergeJournal([...history,...recordsReadOnly]);
    }
    for(const key of ["history","selection","settings","downloads","trash","labels"])if(!take(key))delete result[key];
    return result;
  });
}
function prepareRestore(data){
  if(!db||data.account!==account||data.collection!==collectionKind)throw Error("foreignBackup");
  expectBackup(data.format==="PABT.catalog"&&[1,2].includes(data.version)&&backupTime(data.created));
  const saved=backupList(data.rows,r=>backupRow(r));
  splitCatalog(saved);
  const words=data.workspace?.words??"";
  expectBackup(validDictionary(words));
  const labels=backupList(data.labels||[],t=>backupText(t,100));
  expectBackup(labels.every(t=>t.trim()&&!/[\x00-\x1f]/.test(t)));
  const lexicons={},dict=data.lexicons||{[data.language]:data.titles||[]};
  for(const lang of Object.keys(localeCodes)){
    lexicons[lang]=backupList(dict[lang]||[],pair=>{
      expectBackup(Array.isArray(pair)&&pair.length===2);
      return [backupText(pair[0]),backupText(pair[1],1000)];
    });
  }
  const archived=backupList(data.past||[],r=>{
    const row=backupRow(r,true);expectBackup(validProfile(row.workId)&&backupTime(r.at));
    return rememberRow(row,r.at);
  });
  const stamp=backupTime(data.synced)?data.synced:data.created;
  const old=state.current,live=old?rows:saved,existing=new Set(live.filter(r=>!r.unavailable).map(r=>r.workId));
  const past=new Map(pastWorks),known=new Map(live.map(r=>[r.bookmarkId,r]));
  const recoveredIds=new Set();
  for(const r of archived.concat(old?saved:[])){
    if(r.unavailable||existing.has(r.workId))continue;
    const at=r.at||stamp;
    if((past.get(r.workId)?.at||0)<at){
      past.set(r.workId,rememberRow(r,at));recoveredIds.add(r.workId);
    }
  }
  const matches=([b,w])=>known.get(b)?.workId===w;
  const bin=backupList(data.trash||[],backupPair).filter(matches);
  const selection=backupList(data.selection||[],backupPair).filter(pair=>matches(pair)&&!known.get(pair[0]).unavailable);
  const downloads=backupList(data.downloads||[],backupDownload),history=backupList(data.history||[],backupJournal);
  const settings=checkSettings(data.settings),localId=old?.id;
  return {saved,stamp,past,recovered:recoveredIds.size,words,labels,lexicons,bin,selection,downloads,history,settings,localId,
    account:data.account,collection:data.collection,created:data.created};
}
async function restorePortable(plan,choices){
  if(!choices.size||plan.account!==account||plan.collection!==collectionKind||plan.localId!==state.current?.id)throw Error("stale");
  await stableCopy(true,async()=>{
    const take=k=>choices.has(k);
    const fresh=!state.current&&take("catalog");
    if(!fresh&&!state.current&&(take("selection")||take("trash")))throw Error("stale");
    const bin=new Map(trashMap),labels=new Set(localTags);
    if(take("labels"))for(const name of plan.labels)labels.add(name);
    if(take("trash"))for(const [b,w] of plan.bin)bin.set(b,w);
    const includeSelection=take("selection")||take("trash");
    const shared=take("settings")&&plan.settings.syncTabs!==undefined?plan.settings.syncTabs==="true":syncTabs();
    const picked=take("selection")?plan.selection.map(([id])=>id):[];
    const present=new Set(downloadLog.map(r=>r.job+"/"+r.key));
    const lex=take("translations")?await readLabels():null;
    function store(s){
      if(take("trash")||take("labels"))s.put(packExtras(bin,labels),extrasKey);
      if(shared&&includeSelection)mergeSelection(s,picked,bin.keys());
      if(take("catalog"))s.put([...plan.past],recordMapKey);
      if(take("words"))s.put({words:plan.words,revision:crypto.randomUUID()},"workspace");
      if(lex)for(const lang of Object.keys(localeCodes)){
        const labels=new Map([...plan.lexicons[lang],...lex[lang]]);
        s.put([...labels],labelKey(lang));
      }
      if(take("history"))s.put(mergeJournal([...recordsReadOnly,...plan.history]),"readOnlyEvents");
      if(take("downloads"))for(const rec of plan.downloads){
        const id=rec.job+"/"+rec.key;
        if(!present.has(id)){writeRecord(s,rec);present.add(id);}
      }
    }
    if(fresh)await commitCatalog({},plan.saved,{restored:true,mode:"restore",finished:plan.stamp,started:plan.stamp,stage:2,error:null},store);
    else await storeCall(db,"readwrite",store);
    if(!shared&&(includeSelection||syncTabs())){
      const ids=new Set([...chosen,...picked]);
      for(const id of bin.keys())ids.delete(id);
      saveLocalSelection(ids);
    }
  });
  notifyPanels("updated");
  await reload(true);
  if(choices.has("settings")){
    try{await applyPortableSettings(plan.settings);}
    catch{throw Error("settingImport");}
  }
}
Object.assign(faults,{settingImport:"Данные импортированы. Настройки применены не полностью. Перезагрузите панель."});
function importPreview(data){
  const plan=prepareRestore(data),body=panel(tr("Выборочный импорт"));
  const head=[tr("Профиль")+" "+data.account,tr(novelMode?"Новеллы":"Иллюстрации и манга"),dateText(data.created)];
  body.append(el("small","muted",head.join(" · ")),el("p","",tr(state.current?
    "Текущая коллекция сохранится. Для пропавших работ можно вернуть прежние сведения.":
    "После восстановления коллекция откроется для чтения. Для записи нужна полная синхронизация.")));
  const group=el("div","restoreChoices"),fields=new Map(),footer=el("div","restoreCommit");
  function option(key,title,n){
    const row=el("label","restoreChoice"),check=el("input");
    check.type="checkbox";check.dataset.part=key;check.disabled=!n;
    check.onchange=update;fields.set(key,check);
    row.append(check,el("span","",tr(title)),el("b","",fmt(n)));group.append(row);
  }
  option("catalog",state.current?"Прежние сведения о работах":"Коллекция и архив работ",plan.recovered+(state.current?0:plan.saved.length));
  option("labels","Пустые личные теги",plan.labels.length);
  option("selection","Выбранные работы",plan.selection.length);
  option("trash","Корзина",plan.bin.length);
  option("words","Заменить словарь",Number(!!plan.words&&userDictionary!==plan.words));
  option("translations","Переводы тегов",Object.values(plan.lexicons).reduce((n,list)=>n+list.length,0));
  option("downloads","История загрузок",plan.downloads.length);
  option("history","Журнал тегов · только чтение",plan.history.length);
  option("settings","Общие настройки · перезагрузка панели",Object.keys(plan.settings).length);
  const selected=()=>new Set([...fields].filter(([,box])=>box.checked&&!box.disabled).map(([k])=>k));
  let busy=false;
  const apply=action(tr("Импортировать"),async()=>{
    if(busy)return;
    const choices=selected();
    if(!choices.size||!confirm(tr("Импортировать выбранные данные в браузер? Закладки на Pixiv не изменятся.")))return;
    busy=true;update();studioStatus("");
    try{
      await restorePortable(plan,choices);
      if(choices.has("settings")){location.reload();return;}
      $("desk").close();$("backupStatus").textContent=tr("Импорт завершён");
    }catch(e){if(e.message==="space")warnSpace();throw e;}
    finally{busy=false;update();}
  },"primary");
  function update(){
    if(!state.current)for(const key of ["selection","trash"]){
      const box=fields.get(key);
      box.disabled=!fields.get("catalog").checked||!(key==="trash"?plan.bin:plan.selection).length;
      if(box.disabled)box.checked=false;
    }
    apply.disabled=busy||!selected().size;
  }
  body.append(group,el("small","muted",tr("Выбор и корзина объединяются по двум ID. Скачанные файлы не переносятся. Настройки общие для всех профилей.")));
  footer.append(action(tr("Назад"),()=>browseBackup(data),"link"),apply);
  body.append(footer);update();
}
$("openRecords").onclick=()=>{
  const body=panel(tr("Архив журнала"));
  body.append(el("small","muted",tr("Импортированные операции доступны только для просмотра.")));
  for(const job of recordsReadOnly){
    const details=el("details","backupLine"),items=el("div");
    const op=job.operation==="remove"?(job.undo?"Восстановление тегов":"Удаление тегов"):(job.undo?"Отмена добавлений":"Добавление тегов");
    const caption=[dateText(job.created),tr(op),job.tags.join(" · "),fmt(job.items.length)];
    details.append(el("summary","",caption.join(" · ")),items);
    details.ontoggle=()=>{
      if(!details.open){items.replaceChildren();return;}
      listWorks(items,job.items,e=>{
        const item=el("div","backupLine");
        const captions={pending:"Ожидают отправки",sending:"Исход отправки неизвестен",done:"Завершено",accepted:"Приняты, ждут сверки",
          conflict:"Расхождение",stopped:"Снято с очереди",unchanged:"Без изменений",unconfirmed:"Нет ответа"};
        const state=[e.status,e.revert].filter(Boolean).map(s=>Object.hasOwn(captions,s)?tr(captions[s]):s).join(" → ");
        const tags=job.undo&&e.revert?[changedTags(e),e.before]:[e.before,changedTags(e)];
        item.append(el("b","","ID "+e.workId+" · "+state),
          el("small","",tags.map(infoText).join(" → ")));
        return item;
      });
    };
    body.append(details);
  }
};
