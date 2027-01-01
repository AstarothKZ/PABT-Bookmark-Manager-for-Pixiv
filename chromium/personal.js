"use strict";

// Personal labels are never sent to the public tag search. Keep exact strings
// for filtering, even when two labels differ only by case.
const personalIndex=new Map(),mineYes=new Set(),mineNo=new Set();
let personalPool=[],mineMatches=[],minePage=0,mineCursor=-1,mineAny=false;
const minePageSize=6;

function closePersonal(){
  $("mineMenu").hidden=true;
  $("personal").setAttribute("aria-expanded","false");
  $("personal").removeAttribute("aria-activedescendant");
  mineCursor=-1;
}
function rebuildPersonal(){
  closePersonal();
  $("personal").value="";
  personalPool=[...personalIndex].map(([tag,n])=>({tag,n,key:norm(tag)}))
    .sort((a,b)=>b.n-a.n||byName.compare(a.tag,b.tag));
}
function resetPersonal(){
  mineYes.clear();mineNo.clear();mineAny=false;
  $("personal").value="";closePersonal();
}
function restorePersonal(prior){
  resetPersonal();
  for(const tag of prior.mineYes||[])mineYes.add(tag);
  for(const tag of prior.mineNo||[])mineNo.add(tag);
  mineAny=!!prior.mineAny;
}
function choosePersonal(tag,negative,keepOpen=false){
  const set=negative?mineNo:mineYes;
  (negative?mineYes:mineNo).delete(tag);
  if(set.has(tag))set.delete(tag);else set.add(tag);
  if(mineYes.size<2)mineAny=false;
  const input=$("personal");
  const keepPage=!input.value.trim()&&keepOpen;
  input.value="";
  if(!keepOpen)closePersonal();
  filter();
  if(keepOpen){input.focus({preventScroll:true});showPersonal(keepPage?minePage:0);}
}
function drawPersonal(){
  const chips=$("mineChips");chips.replaceChildren();
  if($("personalBox").hidden){closePersonal();return;}
  for(const [keys,negative] of [[mineYes,false],[mineNo,true]])for(const tag of keys){
    const button=btn("","pill "+(negative?"minus":"plus"),()=>choosePersonal(tag,negative),
      tr("Снять условие · ")+tag);
    button.append(el("span","",(negative?"− ":"+ ")+tag),icon("x"));
    chips.append(button);
  }
  $("mineMode").hidden=mineYes.size<2;
  $("mineAny").setAttribute("aria-pressed",String(mineAny));
  $("mineAll").setAttribute("aria-pressed",String(!mineAny));
}
function showPersonal(page=0){
  if($("mine").value!=="some")return;
  const q=norm($("personal").value);
  if(!q)mineMatches=personalPool;
  else{
    const groups=[[],[],[]];
    for(const entry of personalPool){
      if(entry.key.includes(q))groups[entry.key===q?0:entry.key.startsWith(q)?1:2].push(entry);
    }
    mineMatches=groups.flat();
  }
  $("mineMenu").hidden=false;
  $("personal").setAttribute("aria-expanded","true");
  drawPersonalPage(page);
}
function drawPersonalPage(page){
  const pages=Math.max(1,Math.ceil(mineMatches.length/minePageSize));
  if(page<0||page>=pages)return;
  minePage=page;mineCursor=-1;
  const input=$("personal"),list=$("mineRows"),start=page*minePageSize;
  input.removeAttribute("aria-activedescendant");
  list.replaceChildren();
  for(const [i,{tag,n}] of mineMatches.slice(start,start+minePageSize).entries()){
    const row=el("div","mineRow");
    row.setAttribute("role","row");row.id="mineRow-"+i;
    const name=btn(tag,"mineName",()=>choosePersonal(tag,false,true),tr("Включить · ")+tag);
    const text=el("div","mineLabel");text.append(name);
    const touches=[text,el("span","mineCount",fmt(n))];
    for(const [keys,negative] of [[mineYes,false],[mineNo,true]]){
      const on=keys.has(tag),cell=el("div");
      const b=btn(on?"✓":negative?"−":"+",negative?"sub":"add",()=>choosePersonal(tag,negative,true),
        (on?tr("Снять условие"):negative?tr("Исключить"):tr("Включить"))+" · "+tag);
      b.setAttribute("aria-pressed",String(on));
      cell.append(b);touches.push(cell);
    }
    for(const cell of touches){cell.setAttribute("role","gridcell");row.append(cell);}
    list.append(row);
  }
  if(!mineMatches.length)list.append(el("small","mineEmpty",personalPool.length?tr("Нет совпадений"):tr("Личных тегов пока нет")));
  $("mineNav").hidden=pages===1;
  $("mineBack").disabled=!page;$("mineNext").disabled=page===pages-1;
  $("minePage").textContent=fmt(page+1)+" / "+fmt(pages);
}
function bindPersonal(){
  const input=$("personal");
  input.oninput=()=>showPersonal();
  input.onfocus=input.onclick=()=>{if($("mineMenu").hidden)showPersonal();};
  $("mineMenu").onmousedown=e=>{if(e.target.closest("button"))e.preventDefault();};
  $("mineBack").onclick=()=>drawPersonalPage(minePage-1);
  $("mineNext").onclick=()=>drawPersonalPage(minePage+1);
  $("mineAll").onclick=()=>{mineAny=false;filter();};
  $("mineAny").onclick=()=>{mineAny=true;filter();};
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"&&!$("mineMenu").hidden){e.preventDefault();closePersonal();return;}
    if(!["ArrowUp","ArrowDown","PageDown","PageUp","Enter"].includes(e.key))return;
    e.preventDefault();
    if($("mineMenu").hidden)showPersonal();
    if(e.key.startsWith("Page")){drawPersonalPage(minePage+(e.key==="PageDown"?1:-1));return;}
    const start=minePage*minePageSize;
    const last=Math.min(minePageSize,mineMatches.length-start)-1;
    if(last<0)return;
    if(e.key==="Enter"){choosePersonal(mineMatches[start+Math.max(0,mineCursor)].tag,e.shiftKey,true);return;}
    $("mineRow-"+mineCursor)?.classList.remove("cursor");
    mineCursor=mineCursor<0?(e.key==="ArrowUp"?last:0):Math.max(0,Math.min(last,mineCursor+(e.key==="ArrowUp"?-1:1)));
    const cur=$("mineRow-"+mineCursor);
    cur.classList.add("cursor");input.setAttribute("aria-activedescendant",cur.id);
    cur.scrollIntoView({block:"nearest"});
  };
  // A pointer press must reach its target before the in-flow list collapses.
  document.addEventListener("click",e=>{
    if(!e.composedPath().includes($("personalBox")))closePersonal();
  });
  document.addEventListener("focusin",e=>{
    if(e.target.matches(":focus-visible")&&!e.target.closest("#personalBox"))closePersonal();
  });
}
