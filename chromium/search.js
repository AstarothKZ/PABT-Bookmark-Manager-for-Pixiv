"use strict";

let englishHints=new Map();
const hintKey=()=>uiLanguage==="en"?"english":"tagLabels."+uiLanguage;
async function useHintLanguage(){
  if(!db){translations=new Map();return;}
  if(uiLanguage==="en"){translations=englishHints;return;}
  const key=hintKey();
  const cached=await storeCall(db,"readonly",store=>store.get(key));
  if(key===hintKey())translations=new Map(cached||[]);
}
const hintPageSize=10;
let hints=[], hintIndex=0, hintPage=0, hintStart=0, keyboard=false;
const hintCache=new Map(),lookedUp=new Map();
let labelFlushTimer,queuedLabels=new Map();
// Coalesce writes from short bursts, then merge with other panels' persisted
// labels in the same transaction. Never replace a newer table with a stale copy.
function queueLabels(key,pairs){
  if(!db||!pairs.length)return;
  if(!queuedLabels.has(key))queuedLabels.set(key,new Map());
  const pending=queuedLabels.get(key);
  for(const [tag,label] of pairs)pending.set(tag,label);
  if(!labelFlushTimer)labelFlushTimer=setTimeout(flushLabels,running?4500:1400);
}
function discardLabels(){
  clearTimeout(labelFlushTimer);labelFlushTimer=null;queuedLabels.clear();
}
async function flushLabels(){
  clearTimeout(labelFlushTimer);labelFlushTimer=null;
  if(!queuedLabels.size||!db)return;
  const batch=queuedLabels;queuedLabels=new Map();
  try{
    await storeCall(db,"readwrite",s=>{
      const stateRead=s.get("state");
      for(const [key,pairs] of batch){
        const current=s.get(key);
        current.onsuccess=()=>{
          if(!stateRead.result)return;
          const all=new Map(current.result||[]);
          for(const [tag,value] of pairs)all.set(tag,value);
          s.put([...all],key);
        };
      }
    });
  }catch{hintMessage(tr("Переводы сохранены только до закрытия панели."));}
}
function seedLabels(pairs){
  const fresh=[];
  for(const [tag,label] of pairs){
    if(englishHints.has(tag)||norm(tag)===norm(label))continue;
    fresh.push([tag,label]);englishHints.set(tag,label);
  }
  queueLabels("english",fresh);
}
window.addEventListener("pagehide",flushLabels);
let hintTimer, hintGeneration=0, requestInFlight=false, hintWait=0, hintError="";
let typingUntil=0,localHintTimer,hintBurst=0,lastHintStart=0;

function tagButton(tag,cls,prefix="",negative=false,title=tag){
  const button=btn("",cls,()=>changeTag(tag,negative),title);
  button.dataset.tag=tag;
  button.dataset.caption=title;
  button.append(el("span","original",prefix+tag),el("span","translation"));
  updateLabel(button);
  return button;
}
function updateLabel(button){
  const tag=button.dataset.tag, text=aliasIndex.get(tag)?.label;
  const label=text&&norm(tag)!==norm(text)?text:"";
  button.querySelector(".translation").textContent=label;
  button.title=button.dataset.caption+(label?" · "+label:"");
  // Let the browser use the visible prefix, tag, translation and count as its name.
  button.removeAttribute("aria-label");
  if(button.dataset.caption!==tag)button.setAttribute("aria-description",button.dataset.caption);
}
function closeSuggestions(){
  stopWordScan();
  clearTimeout(localHintTimer);
  $("suggest").hidden=true;
  $("query").setAttribute("aria-expanded","false");
  $("query").removeAttribute("aria-activedescendant");
  $("hintStatus").textContent="";
}
function suggest(preserve=false){
  const q=norm($("query").value);
  const old=preserve?hints[hintIndex]:null;
  const broad=broadSuggestion(q);
  if(!q)hints=tagPool;
  else{
    const buckets=Array.from({length:6},()=>[]);
    for(const item of tagPool){
      const rank=nameRank(item.tag,q);
      if(rank<6)buckets[rank].push(item);
      else if(broad?.matches.has(item.tag))buckets[5].push(item);
    }
    hints=buckets.flat();
  }
  $("suggest").hidden=false;
  $("query").setAttribute("aria-expanded","true");
  if(!preserve)keyboard=false;
  const page=preserve?Math.min(hintPage,Math.max(0,Math.ceil(hints.length/hintPageSize)-1)):0;
  const start=page*hintPageSize,prev=old?hints.indexOf(old):-1;
  const index=prev>=start&&prev<start+hintPageSize?prev:start;
  renderHints(page,index,preserve?"retain":"start");
  planHints();
}
function renderHints(page,index=page*hintPageSize,mode="start"){
  if(page<0||page>=Math.max(1,Math.ceil(hints.length/hintPageSize)))return;
  const container=$("hintRows"), offset=container.scrollTop;
  hintPage=page;
  hintIndex=index;
  hintStart=page*hintPageSize;
  const items=hints.slice(hintStart,(page+1)*hintPageSize);
  const rows=items.map((item,i)=>{
    const row=tagLine(item,false);
    row.id="hint-"+(i+hintStart);
    row.setAttribute("role","row");
    for(const child of row.children){
      if(child.matches("button")){
        const cell=el("div","cell");child.replaceWith(cell);cell.append(child);cell.setAttribute("role","gridcell");
      }else child.setAttribute("role","gridcell");
    }
    return row;
  });
  container.replaceChildren(...rows);
  if(!hints.length)container.append(el("p","noHints",tr("Нет совпадений при текущих фильтрах")));
  const pages=Math.ceil(hints.length/hintPageSize);
  $("hintNav").hidden=pages<=1;
  $("hintBack").disabled=page===0;
  $("hintNext").disabled=page+1>=pages;
  $("hintPage").textContent=fmt(page+1)+" / "+fmt(pages);
  container.scrollTop=mode==="retain"?offset:0;
  highlight();
}
function highlight(){
  const target=$("hint-"+hintIndex);
  $("hintRows").querySelector(".cursor")?.classList.remove("cursor");
  if(target&&keyboard){
    target.classList.add("cursor");
    $("query").setAttribute("aria-activedescendant",target.id);
    const box=$("hintRows");
    const top=target.offsetTop, end=top+target.offsetHeight;
    if(top<box.scrollTop)box.scrollTop=top;
    else if(end>box.scrollTop+box.clientHeight)box.scrollTop=end-box.clientHeight;
  }else $("query").removeAttribute("aria-activedescendant");
}
function flipHints(delta){
  const next=hintPage+delta;
  if(next<0||next*hintPageSize>=hints.length)return;
  keyboard=false;
  renderHints(next);
  planHints();
}
function bindSearch(){
  const input=$("query"),box=$("hintRows");
  input.onfocus=()=>{if($("suggest").hidden)suggest();};
  input.onclick=()=>{if($("suggest").hidden)suggest();};
  input.oninput=()=>{
    typingUntil=Date.now()+275;keyboard=false;
    closeSuggestions();
    if(isBroad()&&catalogTags.size>6000&&input.value.trim())localHintTimer=setTimeout(async()=>{
      if(await prepareWord(input.value.trim(),false))suggest();
    },135);
    else suggest();
  };
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"&&(!$("suggest").hidden||input.hasAttribute("aria-busy"))){e.preventDefault();closeSuggestions();return;}
    if(!["ArrowUp","ArrowDown","PageDown","PageUp","Enter"].includes(e.key))return;
    e.preventDefault();
    if($("suggest").hidden&&e.key==="Enter"&&isBroad()&&input.value.trim()){
      addTerm(input.value,e.shiftKey);return;
    }
    clearTimeout(localHintTimer);
    if($("suggest").hidden)suggest();
    if(e.key==="Enter"&&isBroad()&&!keyboard&&input.value.trim()){addTerm(input.value,e.shiftKey);return;}
    if(!hints.length)return;
    if(e.key==="Enter"){changeTag(hints[hintIndex].tag,e.shiftKey);return;}
    if(e.key==="PageUp"||e.key==="PageDown"){
      flipHints(e.key==="PageUp"?-1:1);keyboard=true;highlight();return;
    }
    const step=e.key==="ArrowUp"?-1:1;
    const i=keyboard?hintIndex+step:step>0?hintPage*hintPageSize:Math.min((hintPage+1)*hintPageSize,hints.length)-1;
    if(i<hintStart||i>=Math.min(hintStart+hintPageSize,hints.length))return;
    keyboard=true;hintIndex=i;
    highlight();
  };
  for(const [id,delta] of [["hintBack",-1],["hintNext",1]]){
    $(id).onmousedown=e=>e.preventDefault();
    $(id).onclick=()=>{flipHints(delta);input.focus({preventScroll:true});};
  }
  // The wheel and touch gestures scroll only the current page.
  box.onpointerdown=()=>{keyboard=false;highlight();};
  box.onwheel=()=>{if(keyboard){keyboard=false;highlight();}};
  document.addEventListener("pointerdown",e=>{if(!e.target.closest(".searchBox"))closeSuggestions();});
  document.addEventListener("focusin",e=>{if(!e.target.closest(".searchBox"))closeSuggestions();});
  $("tagList").addEventListener("close",()=>{
    if(!$("tagList").open)$("tagRows").replaceChildren();
    planHints();
  });
  $("tagScroll").addEventListener("scroll",planHints,{passive:true});
  $("tagQuery").addEventListener("input",()=>{typingUntil=Date.now()+275;planHints();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)flushLabels();planHints();});
}

// One queue per panel. Recompute the next item from the current view instead of
// enumerating the account's tags, and never query personal bookmark labels.
function stopHints(reset=false){
  hintGeneration++;clearTimeout(hintTimer);closeSuggestions();
  hintCache.clear();
  if(reset)lookedUp.clear();
}
function planHints(){
  clearTimeout(hintTimer);
  if(!db||running||writing||document.hidden||$("collection").hidden)return;
  hintTimer=setTimeout(fetchNextHint,Math.max(85,typingUntil-Date.now(),hintWait-Date.now()));
}
function currentKeyword(){
  if($("tagList").open)return $("tagQuery").value.trim();
  return $("suggest").hidden?"":$("query").value.trim();
}
function nextTag(){
  let tags=[];
  if(!$("cardTags").hidden){
    tags=Array.from($("cardTags").querySelectorAll("[data-tag]"),b=>b.dataset.tag);
  }else if($("tagList").open){
    const bounds=$("tagScroll").getBoundingClientRect();
    for(const b of $("tagRows").querySelectorAll(".name")){
      const r=b.getBoundingClientRect();
      if(r.top>=bounds.bottom)break;
      if(r.bottom>bounds.top)tags.push(b.dataset.tag);
    }
  }else if($("viewer").open){
    tags=Array.from($("artTags").children,b=>b.dataset.tag);
  }else if(!$("tools").hidden){
    if(!$("suggest").hidden)tags.push(...hints.slice(hintPage*hintPageSize,(hintPage+1)*hintPageSize).map(t=>t.tag));
    tags.push(...include,...exclude);
    tags.push(...Array.from($("popular").querySelectorAll(".tagPill"),b=>b.dataset.tag));
  }
  const now=Date.now();
  const candidates=[...new Set(tags)].filter(t=>t&&t.length<=160&&catalogTags.has(t)&&
    !(lookedUp.get(t)>now)&&!translations.has(t)&&!(uiLanguage==="ru"&&englishHints.has(t)));
  return candidates.find(t=>!aliasIndex.get(t)?.label)||candidates[0];
}
function hintMessage(text){
  $($("tagList").open?"tagStatus":"hintStatus").textContent=text;
}
async function fetchNextHint(){
  if(!db||running||writing||document.hidden||requestInFlight||$("collection").hidden)return;
  const query=currentKeyword();
  const exact=!query||hintCache.has(norm(query));
  const keyword=exact?nextTag():query;
  if(!keyword){hintMessage("");return;}
  if(retryAt()>Date.now()){
    hintMessage(tr("Pixiv ограничил запросы. Доступен локальный поиск."));return;
  }
  if(hintError&&hintWait>Date.now()){hintMessage(hintError);return;}
  const wait=Math.max(hintWait,typingUntil)-Date.now();
  if(wait>0){hintTimer=setTimeout(fetchNextHint,wait+10);return;}
  const generation=hintGeneration,started=Date.now();
  requestInFlight=true;
  if(!exact)hintMessage(tr("Поиск в Pixiv…"));
  let reply;
  try{
    reply=await readHints(keyword,exact,uiLanguage);
  }catch{reply=null;}
  requestInFlight=false;
  const rate=reply?.error==="rate";
  // One request at a time. Count the response time toward the interval.
  const now=Date.now();
  if(started-lastHintStart>4000)hintBurst=0;
  lastHintStart=started;
  const interval=++hintBurst<=10?400:750;
  hintWait=rate?now+300000:reply?.pairs?Math.max(now+80,started+interval):now+30000;
  if(rate)noteRateLimit();
  if(generation!==hintGeneration){planHints();return;}
  hintError=reply?.pairs?"":rate?tr("Pixiv ограничил запросы. Доступен локальный поиск."):tr("Pixiv недоступен. Доступен локальный поиск.");
  hintMessage(hintError);
  if(!reply?.pairs)return;
  if(exact){
    lookedUp.set(keyword,now+30*60*1000);
    if(lookedUp.size>5000)lookedUp.delete(lookedUp.keys().next().value);
  }
  else{
    hintCache.set(norm(keyword),new Set(reply.pairs.map(pair=>pair[0]).filter(t=>catalogTags.has(t))));
    if(hintCache.size>200)hintCache.delete(hintCache.keys().next().value);
  }
  if(!exact){wordSource++;wordCache.delete(simpleWord(keyword));}
  const changed=new Set();
  for(const [tag,label] of reply.pairs){
    if(!catalogTags.has(tag)||norm(label)===norm(tag)||translations.get(tag)===label)continue;
    translations.set(tag,label);changed.add(tag);
  }
  if(changed.size){
    wordSource++;wordCache.clear();
    for(const tag of changed){indexLabel(tag);tagTokens.delete(tag);}
    scheduleCompactTags();
    for(const b of document.querySelectorAll("button[data-tag]"))if(changed.has(b.dataset.tag))updateLabel(b);
    queueLabels(hintKey(),Array.from(changed,t=>[t,translations.get(t)]));
  }
  const live=currentKeyword();
  if(live&&(norm(live)===norm(keyword)||Array.from(changed).some(t=>nameRank(t,norm(live))<6))){
    if($("tagList").open)renderTagList();
    else if(!$("suggest").hidden)suggest(true);
  }
  planHints();
}
