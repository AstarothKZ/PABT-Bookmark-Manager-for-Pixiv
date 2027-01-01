// Independent of the catalog, translations and optional browser services.
// Reveal only the selected view, including the recovery UI on slow or failed startup.
"use strict";
const panelStartup=(()=>{
  let stage="INIT",watch,failed=false;
  const get=id=>document.getElementById(id);
  const codes=new Set(["storage","space","damaged","timeout","shape"]);
  function reveal(){document.documentElement.removeAttribute("data-boot");}
  function recovery(error){
    if(!stage)return;
    const hint=get("startupRecovery");
    if(!hint){
      document.addEventListener("DOMContentLoaded",()=>recovery(error),{once:true});
      return;
    }
    const reason=codes.has(error?.message)?error.message:"";
    failed=!!error;
    if(get("collection")?.hidden)get("welcome").hidden=false;
    reveal();
    hint.hidden=false;
    get("slowStart").hidden=failed;
    get("failedStart").hidden=!failed;
    get("startStage").textContent=stage+(reason?" · "+reason:"");
    if(failed){
      clearTimeout(watch);
      for(const id of ["panels","sync","collection","startPhase","start","openProfile","findProfile","switchProfile","startAccount"]){
        const node=get(id);if(node)node.hidden=true;
      }
      // Keep recovery usable even when the localization script itself failed.
      if(typeof tr!=="function"){
        document.documentElement.lang="en";
        get("startTitle").textContent="PABT";
        get("startText").hidden=true;
        get("welcome").querySelector(".steps").hidden=true;
        get("failedStart").textContent="Couldn't open your collection. Try again without uninstalling the extension.";
        get("retryStart").textContent="Try again";
      }
      get("connection").parentElement.hidden=true;
      get("welcome").hidden=false;
    }
  }
  function begin(next){
    clearTimeout(watch);stage=next;failed=false;
    if(get("startupRecovery"))get("startupRecovery").hidden=true;
    // A slow database is allowed to finish. Never clear or replace it on a timeout.
    watch=setTimeout(()=>recovery(null),10000);
  }
  function step(next){
    if(!stage||failed)return;
    stage=next;
    if(get("startStage"))get("startStage").textContent=stage;
  }
  function done(){
    clearTimeout(watch);stage="";failed=false;
    get("startupRecovery").hidden=true;
    reveal();
  }
  begin("INIT");
  // Detect failed script loads and exceptions during deferred setup. Nothing
  // here monitors profile, focus or requests after normal startup.
  window.addEventListener("error",event=>{
    if(stage==="INIT"&&(event.target instanceof HTMLScriptElement||event instanceof ErrorEvent)){
      recovery(Error("script"));
    }
  },true);
  return {begin,step,done,reveal,fail:error=>recovery(error||Error("startup")),
    get pending(){return !!stage&&!failed;},get failed(){return failed;}};
})();
