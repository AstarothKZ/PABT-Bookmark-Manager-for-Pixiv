"use strict";

function downloadsEnabled(){return preference("allowDownloads","true")!=="false";}
function switchCollection(novels){
  if(running||writing||activeDownload||novels===novelMode)return;
  if(novels&&preference("allowNovels","true")==="false")return;
  const url=new URL(location.href);
  url.searchParams.set("mode",novels?"novels":"artworks");
  location.replace(url.href);
}
// Crossing the middle of the pill reveals the second label without moving
// the first hit target. Keyboard focus is handled separately by :focus-visible.
const switcher=$("modeSwitch");
function foldSwitch(){
  for(const button of switcher.children)button.classList.remove("revealed");
}
for(const button of switcher.children){
  button.addEventListener("pointerenter",event=>{
    if(event.pointerType!=="touch"&&!button.disabled)button.classList.add("revealed");
  });
}
switcher.addEventListener("pointerleave",foldSwitch);
switcher.addEventListener("pointercancel",foldSwitch);
window.addEventListener("blur",foldSwitch);
document.addEventListener("visibilitychange",()=>{if(document.hidden)foldSwitch();});
$("modeArt").onclick=()=>switchCollection(false);
$("modeNovels").onclick=()=>switchCollection(true);
$("allowNovels").onchange=e=>{
  remember("allowNovels",e.target.checked);
  if(!e.target.checked&&novelMode){switchCollection(false);return;}
  drawFeatureUI();
};
$("allowDownloads").onchange=e=>{
  remember("allowDownloads",e.target.checked);
  drawFeatureUI();updateLibraryActions();
};
window.addEventListener("storage",e=>{
  if(!["pabt.allowNovels","pabt.allowDownloads",null].includes(e.key))return;
  drawFeatureUI();updateLibraryActions();
  if($("viewer").open&&currentWork)workControls();
  if(!downloadsEnabled()&&!activeDownload&&$("downloadDialog").open)$("downloadDialog").close();
});
function drawWelcomeFeature(){
  const step=$("welcomeFeature");
  const [glyph,heading,description]=novelMode
    ?["book","Чтение новелл","Читайте новеллы с иллюстрациями. В поддерживаемых браузерах доступен перевод текста."]
    :downloadsEnabled()
      ?["download","Скачивание работ","Сохраняйте одну работу или целую подборку в папки либо в один ZIP-архив."]
      :["picture","Просмотр работ","Листайте страницы манги и смотрите анимации прямо в карточке работы."];
  if(step.dataset.glyph!==glyph){
    step.querySelector("i").replaceChildren(icon(glyph));step.dataset.glyph=glyph;
  }
  step.querySelector("b").textContent=tr(heading);
  step.querySelector("p").textContent=tr(description);
}
function drawFeatureUI(){
  const busy=running||writing||!!activeDownload;
  drawDestination();studioControls();
  $("allowNovels").checked=preference("allowNovels","true")!=="false";
  if(busy)foldSwitch();
  $("modeSwitch").hidden=!$("allowNovels").checked&&!novelMode;
  $("allowNovels").disabled=busy&&novelMode;
  $("modeArt").disabled=$("modeNovels").disabled=busy;
  $("modeArt").setAttribute("aria-pressed",String(!novelMode));
  $("modeNovels").setAttribute("aria-pressed",String(novelMode));
  $("allowDownloads").checked=downloadsEnabled();
  drawWelcomeFeature();
  if(!novelMode)return;
  $("sort").querySelector('[value="pages"]').textContent=tr("По количеству знаков");
  $("min").closest("fieldset").querySelector("legend").textContent=tr("Количество знаков");
  $("min").setAttribute("aria-label",tr("Минимум знаков"));
  $("max").setAttribute("aria-label",tr("Максимум знаков"));
  $("types").hidden=true;
  $("found").parentElement.firstChild.data=tr("Мои новеллы")+" ";
}
// A single visibility preference is shared with the isolated Pixiv button.
const launcherToggle=$("allowLauncher");
if(inExtension&&globalThis.browser?.storage?.local){
  const storage=browser.storage.local;
  launcherToggle.disabled=true;
  storage.get({launcherEnabled:true,panelLanguage:"en"}).then(value=>{
    if(value.panelLanguage!==uiLanguage)saveLauncherLanguage();
    launcherToggle.checked=value.launcherEnabled!==false;
    launcherToggle.disabled=false;
  }).catch(()=>{$("launcherSetting").hidden=true;});
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area==="local"&&changes.launcherEnabled)launcherToggle.checked=changes.launcherEnabled.newValue!==false;
  });
  launcherToggle.onchange=async()=>{
    launcherToggle.disabled=true;
    try{await storage.set({launcherEnabled:launcherToggle.checked});}
    catch{launcherToggle.checked=!launcherToggle.checked;showFailure(Error("storage"));}
    finally{launcherToggle.disabled=false;}
  };
}else $("launcherSetting").hidden=true;
async function startPanel(){
  if(panelStartup.failed)return;
  bindCollectionUI();
  // Folder settings are optional and load independently of the catalog.
  drawFeatureUI();
  if(inExtension&&!panelProfile)await checkConnection(true);
  else await init();
}
startPanel().catch(panelStartup.fail);
