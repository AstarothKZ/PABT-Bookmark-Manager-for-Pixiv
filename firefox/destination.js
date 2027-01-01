"use strict";
// Directory handles can be structured-cloned by IndexedDB. Never guess a system path.
let saveDirectory=null,directoryUnavailable=false;
const destinationStore=()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open("pabt-download-settings",1);
  req.onupgradeneeded=()=>req.result.createObjectStore("destination");
  req.onsuccess=()=>resolve(req.result);
  req.onerror=req.onblocked=()=>reject(Error("disk"));
});
async function directorySetting(value){
  const database=await destinationStore();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=database.transaction("destination",value===undefined?"readonly":"readwrite");
      const store=tx.objectStore("destination");
      const req=value===undefined?store.get("folder"):value?store.put(value,"folder"):store.delete("folder");
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(Error("disk"));
    });
  }finally{database.close();}
}
function validSubfolder(input){
  const raw=input.trim().replaceAll("\\","/").replace(/\/+$/,"");
  if(!raw)return input.trim()=== ""?"":null;
  if(raw.length>120||raw.split("/").some(part=>!part||part!==folderName(part,72)))return null;
  return raw+"/";
}
function destinationText(dir,prefix){
  return (dir?"…/"+dir.name:tr("Загрузки браузера"))+"/"+prefix;
}
function drawDestination(){
  const prefix=validSubfolder($("subfolder").value);
  $("destination").textContent=destinationText(saveDirectory,prefix||"");
  $("subfolder").setAttribute("aria-invalid",String(prefix===null));
  $("folderStatus").textContent=directoryUnavailable?tr("Выберите папку заново или сбросьте путь."):
    prefix===null?tr("Введите относительный путь без запрещённых символов. Сохранён прежний путь."):"";
  $("resetFolder").disabled=!directoryUnavailable&&!saveDirectory&&!$("subfolder").value;
  $("pickFolder").disabled=!window.showDirectoryPicker;
}
$("animationFormat").value=preference("animationFormat","webm")==="zip"?"zip":"webm";
$("animationFormat").onchange=e=>remember("animationFormat",e.target.value);
$("bundleZip").checked=preference("bundleZip","false")==="true";
$("bundleZip").onchange=e=>remember("bundleZip",e.target.checked);
$("subfolder").value=preference("subfolder","");
$("subfolder").oninput=e=>{
  const prefix=validSubfolder(e.target.value);
  if(prefix!==null)remember("subfolder",prefix.slice(0,-1));
  drawDestination();
};
let destinationRevision=0;
(async()=>{
  if(preference("customDirectory","false")==="true"){
    const revision=destinationRevision;
    directoryUnavailable=true;
    let folder;
    try{folder=await bounded(()=>directorySetting(),5000);}catch{}
    if(revision!==destinationRevision)return;
    saveDirectory=folder||null;
    directoryUnavailable=!saveDirectory;
  }
  drawDestination();
})();
$("pickFolder").onclick=async()=>{
  try{
    const handle=await showDirectoryPicker({id:"pabt",mode:"readwrite",startIn:saveDirectory||"downloads"});
    destinationRevision++;
    await directorySetting(handle);
    saveDirectory=handle;directoryUnavailable=false;
    remember("customDirectory",true);drawDestination();
  }catch(e){if(e.name!=="AbortError")$("folderStatus").textContent=tr("Не удалось выбрать папку. Проверьте разрешение браузера.");}
};
$("resetFolder").onclick=async()=>{
  destinationRevision++;
  saveDirectory=null;directoryUnavailable=false;remember("customDirectory",false);
  $("subfolder").value="";remember("subfolder","");drawDestination();
  try{await directorySetting(null);}catch{}
};
function captureDestination(){
  const dir=saveDirectory,prefix=validSubfolder(preference("subfolder",""));
  const zip=$("bundleZip").checked,webm=$("animationFormat").value==="webm";
  const name=zip?"PABT-"+collectionKind+"-"+new Date().toISOString().slice(0,19).replaceAll(":","-")+".zip":"";
  return {dir,prefix,zip,webm,name,display:destinationText(dir,prefix||"")+name,
    invalid:directoryUnavailable||prefix===null||(!dir&&preference("customDirectory","false")==="true")};
}
async function allowDestination(config){
  if(config.invalid)throw Error("destination");
  try{
    if(config.dir){
      if(await config.dir.requestPermission({mode:"readwrite"})!=="granted")throw Error();
    }else if(!inExtension||!await browser.permissions.request({permissions:["downloads"]}))throw Error();
  }catch{throw Error("permission");}
}
// Serialize name allocation across PABT tabs. Never replace an existing user's file.
async function writeDestination(config,name,blob,signal){
  if(signal.aborted)throw Error("pause");
  const path=config.prefix+name;
  if(!config.dir)return saveBlob(blob,path,signal);
  try{
    return await navigator.locks.request("pabt-output-files",{signal},async()=>{
      let parent=config.dir;
      const parts=path.split("/"),filename=parts.pop();
      for(const folder of parts){
        if(!folder||folder===".."||folder===".")throw Error("disk");
        parent=await parent.getDirectoryHandle(folder,{create:true});
      }
      const dot=filename.lastIndexOf(".");
      let file=filename;
      for(let i=1;;i++){
        if(signal.aborted)throw Error("pause");
        try{await parent.getFileHandle(file);}
        catch(e){
          if(e.name==="NotFoundError")break;
          if(e.name!=="TypeMismatchError")throw e;
        }
        file=filename.slice(0,dot)+" ("+i+")"+filename.slice(dot);
      }
      const handle=await parent.getFileHandle(file,{create:true});
      if((await handle.getFile()).size!==0)throw Error("disk");
      const writable=await handle.createWritable();
      try{
        await blob.stream().pipeTo(writable,{signal});
        return file;
      }catch(e){
        try{if(!(await handle.getFile()).size)await parent.removeEntry(file);}catch{}
        throw e;
      }
    });
  }catch{throw Error(signal.aborted?"pause":"disk");}
}
