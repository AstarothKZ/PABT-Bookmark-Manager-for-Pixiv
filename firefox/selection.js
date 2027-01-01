"use strict";
// Off: the selection belongs to this tab, per account and collection. The
// underlying catalog, write journal, locks and the erase signal stay shared.
const syncTabs=()=>$("syncTabs").checked;
const selectionKey=()=>"pabt.selection."+catalogName(account);
function localSelection(){
  try{
    const ids=JSON.parse(sessionStorage.getItem(selectionKey())||"[]");
    return Array.isArray(ids)?ids:[];
  }catch{return [...chosen];}
}
function saveLocalSelection(ids=chosen){
  try{sessionStorage.setItem(selectionKey(),JSON.stringify([...ids]));}
  catch{notice(tr("Выбор сохранён только до закрытия панели. Не удалось записать его в локальную базу."),true);}
}
function clearLocalSelection(){
  try{sessionStorage.removeItem(selectionKey());}catch{}
}
function loadSelection(){
  return syncTabs()?storeCall(db,"readonly",s=>s.get("selection")):localSelection();
}
let syncRefresh=false,refreshingPanels=false;
function localInteraction(){
  return !!document.querySelector("dialog[open]")||running||writing||activeDownload||selectionWrites;
}
// A background notice must never dismiss a viewer or a confirmation. Combine
// multiple notifications until the user finishes the current interaction.
async function refreshSharedView(){
  if(!db||!syncTabs()||!syncRefresh||refreshingPanels||localInteraction())return;
  refreshingPanels=true;
  syncRefresh=false;
  try{await reload(true,true);}
  catch(e){showFailure(e);}
  finally{
    refreshingPanels=false;
    if(syncRefresh&&!localInteraction())queueMicrotask(refreshSharedView);
  }
}
prefSwitch("syncTabs",()=>{
  const enabled=syncTabs();
  selectionEpoch++;selectionQueued=false;
  if(!db)return;
  syncRefresh=enabled;
  if(enabled){clearLocalSelection();refreshSharedView();}
  else saveLocalSelection();
});
function notifyPanels(kind){
  if(kind==="erased"||syncTabs())channel?.postMessage(kind);
}
// Update only explicitly selected IDs in a single read-modify-write transaction.
// A late click cannot overwrite a different tab's entire selection.
let selectionEpoch=0,selectionQueued=false,selectionWrites=0;
function mergeSelection(store,add,remove,guard=false){
  const read=store.get("selection"),latest=guard?store.get("state"):null;
  const extras=guard?store.get(extrasKey):null;
  const out={result:null};
  (extras||read).onsuccess=()=>{
    if(guard&&(latest.result?.current?.id!==state.current?.id||
        (extras.result?.revision??null)!==extraRevision))return;
    const ids=new Set(read.result||[]);
    for(const id of add)ids.add(id);
    for(const id of remove)ids.delete(id);
    out.result=[...ids];
    store.put(out.result,"selection");
  };
  return out;
}
async function saveSelection(add=[],remove=[]){
  if(!db)return;
  if(!syncTabs()){saveLocalSelection();return;}
  selectionWrites++;selectionEpoch++;
  try{
    const ids=await storeCall(db,"readwrite",s=>mergeSelection(s,add,remove,true));
    if(!ids){selectionQueued=true;notice(tr(faults.stale),true);}
    else notifyPanels("selection");
  }catch{
    notice(tr("Выбор сохранён только до закрытия панели. Не удалось записать его в локальную базу."),true);
  }finally{
    selectionWrites--;
    if(syncRefresh)refreshSharedView();
    else if(selectionQueued&&!selectionWrites)receiveSelection();
  }
}
async function receiveSelection(){
  if(!syncTabs())return;
  selectionQueued=true;
  const ticket=++selectionEpoch;
  // Do not change a frozen action preview or the viewer's navigation order.
  if(!db||selectionWrites||document.querySelector("dialog[open]")||running||writing||activeDownload)return;
  selectionQueued=false;
  try{
    const ids=new Set(await storeCall(db,"readonly",s=>s.get("selection"))||[]);
    if(ticket!==selectionEpoch){
      if(selectionWrites)selectionQueued=true;
      return;
    }
    if(document.querySelector("dialog[open]")||running||writing||activeDownload){selectionQueued=true;return;}
    const valid=new Set(rows.filter(r=>ids.has(r.bookmarkId)&&!r.unavailable&&!inTrash(r)).map(r=>r.bookmarkId));
    if(valid.size===chosen.size&&[...valid].every(id=>chosen.has(id)))return;
    chosen=valid;
    if(selectionOnly)filter();else selectionState();
    notice(tr("Выбор обновлён в другой вкладке.")+" "+tr("Выбрано ")+fmt(chosen.size));
  }catch(e){showFailure(e);}
}
document.addEventListener("close",()=>{if(syncRefresh)refreshSharedView();else if(selectionQueued)receiveSelection();},true);
