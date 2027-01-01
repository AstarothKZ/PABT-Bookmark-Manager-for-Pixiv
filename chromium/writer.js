"use strict";
// The form is requested only for a confirmed change. Treat the response as
// data. Do not execute markup, retain the token, or send it to other contexts.
function formToken(html){
  const legacy=html.match(/pixiv\.context\.token\s*=\s*["']([^"']{1,256})["']/);
  if(legacy)return legacy[1];
  for(const [tag] of html.matchAll(/<meta\b[^>]*>/gi)){
    if(!/\b(?:csrf-token|meta-global-data)\b/i.test(tag))continue;
    const attr=name=>tag.match(new RegExp("\\s"+name+"\\s*=\\s*([\"'])(.*?)\\1","is"))?.[2];
    const value=attr("content")?.replace(/&(?:quot|#34|#x22);/gi,'"').replace(/&amp;/gi,'&');
    if(!value)continue;
    if(attr("name")==="csrf-token")return value;
    if(attr("id")==="meta-global-data"){
      try{const t=JSON.parse(value)?.token;if(t)return t;}catch{}
    }
  }
  return null;
}
async function sendBookmarkChange(workId,bookmarkIds,tags,operation,ticket){
  const valid=id=>typeof id==="string"&&/^[1-9]\d{0,19}$/.test(id);
  const novels=ticket?.collection==="novels";
  const fail=error=>({error,sent:!!ticket?.sent,formReads:ticket?.formReads||0});
  if(!["novels","artworks"].includes(ticket?.collection)||!valid(workId))return fail("options");
  if(!Array.isArray(bookmarkIds)||!bookmarkIds.length||bookmarkIds.length>100||
     !bookmarkIds.every(valid)||new Set(bookmarkIds).size!==bookmarkIds.length||
     !Array.isArray(tags)||tags.length>10||
     !tags.every(t=>typeof t==="string"&&t.length>0&&t.length<=100&&!/[\s\x00-\x1f]/u.test(t)))
    return fail("options");
  let path,body;
  if(operation==="add"&&tags.length){
    path="add_tags";body={bookmarkIds,tags};
  }else if(operation==="remove"&&tags.length){
    path="remove_tags";body={bookmarkIds,removeTags:tags};
  }else if(operation==="rename"&&tags.length===2&&tags[0]!==tags[1]&&!tags.includes("未分類")){
    path="rename_tag";body={oldTagName:tags[0],newTagName:tags[1]};
  }else if(["show","hide"].includes(operation)&&!tags.length){
    path="edit_restrict";body={bookmarkIds,bookmarkRestrict:operation==="show"?"public":"private"};
  }else if(operation==="purge"&&!tags.length){
    path="remove";body={bookmarkIds};
  }else return fail("options");
  const opts={credentials:"include",redirect:"manual",cache:"no-store",signal:ticket.signal};
  const problem=r=>{
    if(r.type==="opaqueredirect"||r.status>=300&&r.status<400)return "redirect";
    if(r.status===429)return "rate";
    if(r.status===401||r.status===403)return "denied";
    return !r.ok?"http":null;
  };
  try{
    if(ticket.signal.aborted)return fail("pause");
    if(Date.now()>=ticket.expires)return fail("timeout");
    ticket.formReads++;
    const form=await fetch("https://www.pixiv.net/"+(novels?"novel/bookmark_add.php?id=":"bookmark_add.php?type=illust&illust_id=")+workId,opts);
    const formError=problem(form);
    if(formError)return fail(formError);
    const token=formToken(await form.text());
    if(typeof token!=="string"||!token||token.length>256||/[\s\x00-\x1f]/.test(token))return fail("form");
    // No asynchronous gap between checking cancellation and sending the POST.
    if(ticket.signal.aborted)return fail("pause");
    if(Date.now()>=ticket.expires)return fail("timeout");
    if(!Number.isFinite(ticket.freshUntil)||Date.now()>=ticket.freshUntil||writeBlocked())return fail("expired");
    if(retryAt()>Date.now())return fail("rate");
    ticket.sent=true;
    const r=await fetch("https://www.pixiv.net/ajax/"+(novels?"novels":"illusts")+"/bookmarks/"+path,{
      ...opts,method:"POST",body:JSON.stringify(body),
      headers:{Accept:"application/json","Content-Type":"application/json; charset=utf-8","X-CSRF-Token":token}
    });
    const resultError=problem(r);
    if(resultError)return fail(resultError);
    const reply=await r.json();
    if(reply?.error!==false)return fail(reply?.error?"api":"shape");
    return {sent:true,accepted:true,formReads:ticket.formReads};
  }catch(e){return fail(e.name==="TimeoutError"?"timeout":"network");}
}
async function submitBatch(entries,remove,signal,freshUntil,lookup){
  if(!entries.length||entries.length>100||entries.some(e=>JSON.stringify(delta(e))!==JSON.stringify(delta(entries[0]))))
    return {sent:false,error:"options"};
  return dispatchWrite(entries,remove?"remove":"add",delta(entries[0]),signal,freshUntil,lookup);
}
async function dispatchWrite(entries,operation,tags,signal,freshUntil,lookup){
  try{await ensureWritable();}catch(e){return {sent:false,error:e.message};}
  if(retryAt()>Date.now())return {sent:false,error:"rate"};
  // Work and bookmark IDs may coincide in both collections. Restrict changes to the confirmed collection.
  const local=lookup||new Map(rows.map(r=>[r.bookmarkId,r]));
  if(entries.some(entry=>{
    const row=local.get(entry.bookmarkId);
    return !row||row.workId!==entry.workId||!!row.novel!==novelMode;
  }))return {sent:false,error:"stale"};
  if(signal.aborted)throw Error("pause");
  // The form for a deleted illustration may be unavailable. Only the
  // form GET uses a live illustration. POST targets are always the approved IDs.
  const source=entries[0].unavailable?rows.find(r=>!r.unavailable&&hasBookmarkPair(r)):null;
  const formWorkId=source?.workId||entries[0].workId;
  const controller=new AbortController();
  const ticket={signal:controller.signal,collection:collectionKind,expires:Date.now()+24000,
    freshUntil,sent:false,formReads:0};
  let grace;
  const pause=()=>{
    if(ticket.sent)grace=setTimeout(()=>controller.abort(),2000);
    else controller.abort();
  };
  signal.addEventListener("abort",pause,{once:true});
  try{
    const reply=await bounded(()=>sendBookmarkChange(formWorkId,entries.map(e=>e.bookmarkId),tags,operation,ticket),
      ticket.expires-Date.now(),controller.signal,()=>controller.abort());
    if(reply.error==="rate")noteRateLimit();
    return reply;
  }catch(e){
    return {sent:ticket.sent,formReads:ticket.formReads,error:["timeout","pause"].includes(e.message)?e.message:"network"};
  }finally{
    clearTimeout(grace);
    signal.removeEventListener("abort",pause);
  }
}
