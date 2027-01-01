"use strict";
// This file is deliberately separate from both the redacted report and the write journal.
const backupKeys=["workId","bookmarkId","scope","private","order","title","author","authorId","kind","novel","language","series","publishedAt","description","translatedText","pages","width","height","ai","publicTags","mine","tagStatus","xRestrict","sensitive","masked","unavailable","thumb","avatar"];
function downloadBackup(blob,name){
  const a=el("a"),uri=URL.createObjectURL(blob);
  a.href=uri;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(uri),30000);
}
function catalogBackup(withRows=true){
  return {format:"PABT.catalog",version:2,account,collection:collectionKind,created:Date.now(),
    synced:state.current?.finished||null,workspace:{words:userDictionary},labels:[...localTags],trash:[...trashMap],
    titles:[...translations],language:uiLanguage,downloads:downloadLog,settings:portableSettings(),
    selection:rows.filter(r=>chosen.has(r.bookmarkId)&&hasBookmarkPair(r)).map(r=>[r.bookmarkId,r.workId]),
    past:[...pastWorks.values()],history:recordsReadOnly,
    rows:withRows?rows.map(r=>{const copy={};for(const k of backupKeys)if(r[k]!==undefined)copy[k]=r[k];return copy;}):[]};
}
$("exportCatalog").onclick=async()=>{
  if($("exportCatalog").disabled)return;
  const parts=new Set([...$("exportOptions").querySelectorAll("input:checked")].map(b=>b.value));
  if(!parts.size){$("backupStatus").textContent=tr("Выберите хотя бы один раздел копии.");return;}
  busyBackup(true);
  try{
    const snapshot=await buildPortable(parts);
    const {blob,extension}=await encodeBackup(snapshot);
    downloadBackup(blob,"PABT-"+collectionKind+"-"+new Date().toISOString().slice(0,10)+extension);
    $("backupStatus").textContent=tr("Работ в копии")+" · "+fmt(snapshot.rows.length)+" · "+extension+" · "+fmt(Math.ceil(blob.size/1024))+" KiB";
  }catch(e){$("backupStatus").textContent=tr(faults[e.message]||faults.storage);}
  finally{busyBackup(false);}
};
$("readCatalog").onclick=()=>{$("catalogFile").value="";$("catalogFile").click();};
function browseBackup(data){
  if(data?.format!=="PABT.catalog"||![1,2].includes(data.version)||!validProfile(data.account)||!backupTime(data.created)||!["artworks","novels"].includes(data.collection)||
     typeof data.account!=="string"||!Array.isArray(data.rows)||!data.rows.every(r=>r&&typeof r.title==="string"&&
      (!r.mine||Array.isArray(r.mine)&&r.mine.every(t=>typeof t==="string"))))throw Error("shape");
  const same=data.collection===collectionKind&&data.account===account&&!!db;
  const index=new Map(rows.map(r=>[r.bookmarkId,r]));
  const body=panel(tr("Резервная копия коллекции"));
  const text=field(tr("Название, тег или ID"),"","search"),list=el("div"),counter=el("small");
  const status=pick([["all",tr("Все работы")],["changed",tr("Изменены теги")],["lost",tr("Нет в коллекции")],["missing",tr("Стали недоступны")]]);
  status.hidden=!same||!state.current;
  body.append(el("small","muted",[tr("Профиль")+" "+data.account,tr(data.collection==="novels"?"Новеллы":"Иллюстрации и манга"),dateText(data.created)].join(" · ")));
  const fresh=same&&!state.current&&!state.draft&&data.rows.length>0;
  const intro=el("section","backupIntro");
  intro.append(el("strong","",tr("Предпросмотр")+" · "+fmt(data.rows.length)),
    el("p","",tr(fresh?"Восстановите список работ и теги в этом браузере. Для переноса настроек, корзины или истории выберите «Выборочный импорт».":
      same&&state.current?"Сравните файл с коллекцией ниже. Импорт сохранит текущие закладки и добавит выбранные данные в браузер.":
      same?"Выберите данные для переноса в этот браузер.":"Другой аккаунт или раздел. Доступен только просмотр.")));
  if(same){
    const select=action(tr("Выборочный импорт"),()=>importPreview(data),fresh?"":"primary");
    const buttons=line();
    if(fresh){
      const restore=action(tr("Восстановить коллекцию"),async()=>{
        if(state.current||state.draft)throw Error("stale");
        if(!confirm(formatCopy("Восстановить все записи из файла ({count}) для просмотра в браузере? Закладки на Pixiv не изменятся.",{count:fmt(data.rows.length)})))return;
        restore.disabled=select.disabled=true;
        try{
          const plan=prepareRestore(data);
          await restorePortable(plan,new Set(["catalog"]));
          $("desk").close();if($("info").open)$("info").close();
          notice(tr("Коллекция восстановлена. Перед изменениями выполните полную синхронизацию."));
        }finally{restore.disabled=select.disabled=false;}
      },"primary","database");
      buttons.append(restore);
    }
    buttons.append(select);
    intro.append(buttons);
  }
  intro.append(el("small","muted",tr("Поиск меняет только список ниже. Импорт не изменяет закладки на Pixiv.")));
  body.append(intro);
  body.append(line(text,status),counter,list);
  function render(){
    const q=norm(text.value);
    const matches=data.rows.filter(r=>{
      const live=index.get(r.bookmarkId),exists=live&&live.workId===r.workId;
      if(status.value==="lost"&&exists||status.value==="missing"&&(!exists||!live.unavailable||r.unavailable)||
        status.value==="changed"&&(!exists||sameTags(realTags(r),realTags(live))||!realTags(r)&&!realTags(live)))return false;
      return !q||norm([r.title,r.workId,r.author,...(r.mine||[]),...(Array.isArray(r.publicTags)?r.publicTags:[])].join(" ")).includes(q);
    });
    counter.textContent=tr("Найдено в копии")+" · "+fmt(matches.length)+" / "+fmt(data.rows.length);
    listWorks(list,matches,r=>{
      const item=el("div","backupLine");
      item.append(el("b","",r.title+" · "+String(r.workId||"—")),el("small","",[r.author,
        tr("Мои теги")+" · "+(realTags(r)===null?tr("Нет данных о тегах"):infoText(realTags(r)))].filter(Boolean).join("  /  ")));
      if(same&&state.current){
        const current=index.get(r.bookmarkId);
        if(current&&current.workId===r.workId&&(realTags(r)||realTags(current))&&!sameTags(realTags(r),realTags(current))){
          item.append(el("small","liveTags",tr("Сейчас в коллекции")+" · "+(realTags(current)===null?tr("Нет данных о тегах"):infoText(realTags(current)))));
        }
      }
      return item;
    });
  }
  text.oninput=status.onchange=render;render();
}
$("catalogFile").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  if(backupBusy)return;
  busyBackup(true);
  try{
    const data=await readBackupFile(file);
    $("backupStatus").textContent="";browseBackup(data);
  }catch(e){$("backupStatus").textContent=tr(faults[e.message]||"Не удалось прочитать копию PABT.");}
  finally{busyBackup(false);}
};
