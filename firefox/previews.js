"use strict";
// The database already belongs to one account and collection. Reuse an exact
// image URL, or an animation only when its work ID and cover still match.
const thumbBudget=128*1024*1024,thumbUse="previewUsage";
let cacheEpoch=0,hoverTask=null,nextHoverRead=0;
function canCache(){return db&&$("keepThumbs").checked;}
function showCacheBytes(bytes){
  $("cacheInfo").textContent=fmt(Math.round((bytes||0)/1048576))+" / 128 "+tr("МБ");
}
async function sizeOfCache(){
  showCacheBytes(db?await storeCall(db,"readonly",s=>s.get(thumbUse)):0);
}
$("dataTab").addEventListener("click",()=>sizeOfCache().catch(()=>{}));
async function getPreview(key){
  if(!canCache())return null;
  try{return await storeCall(db,"readonly",s=>s.get("preview/"+key));}catch{return null;}
}
async function keepPreview(key,blob,meta=null,epoch=cacheEpoch){
  if(!canCache()||!blob?.size||blob.size>12*1024*1024||epoch!==cacheEpoch)return;
  try{
    await storeCall(db,"readwrite",s=>{
      const exists=s.getKey("preview/"+key);
      exists.onsuccess=()=>{
        if(exists.result||!canCache()||epoch!==cacheEpoch)return;
        const usage=s.get(thumbUse);
        usage.onsuccess=()=>{
          let total=Number(usage.result)||0;
          function commit(){
            s.put({blob,meta},"preview/"+key);
            s.put({key,bytes:blob.size},"previewOrder/"+Date.now()+"/"+crypto.randomUUID());
            s.put(total+blob.size,thumbUse);
          }
          if(total+blob.size<=thumbBudget){commit();return;}
          const cursor=s.openCursor(rangeOf("previewOrder"));
          cursor.onsuccess=()=>{
            const cur=cursor.result;
            if(!cur||total+blob.size<=thumbBudget*.85){commit();return;}
            total=Math.max(0,total-cur.value.bytes);
            s.delete("preview/"+cur.value.key);cur.delete();cur.continue();
          };
        };
      };
    });
  }catch(e){if(e.message==="space")warnSpace();}
}
async function thumbBlob(url,signal){
  if(signal.aborted)throw Error("pause");
  if(previews.has(url))return previews.get(url);
  const epoch=cacheEpoch,cached=await getPreview(url);
  if(signal.aborted)throw Error("pause");
  if(cached?.blob)return cached.blob;
  const blob=await mediaBlob(url,signal);
  if(!signal.aborted)void keepPreview(url,blob,null,epoch);
  return blob;
}
function stopHover(){
  if(!hoverTask)return;
  const task=hoverTask;hoverTask=null;
  task.ctrl.abort();clearTimeout(task.timer);task.frame?.remove();
  for(const url of task.urls)URL.revokeObjectURL(url);
}
function hoverAnimation(cover,r){
  cover.addEventListener("pointerenter",e=>{
    if(e.pointerType==="touch"||!$("animateThumb").checked||running||writing||activeDownload||blocked(r)||r.unavailable||!r.thumb)return;
    stopHover();
    const task=hoverTask={ctrl:new AbortController(),urls:[]};
    task.timer=setTimeout(async()=>{
      const signal=task.ctrl.signal;
      try{
        const key="ugoira-"+r.workId+"-"+r.thumb,epoch=cacheEpoch;
        let {blob,meta}=await getPreview(key)||{};
        if(!blob){
          await interruptibleWait(Math.max(0,nextHoverRead-Date.now(),mediaCooldown-Date.now()),signal);
          if(signal.aborted||running||writing||activeDownload)return;
          nextHoverRead=Date.now()+1200;
          const result=await requestPixiv(account,"ugoira_meta",0,10,r.workId,{signal});
          if(!mediaAddress(result.src,true)||!result.frames?.length||result.frames.length>600)return;
          blob=await mediaBlob(result.src,signal,"zip");meta=result.frames;
          if(signal.aborted||blob.size>24*1024*1024)return;
        }
        const frames=await animationFrames(blob,meta,signal);
        if(signal.aborted||!cover.isConnected||!frames.length)return;
        void keepPreview(key,blob,meta,epoch);
        const img=task.frame=el("img","movingCover");img.alt="";
        let index=0;
        function advance(){
          if(signal.aborted)return;
          if(!cover.isConnected||blocked(r)||!cover.matches(":hover")){if(task===hoverTask)stopHover();return;}
          img.src=task.urls[index]??=URL.createObjectURL(frames[index].blob);
        }
        img.onload=()=>{
          if(signal.aborted)return;
          if(!img.isConnected)cover.prepend(img);
          const delay=frames[index].delay;index=(index+1)%frames.length;
          task.timer=setTimeout(advance,delay);
        };
        img.onerror=()=>{if(task===hoverTask)stopHover();};advance();
      }catch(e){
        if(e.message==="rate")nextHoverRead=mediaCooldown=Date.now()+300000;
        if(task===hoverTask)stopHover();
      }
    },420);
  });
  cover.addEventListener("pointerleave",stopHover);cover.addEventListener("click",stopHover);
}
prefSwitch("animateThumb",stopHover,!matchMedia("(prefers-reduced-motion: reduce)").matches);
prefSwitch("keepThumbs",()=>{cacheEpoch++;});
$("clearThumbs").onclick=async()=>{
  cacheEpoch++;stopHover();previews.clear();
  if(db)try{
    await storeCall(db,"readwrite",s=>{
      s.delete(rangeOf("preview"));s.delete(rangeOf("previewOrder"));s.delete(thumbUse);
    });
  }catch{$("cacheInfo").textContent=tr(faults.storage);return;}
  showCacheBytes(0);
  spaceIssue=false;if(lastFault?.code==="space")lastFault=null;
  await spaceAvailable();paintHealth();
};
window.addEventListener("blur",stopHover);
document.addEventListener("visibilitychange",stopHover);
