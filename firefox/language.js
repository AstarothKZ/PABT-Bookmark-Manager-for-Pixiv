"use strict";
// Change only the interface and the public tag cache. Do not start a sync,
// reset filters, replace selected IDs or write to the Pixiv tab.
function saveLauncherLanguage(){
  if(inExtension&&globalThis.browser?.storage?.local)
    browser.storage.local.set({panelLanguage:uiLanguage}).catch(()=>{});
}
$("language").onchange=async()=>{
  const select=$("language"),next=select.value;
  if(changingLanguage||writing||!Object.hasOwn(localeCodes,next)){select.value=uiLanguage;return;}
  if(next===uiLanguage)return;
  changingLanguage=true;select.disabled=true;
  const personalQuery=$("personal").value;
  const oldNotice=$("noticeText").textContent;
  const oldError=Object.keys(faults).find(key=>tr(faults[key])===oldNotice);
  try{
    stopHints(true);await flushLabels();hintError="";
    uiLanguage=next;remember("language",next);saveLauncherLanguage();
    localizePage();$("backupStatus").textContent="";
    $("helpSearch").value="";renderGuide();
    if(running&&activeProgress){
      const {run,label,stats}=activeProgress;
      progress(run,label,stats);
    }
    byName=new Intl.Collator(localeCode(),{numeric:true});
    drawTheme();drawDirection();paintAgeRange(...ageRange);
    for(const id of ["filters","tools"])showPanel(id,!$(id).hidden);
    await useHintLanguage();
    if(!$("collection").hidden){
      installRows(rows,true);
      $("personal").value=personalQuery;
    }else landing();
    // The sync can finish while the translation cache is being read.
    if($("noticeText").textContent!==oldNotice)return;
    if(oldError)showFailure(Error(oldError));
    else if(state.uncertain)showFailure(Error("reconcile"));
    else if(!$("notice").classList.contains("warning"))notice();
  }catch(e){showFailure(e);}
  finally{changingLanguage=false;controls();}
};
