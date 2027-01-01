"use strict";
// This rule only applies to GETs initiated by our extension to Pixiv's image host.
// No traffic from ordinary website tabs is modified.
async function enableImages() {
  if (!inExtension) return;
  await browser.declarativeNetRequest.updateSessionRules({
    removeRuleIds:[1], addRules:[{
      id:1, priority:1,
      action:{type:"modifyHeaders",requestHeaders:[{header:"Referer",operation:"set",value:"https://www.pixiv.net/"}]},
      condition:{initiatorDomains:[location.hostname],requestDomains:["i.pximg.net"],
        urlFilter:"|https://i.pximg.net/",requestMethods:["get"],resourceTypes:["xmlhttprequest"]}
    }]
  });
}
let imageSetup=null;
function prepareImages(){
  imageSetup=bounded(enableImages,4500).catch(()=>{
    notice(tr("Не удалось настроить загрузку изображений с Pixiv."),true);
  });
}
function mediaAddress(value,zip=false) {
  if (!value || typeof value!=="string") return null;
  try {
    const u=new URL(value);
    if(u.origin!=="https://i.pximg.net" || u.username || u.password ||
       !(zip ? /\.zip$/i : /\.(jpe?g|png|gif|webp|avif)$/i).test(u.pathname)) return null;
    return u.href;
  } catch { return null; }
}
const previews=new Map();
let mediaCooldown=0;
async function limited(stream,maxBytes) {
  const parts=[], reader=stream.getReader();
  let total=0;
  while (true) {
    const {value,done}=await reader.read();
    if (done) return new Blob(parts);
    total+=value.byteLength;
    if (total>maxBytes) { await reader.cancel(); throw Error(tr("Слишком большой файл")); }
    parts.push(value);
  }
}
async function mediaBlob(url,signal,mode="thumb") {
  const key=mediaAddress(url,mode==="zip");
  if (!key) throw Error(tr("Нет подходящей ссылки"));
  if (previews.has(key)) return previews.get(key);
  if(imageSetup)await imageSetup;
  if (retryAt()>Date.now()) throw Error("rate");
  const ctrl=new AbortController();
  const cancel=()=>ctrl.abort();
  if(signal.aborted) cancel();
  signal.addEventListener("abort",cancel,{once:true});
  const timer=setTimeout(cancel,mode==="thumb"?18000:60000);
  try {
    const response=await fetch(key,{method:"GET",credentials:"omit",redirect:"error",cache:"force-cache",signal:ctrl.signal});
    if (response.status===429){mediaCooldown=Date.now()+300000;noteRateLimit();}
    if (!response.ok) throw Error("HTTP "+response.status);
    const type=response.headers.get("content-type")?.split(";")[0]||"";
    if (mode!=="zip" && !/^image\/(?:jpeg|png|webp|gif|avif)$/i.test(type)) throw Error(tr("Неизвестный формат изображения"));
    const file=await limited(response.body,(mode==="thumb"?4:80)*1024*1024);
    const blob=file.slice(0,file.size,type);
    if (mode==="thumb" && blob.size<512*1024) {
      previews.set(key,blob);
      if (previews.size>160) previews.delete(previews.keys().next().value);
    }
    return blob;
  } finally {clearTimeout(timer);signal.removeEventListener("abort",cancel);}
}

// Only stored and deflated image entries are accepted. No files are extracted to disk.
async function animationFrames(blob,frames,signal) {
  const buf=await blob.arrayBuffer(), view=new DataView(buf);
  const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
  let e=buf.byteLength-22;
  const fail=()=>{throw Error(tr("Архив Ugoira не поддерживается"));};
  while(e>=0 && e>=buf.byteLength-65557 && u32(e)!==0x06054b50) e--;
  if(e<0 || u32(e)!==0x06054b50 || u16(e+10)>2000) fail();
  let at=u32(e+16),size=0;
  const entries=new Map();
  for(let i=0;i<u16(e+10);i++) {
    if (u32(at)!==0x02014b50 || (u16(at+8)&1)) fail();
    const nameSize=u16(at+28), name=new TextDecoder().decode(new Uint8Array(buf,at+46,nameSize));
    const method=u16(at+10), bytes=u32(at+20), raw=u32(at+24), pos=u32(at+42);
    if (u32(pos)!==0x04034b50) fail();
    const start=pos+30+u16(pos+26)+u16(pos+28);
    if(start+bytes>buf.byteLength || raw>16*1024*1024) fail();
    entries.set(name,{method,bytes,raw,start});
    at+=46+nameSize+u16(at+30)+u16(at+32);
  }
  const output=[];
  for(const f of frames) {
    if (signal.aborted) throw Error(tr("Отменено"));
    const entry=entries.get(f.file);
    if(!entry || !/^[0-9]+\.(?:jpe?g|png|webp)$/i.test(f.file)) fail();
    const {method,bytes,raw,start}=entry;
    size+=raw;
    if(size>128*1024*1024) fail();
    let data=blob.slice(start,start+bytes);
    if(method===8) data=await limited(data.stream().pipeThrough(new DecompressionStream("deflate-raw")),raw);
    else if(method!==0) fail();
    if(data.size!==raw) fail();
    const type=/png$/i.test(f.file)?"image/png":/webp$/i.test(f.file)?"image/webp":"image/jpeg";
    output.push({blob:data.slice(0,data.size,type),delay:Math.min(60000,Math.max(10,Number(f.delay)||60))});
  }
  return output;
}

function thumbnailLoader(){
  let controller=new AbortController(),urls=[],queue=[],running=0;
  const observer=new IntersectionObserver(entries=>{
    for (const entry of entries) if(entry.isIntersecting && entry.target.isConnected) {
      observer.unobserve(entry.target);
      queue.push(entry.target);
    }
    pump();
  },{rootMargin:"180px"});
  function pump() {
    while (running<4 && queue.length) {
      const img=queue.shift(),signal=controller.signal;
      if(!img.isConnected) continue;
      running++;
      thumbBlob(img.dataset.src,signal).then(blob=>{
        if(signal.aborted || !img.isConnected) return;
        const url=URL.createObjectURL(blob);
        urls.push(url); img.src=url;
      }).catch(()=>{if(!signal.aborted) img.onerror();}).finally(()=>{running--;pump();});
    }
  }
  return {
    add(img,url){
      img.onerror=()=>{if(img.isConnected){img.hidden=true;img.parentElement.classList.add("failed");}};
      img.dataset.src=url;
      observer.observe(img);
    },
    reset(){
      observer.disconnect();
      controller.abort();
      controller=new AbortController();queue=[];
      for(const url of urls) URL.revokeObjectURL(url);
      urls=[];
    }
  };
}
const thumbs=thumbnailLoader();
