"use strict";
// Pixiv changes routes without a reload. Only the bookmark routes get a button.
// Locate the profile's Bookmarks tab without relying on Pixiv’s generated class names.
(()=>{
  if(window!==window.top||location.origin!=="https://www.pixiv.net")return;
  const route=/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?users\/[1-9]\d{0,19}\/bookmarks\/(?:artworks|novels)(?:\/|$)/i;
  const strings={
    ru:["Открыть PABT в новой вкладке","Обновите страницу Pixiv"],
    en:["Open PABT in a new tab","Reload the Pixiv page"],
    ja:["新しいタブでPABTを開く","Pixivのページを再読み込みしてください"],
    zh:["在新标签页中打开 PABT","请刷新 Pixiv 页面"]
  };
  let language="en",enabled=false,host=null,anchor=null,frame=0,watching=false;
  const tabNames=new Set(["bookmarks","bookmark","ブックマーク","收藏","收藏夹","收藏夾","書籤","북마크","закладки","мои закладки"]);
  const homeNames=/^(?:home|ホーム|главная|主页|主頁|首页|首頁|홈)$/iu;
  const controls='a,button,[role="tab"],[role="link"],[role="button"]';
  const compact=value=>value&&value.length<=80&&value.trim().toLowerCase().replace(/\s*[（(]?[\d,. ]+[）)]?$/u,"").trim();
  function matches(node){
    return tabNames.has(compact(node.textContent))||tabNames.has(compact(node.getAttribute("aria-label")))||
      tabNames.has(compact(node.getAttribute("title")));
  }
  function visible(node){
    if(node.closest('article,aside,[hidden],[aria-hidden="true"],[role="menu"],[role="dialog"],a[href^="/artworks/"],a[href*="/novel/show"]'))return false;
    const rect=node.getBoundingClientRect();
    return rect.width>0&&rect.height>0&&getComputedStyle(node).visibility==="visible";
  }
  function tabBounds(node){
    // Use the entire tab (including its padding) when the label is nested.
    let tab=node.closest(controls)||node;
    if(!matches(tab))tab=node;
    for(let i=0;i<4;i++){
      const parent=tab.parentElement;
      if(!parent||parent===document.body||!matches(parent))break;
      const r=parent.getBoundingClientRect();
      if(r.width>260||r.height>90||!r.height)break;
      tab=parent;
    }
    return tab;
  }
  function findBookmarks(){
    const profile=location.pathname.match(/\/users\/(\d+)\//)?.[1];
    let best=null,score=0;
    const candidates=new Set();
    function consider(node){
      const tab=tabBounds(node);
      if(candidates.has(tab)||!visible(tab))return;
      candidates.add(tab);
      const link=tab.closest("a[href]")||tab.querySelector("a[href]");
      const own=link?.pathname?.match(/\/users\/(\d+)\/bookmarks(?:\/|$)/);
      if(own&&own[1]!==profile)return;
      let rank=own?6:1;
      if(tab.matches('[role="tab"],[aria-current],[aria-selected="true"]'))rank+=3;
      if(tab.closest('header,[role="banner"]'))rank-=10;
      for(let el=tab,depth=0;el&&depth<3;el=el.parentElement,depth++){
        const prev=el.previousElementSibling;
        if(prev&&homeNames.test(prev.textContent.trim())){rank+=12;break;}
      }
      if(rank>score){best=tab;score=rank;}
    }
    for(const node of document.querySelectorAll(controls)){
      if(matches(node))consider(node);
    }
    // Pixiv can render the active tab as plain text with no link.
    if(score<12){
      const words=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      while(words.nextNode()){
        if(!tabNames.has(compact(words.currentNode.nodeValue)))continue;
        const label=words.currentNode.parentElement;
        if(!label||label.closest("script,style,svg"))continue;
        consider(label);
        if(score>=12)break;
      }
    }
    return best;
  }
  const observer=new MutationObserver(schedule);
  const sizes=new ResizeObserver(schedule);
  function followScroll(){
    if(anchor)schedule();
  }
  function schedule(){
    if(watching&&!frame)frame=requestAnimationFrame(()=>{frame=0;place();});
  }
  function createLauncher(){
    const node=document.createElement("div");
    node.id="pabt-bookmark-launcher";
    const shadow=node.attachShadow({mode:"closed"});
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(
      ":host{all:initial!important;position:absolute!important;left:var(--pabt-x,0px)!important;top:var(--pabt-y,0px)!important;visibility:var(--pabt-visible,hidden)!important;z-index:5!important;display:block!important;width:max-content!important;height:max-content!important;direction:ltr!important;color-scheme:light dark!important}"+
      "button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:7px 15px 7px 10px;border:1px solid #0096fa47;border-radius:32px;background:#fff;color:#0079c9;cursor:pointer;font:800 15px/1 system-ui,sans-serif;letter-spacing:-.3px;box-shadow:0 2px 12px #112c451f;transition:background .15s,box-shadow .15s}"+
      "button:hover{background:#edf8ff;box-shadow:0 3px 14px #0876c633}button:focus-visible{outline:3px solid #019bff;outline-offset:3px}button:disabled{opacity:.68}svg{width:26px;height:26px}"+
      "@media(prefers-color-scheme:dark){button{color:#61bcff;background:#26282a;border-color:#ffffff21}button:hover{background:#213c4d}}"+
      ":host([data-narrow]) button{min-height:36px;padding:5px}:host([data-narrow]) span{display:none}"+
      "@media(max-width:620px){button{min-height:36px;padding:5px}span{display:none}}"+
      "@media(print){:host{display:none!important}}"
    );
    shadow.adoptedStyleSheets=[sheet];
    const button=document.createElement("button"),label=document.createElement("span");
    const [title,failed]=Object.hasOwn(strings,language)?strings[language]:strings.en;
    button.type="button";button.title=title;button.setAttribute("aria-label",title);
    label.textContent="PABT";
    const ns="http://www.w3.org/2000/svg",logo=document.createElementNS(ns,"svg");
    logo.setAttribute("viewBox","0 0 172 172");logo.setAttribute("aria-hidden","true");
    for(const [fill,d] of [
      ["#0096fa","M42 93H130V169L86 146 42 169Z M19 75 30 3 70 41H102L142 3 153 75 137 98 86 129 35 98Z"],
      ["#00b8fa","M19 75 70 41H102L153 75 136 97 86 129 36 97Z"],
      ["#fff","M19 75 37 63 69 85Q73 88 86 129L61 116 34 98Z M153 75 135 63 103 85Q99 88 86 129L111 116 138 98Z"],
      ["#093f8b","M49 87Q64 87 68 100C55 100 54 99 49 87Z M123 87Q108 87 104 100C117 100 118 99 123 87Z"]
    ]){
      const path=document.createElementNS(ns,"path");path.setAttribute("fill",fill);path.setAttribute("d",d);logo.append(path);
    }
    button.append(logo,label);shadow.append(button);
    button.addEventListener("click",async event=>{
      event.stopPropagation();
      if(!event.isTrusted||button.disabled||!enabled||!route.test(location.pathname))return;
      button.disabled=true;
      try{
        const opened=await browser.runtime.sendMessage({type:"pabt:open-panel"});
        button.title=opened?title:failed;
      }catch{button.title=failed;}
      finally{button.disabled=false;}
    });
    return node;
  }
  function place(){
    if(!watching)return;
    if(!anchor?.isConnected||!matches(anchor)||!visible(anchor)){
      if(anchor)sizes.unobserve(anchor);
      anchor=findBookmarks();
      if(anchor)sizes.observe(anchor);
    }
    if(!anchor){host?.remove();return;}
    // Stay outside Pixiv's React tree. Absolute positioning keeps the launch
    // button in the document as the header scrolls out of view.
    if(!host)host=createLauncher();
    if(!host.isConnected)document.body.append(host);
    const target=anchor.getBoundingClientRect(),width=document.documentElement.clientWidth;
    const room=width-target.right-6;
    host.toggleAttribute("data-narrow",room<112);
    const box=host.getBoundingClientRect();
    const gap=Math.min(width<=620?10:28,Math.max(4,room-box.width));
    const left=Math.round(target.right+gap);
    const top=Math.round(target.top+(target.height-box.height)/2);
    const move=(axis,delta)=>{
      const key="--pabt-"+axis;
      if(Math.abs(delta)>.5)host.style.setProperty(key,(parseFloat(host.style.getPropertyValue(key))||0)+delta+"px");
    };
    const show=top+window.scrollY>=0&&target.right>0&&room>=box.width+4;
    move("x",(show?left:0)-box.left);move("y",(show?top:0)-box.top);
    const visibility=show?"visible":"hidden";
    if(host.style.getPropertyValue("--pabt-visible")!==visibility)host.style.setProperty("--pabt-visible",visibility);
  }
  function refresh(){
    if(!enabled||!route.test(location.pathname)||!document.body||!browser.runtime?.id){
      watching=false;observer.disconnect();sizes.disconnect();
      window.removeEventListener("resize",schedule);
      window.removeEventListener("scroll",followScroll,true);
      cancelAnimationFrame(frame);frame=0;
      host?.remove();host=null;anchor=null;return;
    }
    if(!watching){
      watching=true;
      observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["aria-label","hidden","aria-hidden"]});
      sizes.observe(document.body);
      window.addEventListener("resize",schedule,{passive:true});
      window.addEventListener("scroll",followScroll,{passive:true,capture:true});
    }
    place();
  }
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local"||(!changes.launcherEnabled&&!changes.panelLanguage))return;
    if(changes.launcherEnabled)enabled=changes.launcherEnabled.newValue!==false;
    if(changes.panelLanguage){
      language=changes.panelLanguage.newValue||"en";
      host?.remove();host=null;
    }
    refresh();
  });
  browser.storage.local.get({launcherEnabled:true,panelLanguage:"en"}).then(value=>{
    language=value.panelLanguage;
    enabled=value.launcherEnabled!==false;refresh();
  }).catch(()=>{});
  if(window.navigation)window.navigation.addEventListener("currententrychange",refresh);
  else setInterval(()=>{if(!document.hidden)refresh();},950);
  window.addEventListener("popstate",refresh);
  window.addEventListener("pageshow",refresh);
})();
