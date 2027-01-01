"use strict";
// Browser preferences and the last local catalog shortcut contain no session credentials.
function preference(key, fallback) {
  try { return localStorage.getItem("pabt."+key) ?? fallback; }
  catch { return fallback; }
}
function remember(key, value) {
  try { localStorage.setItem("pabt."+key, String(value)); } catch {}
}
document.documentElement.dataset.theme = preference("theme",
  matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

// A mode belongs to the panel URL. A reload isolates all transient state and callbacks.
const panelParams=new URLSearchParams(location.search);
const panelExtension=location.protocol==="chrome-extension:";
const validProfile=value=>typeof value==="string"&&/^[1-9]\d{0,19}$/.test(value);
const launchProfile=panelParams.get("profile");
const choosingProfile=panelParams.has("choose");
let panelProfile=validProfile(launchProfile)?launchProfile:null;
// Pin a toolbar shortcut to one local catalog. Reloading this tab must never
// follow changes to the last-opened shortcut from a different panel.
if(panelExtension&&!panelProfile&&!choosingProfile){
  const [last,mode]=preference("lastCatalog","").split("/");
  if(validProfile(last)){
    panelProfile=last;
    panelParams.set("profile",last);
    panelParams.delete("tab");
    if(!panelParams.has("mode")&&mode==="novels")panelParams.set("mode",mode);
    history.replaceState(null,"","?"+panelParams);
  }
}
const novelMode=panelParams.get("mode")==="novels"&&preference("allowNovels","true")!=="false";
const catalogPrefix=novelMode?"novels-":"";
const catalogPageSize=novelMode?30:100;
document.documentElement.classList.toggle("novelMode",novelMode);
const collectionKind=novelMode?"novels":"artworks";
const workHref=id=>(novelMode?"https://www.pixiv.net/novel/show.php?id=":"https://www.pixiv.net/artworks/")+id;
const catalogName=uid=>"pixiv-probe-v2-"+catalogPrefix+uid;
