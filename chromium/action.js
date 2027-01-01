"use strict";

// The launch address selects the catalog. No source tab is retained.
function bookmarkRoute(value){
  try{
    const url=new URL(value);
    if(url.origin!=="https://www.pixiv.net")return null;
    const route=url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/([1-9]\d{0,19})\/bookmarks\/(artworks|novels)(?:\/|$)/i);
    return route?{profile:route[1],mode:route[2].toLowerCase()}:null;
  }catch{return null;}
}
async function openPanel(tab,route){
  const panel=new URL(chrome.runtime.getURL("index.html"));
  if(route){
    if(route.mode==="novels")panel.searchParams.set("mode","novels");
    panel.searchParams.set("profile",route.profile);
  }
  const opts={url:panel.href};
  if(Number.isInteger(tab.windowId))opts.windowId=tab.windowId;
  await chrome.tabs.create(opts);
}
chrome.action.onClicked.addListener(tab=>openPanel(tab,bookmarkRoute(tab.url)));

chrome.runtime.onMessage.addListener((message,sender,answer)=>{
  if(message?.type!=="pabt:open-panel"||sender.id!==chrome.runtime.id||
     sender.frameId!==0||sender.origin!=="https://www.pixiv.net"||!sender.tab)return;
  // Only use values supplied by the browser. The page supplies no identifiers.
  const route=bookmarkRoute(sender.tab.url);
  if(!route)return;
  openPanel(sender.tab,route).then(()=>answer(true),()=>answer(false));
  return true;
});
