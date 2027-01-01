"use strict";

// Only the local bookmark collection is indexed. The author field never uses tag autocomplete.
let authorYes=new Set(),authorNo=new Set(),backFromAuthor=null,authorIndex=new Map(),authorPool=[];
let authorMatches=[],authorCursor=-1,authorPage=0;
const authorsPerPage=10;

// Use only validated Pixiv image URLs. Coalesce identical requests and
// load visible portraits only. An absent portrait leaves a local initial.
const portraits=(()=>{
  const waiting=new Set(),queue=[],loading=new Map();
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const node=entry.target;
      observer.unobserve(node);waiting.delete(node);
      if(node.isConnected)queue.push(node);
    }
    pump();
  });
  let sweep=false;
  function paint(node,blob){
    if(!node.isConnected)return;
    const img=el("img"),src=URL.createObjectURL(blob);
    img.alt="";img.decoding="async";
    img.onload=()=>{URL.revokeObjectURL(src);if(node.isConnected)node.replaceChildren(img);};
    img.onerror=()=>URL.revokeObjectURL(src);
    img.src=src;
  }
  function pump(){
    while(loading.size<3&&queue.length){
      const node=queue.shift(),url=node.dataset.image;
      if(!node.isConnected)continue;
      if(!loading.has(url)){
        const ctrl=new AbortController();
        const job=mediaBlob(url,ctrl.signal).catch(()=>null).finally(()=>{loading.delete(url);pump();});
        loading.set(url,job);
      }
      loading.get(url).then(blob=>{if(blob)paint(node,blob);});
    }
  }
  return function(item){
    const node=el("i","avatar");
    node.setAttribute("aria-hidden","true");
    node.dataset.initial=Array.from(item.name.trim())[0]?.toUpperCase()||"•";
    node.dataset.tone=String((item.name.codePointAt(0)||0)%6);
    if(item.avatar){
      node.dataset.image=item.avatar;observer.observe(node);waiting.add(node);
      if(!sweep){
        sweep=true;
        queueMicrotask(()=>{
          sweep=false;
          for(const old of waiting)if(!old.isConnected){observer.unobserve(old);waiting.delete(old);}
        });
      }
    }
    return node;
  };
})();
function indexAuthors(){
  authorIndex=new Map();
  for(const r of rows){
    r.creatorKey="";
    const name=typeof r.author==="string"?r.author.trim():"";
    const id=typeof r.authorId==="string"&&/^[1-9]\d{0,19}$/.test(r.authorId)?r.authorId:"";
    if(!name||name==="-----"||name==="ー"||r.unavailable)continue;
    const key=r.creatorKey=id?"id:"+id:"name:"+name;
    if(!authorIndex.has(key))authorIndex.set(key,{name,id,key,n:0,aliases:new Set(),avatar:null});
    const item=authorIndex.get(key);
    if(!item.avatar&&r.avatar)item.avatar=mediaAddress(r.avatar);
    item.n++;item.aliases.add(norm(name));
  }
  authorPool=Array.from(authorIndex.values()).sort((a,b)=>b.n-a.n||byName.compare(a.name,b.name));
}
function authorCaption(item){
  return item.name+(item.id?" · ID "+item.id:tr(" · по имени"));
}
function authorSummary(){
  const show=(keys,label)=>keys.size?label+" "+[...keys].map(key=>authorCaption(authorIndex.get(key))).join(", "):"";
  return [show(authorYes,tr("Включены —")),show(authorNo,tr("Исключены —"))].filter(Boolean).join(". ");
}
function authorLink(row){
  const item=authorIndex.get(row.creatorKey);
  if(!item)return el("span","",row.author||tr("Автор неизвестен"));
  const link=btn("","authorLink",()=>soloAuthor(item),tr("Все работы в закладках · ")+authorCaption(item)+" · "+fmt(item.n));
  link.append(portraits(item),el("b","creatorName",row.author));
  return link;
}
function resetAuthor(){
  authorYes.clear();authorNo.clear();backFromAuthor=null;
  $("authorQuery").value="";closeAuthors();
}
function soloAuthor(item){
  if($("viewer").open)$("viewer").close();
  const previous=backFromAuthor||filterSnapshot();
  resetFilters(true);
  beforeSelection=null;backFromAuthor=previous;
  if($("tools").hidden)showPanel("tools",true);
  authorYes.add(item.key);filter();window.scrollTo(0,0);
}
function pickAuthor(item,negative=false){
  if(!item)return;
  const set=negative?authorNo:authorYes;
  (negative?authorYes:authorNo).delete(item.key);
  if(set.has(item.key))set.delete(item.key);else set.add(item.key);
  $("authorQuery").value="";
  if(!authorYes.size&&!authorNo.size)backFromAuthor=null;
  filter();window.scrollTo(0,0);
}
function drawAuthor(container){
  if(backFromAuthor){
    const back=btn(tr("Назад к выдаче"),"link",()=>{restoreFilter(backFromAuthor);window.scrollTo(0,0);});
    back.id="returnToResults";back.prepend(icon("left"));container.append(back);
  }
  for(const [keys,negative] of [[authorYes,false],[authorNo,true]])for(const key of keys){
    const item=authorIndex.get(key);
    if(!item)continue;
    const b=btn("","authorChip pill "+(negative?"minus":"plus"),()=>pickAuthor(item,negative),
      tr("Снять условие · ")+authorCaption(item));
    b.append(portraits(item),el("span","",(negative?"− ":"+ ")+authorCaption(item)),icon("x"));container.append(b);
  }
}
function closeAuthors(){
  $("authorPopup").hidden=true;
  $("authorQuery").setAttribute("aria-expanded","false");
  $("authorQuery").removeAttribute("aria-activedescendant");
  authorCursor=-1;
}
function drawAuthorPage(page){
  const list=$("authorList"),pages=Math.max(1,Math.ceil(authorMatches.length/authorsPerPage));
  if(page<0||page>=pages)return;
  authorPage=page;authorCursor=-1;
  $("authorQuery").removeAttribute("aria-activedescendant");
  list.replaceChildren();
  const offset=page*authorsPerPage;
  for(const [i,item] of authorMatches.slice(offset,offset+authorsPerPage).entries()){
    const option=el("div","authorOption");
    option.id="authorOpt-"+(offset+i);option.setAttribute("role","row");
    const cell=el("div","authorCell"),text=el("div","authorLabel");
    const main=btn("","authorMain",()=>pickAuthor(item),authorCaption(item));
    text.append(el("b","",item.name),el("small","",item.id?"ID "+item.id:tr("По имени · ID неизвестен")));
    main.append(portraits(item),text);cell.append(main);
    const count=el("span","authorCount",fmt(item.n)),acts=el("div","actions");
    for(const [set,negative] of [[authorYes,false],[authorNo,true]]){
      const selected=set.has(item.key);
      const b=btn(selected?"✓":negative?"−":"+",negative?"sub":"add",()=>pickAuthor(item,negative),
        (selected?tr("Снять условие"):negative?tr("Исключить"):tr("Включить"))+" · "+authorCaption(item));
      b.setAttribute("aria-pressed",String(selected));acts.append(b);
    }
    for(const child of [cell,count,acts])child.setAttribute("role","gridcell");
    option.append(cell,count,acts);list.append(option);
  }
  if(!authorMatches.length)list.append(el("p","noHints",tr("Нет авторов в коллекции")));
  list.scrollTop=0;
  $("authorNav").hidden=pages===1;
  $("authorBack").disabled=!page;$("authorNext").disabled=page===pages-1;
  $("authorPage").textContent=fmt(page+1)+" / "+fmt(pages);
}
function showAuthors(){
  const input=$("authorQuery"),query=norm(input.value);
  const idQuery=query.replace(/^(?:id\s*[:#]?\s*|#)(?=\d+$)/,"");
  if(!query)authorMatches=authorPool;
  else{
    const buckets=[[],[],[]];
    for(const item of authorPool){
      let rank=item.id&&item.id===idQuery?0:item.id&&item.id.startsWith(idQuery)?1:3;
      for(const name of item.aliases){
        if(name===query){rank=0;break;}
        if(name.startsWith(query))rank=Math.min(rank,1);
        else if(name.includes(query))rank=Math.min(rank,2);
      }
      if(rank<3)buckets[rank].push(item);
    }
    authorMatches=buckets.flat();
  }
  $("authorPopup").hidden=false;input.setAttribute("aria-expanded","true");
  drawAuthorPage(0);
}
function bindAuthors(){
  const input=$("authorQuery"),popup=$("authorPopup");
  input.onfocus=input.oninput=showAuthors;
  input.onclick=()=>{if(popup.hidden)showAuthors();};
  for(const [id,d] of [["authorBack",-1],["authorNext",1]]){
    $(id).onmousedown=e=>e.preventDefault();
    $(id).onclick=()=>{drawAuthorPage(authorPage+d);input.focus({preventScroll:true});};
  }
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"&&!popup.hidden){e.preventDefault();closeAuthors();return;}
    if(!["ArrowUp","ArrowDown","PageDown","PageUp","Enter"].includes(e.key))return;
    e.preventDefault();
    if(popup.hidden)showAuthors();
    if(!authorMatches.length)return;
    const start=authorPage*authorsPerPage,end=Math.min(start+authorsPerPage,authorMatches.length)-1;
    if(e.key==="Enter"){pickAuthor(authorMatches[Math.max(start,authorCursor)],e.shiftKey);return;}
    if(e.key.startsWith("Page")){drawAuthorPage(authorPage+(e.key==="PageDown"?1:-1));return;}
    $("authorOpt-"+authorCursor)?.classList.remove("cursor");
    authorCursor=authorCursor<0?(e.key==="ArrowUp"?end:start):
      Math.max(start,Math.min(end,authorCursor+(e.key==="ArrowUp"?-1:1)));
    const cur=$("authorOpt-"+authorCursor);
    cur.classList.add("cursor");input.setAttribute("aria-activedescendant",cur.id);
    cur.scrollIntoView({block:"nearest"});
  };
  for(const event of ["pointerdown","focusin"])document.addEventListener(event,e=>{
    if(!e.target.closest("#authorBox"))closeAuthors();
  });
  const observer=new ResizeObserver(scheduleCompactTags);
  observer.observe($("gallery"));
  observer.observe($("popular"));
  document.fonts.ready.then(scheduleCompactTags);
}

// Measure full translated chips in their own grid column. The first button
// always opens the complete list. Hidden chips must not be tab stops.
function fitPopularTags(){
  const strip=$("popular");
  if(!strip.clientWidth)return;
  const tags=[...strip.querySelectorAll(".tagPill")];
  for(const tag of tags)tag.hidden=false;
  const right=strip.getBoundingClientRect().right;
  const cutoff=tags.findIndex(tag=>tag.getBoundingClientRect().right>right);
  if(cutoff>=0)for(let i=cutoff;i<tags.length;i++)tags[i].hidden=true;
}

// Measure text once per layout change. Keep tag names and the +N control before secondary labels.
let compactFrame=0;
function scheduleCompactTags(){
  if(compactFrame)return;
  compactFrame=requestAnimationFrame(()=>{
    compactFrame=0;
    fitPopularTags();
    const layout=[];
    for(const strip of document.querySelectorAll(".miniTags")){
      const tags=[...strip.querySelectorAll("[data-tag]")];
      if(!tags.length)continue;
      let room=strip.clientWidth-6*(strip.childElementCount-1)-(strip.children[2]?.offsetWidth||0)-1;
      for(const b of tags)room-=Math.ceil(b.querySelector(".original").getBoundingClientRect().width);
      for(const b of tags){
        const label=b.querySelector(".translation");
        const width=label.textContent?Math.ceil(label.getBoundingClientRect().width)+4:0;
        const show=width<=room;
        if(show)room-=width;
        layout.push([b,!show]);
      }
    }
    for(const [b,hide] of layout)b.classList.toggle("compact",hide);
  });
}
