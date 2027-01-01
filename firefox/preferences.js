"use strict";

// Age filtering is per view. Cover privacy is a separate, persistent preference.
let ageRange=[0,2];
const ageNames=["All-ages","R-18","R-18G"];
const ageTrack=$("ageSlider"),ageRail=ageTrack.querySelector(".ageRail");
const handles=[$("ageLow"),$("ageHigh")],ageLabels=[...$("ageLabels").children];
const bound=(n,min,max)=>Math.max(min,Math.min(max,n));

function paintAgeRange(low,high){
  // The range covers whole labels. Reserve room for an arrow on either side,
  // including when both arrows belong to the same category.
  ageRail.style.setProperty("--first",String(low+1));
  ageRail.style.setProperty("--after",String(high+2));
  const endpoints=[low,high];
  for(const [index,handle] of handles.entries()){
    handle.setAttribute("aria-valuemin",String(index?endpoints[0]:0));
    handle.setAttribute("aria-valuemax",String(index?2:endpoints[1]));
    handle.setAttribute("aria-valuenow",String(endpoints[index]));
    handle.setAttribute("aria-valuetext",tr(ageNames[endpoints[index]]));
  }
  ageLabels.forEach((button,i)=>{
    const only=endpoints[0]===i&&endpoints[1]===i;
    button.classList.toggle("lower",i===low);
    button.classList.toggle("upper",i===high);
    button.classList.toggle("inRange",i>=low&&i<=high);
    button.setAttribute("aria-pressed",String(i>=low&&i<=high));
    button.title=only?tr("Вернуть все категории"):uiLanguage==="ja"?tr(ageNames[i])+"のみ":tr("Только ")+tr(ageNames[i]);
  });
}
function setAgeRange(low,high,apply=true){
  const changed=ageRange[0]!==low||ageRange[1]!==high;
  ageRange=[low,high];
  paintAgeRange(low,high);
  if(apply&&changed)filter();
}
paintAgeRange(...ageRange);
function chooseAge(i){
  if(ageRange[0]===i&&ageRange[1]===i)setAgeRange(0,2);
  else setAgeRange(i,i);
}
// Mouse and touch are handled on release so a drag cannot also select a label.
ageLabels.forEach((button,i)=>button.onclick=e=>{if(e.detail===0)chooseAge(i);});
function shiftedRange([low,high],amount){
  const delta=bound(amount,-low,2-high);
  return [low+delta,high+delta];
}
for(const [i,handle] of handles.entries()){
  handle.onkeydown=e=>{
    const step={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:-2,End:2}[e.key];
    if(!step||e.ctrlKey||e.altKey||e.metaKey)return;
    e.preventDefault();
    const [low,high]=ageRange;
    if(e.shiftKey)setAgeRange(...shiftedRange(ageRange,step));
    else if(i)setAgeRange(low,bound(high+step,low,2));
    else setAgeRange(bound(low+step,0,high),high);
  };
}

// Show the snapped range while dragging. Only refilter the catalog on release.
let ageDrag=null;
ageTrack.addEventListener("touchmove",e=>{
  if(ageDrag&&e.cancelable)e.preventDefault();
},{passive:false});
ageTrack.onpointerdown=e=>{
  if(ageDrag||e.button!==0||!e.isPrimary)return;
  const part=handles.indexOf(e.target.closest(".ageHandle"));
  const cell=ageLabels.indexOf(e.target.closest("button"));
  if(part<0&&cell<0)return;
  const unit=ageRail.getBoundingClientRect().width/3;
  if(!unit)return;
  e.preventDefault();
  const [low,high]=ageRange;
  if(part>=0){
    handles[part].focus({preventScroll:true});
    handles[part].classList.add("moving");
  }
  ageDrag={id:e.pointerId,part,cell,start:e.clientX,unit,low,high,moved:false};
  ageTrack.setPointerCapture(e.pointerId);
};
function dragRange(e){
  const {part,cell,start,unit,low,high}=ageDrag;
  const dx=e.clientX-start;
  if(Math.abs(dx)>=5)ageDrag.moved=true;
  const delta=Math.round(dx/unit);
  if(part===0)return [bound(low+delta,0,high),high];
  if(part===1)return [low,bound(high+delta,low,2)];
  if(cell<low)return [bound(cell+delta,0,high),high];
  if(cell>high)return [low,bound(cell+delta,low,2)];
  return shiftedRange([low,high],delta);
}
ageTrack.onpointermove=e=>{
  if(e.pointerId!==ageDrag?.id)return;
  const next=dragRange(e);
  if(ageDrag.moved){
    ageTrack.classList.add("dragging");
    paintAgeRange(...next);
  }
};
function endAgeDrag(e){
  if(e.pointerId!==ageDrag?.id)return;
  const next=dragRange(e);
  const {moved,part,cell,low,high}=ageDrag;
  ageDrag=null;
  ageTrack.classList.remove("dragging");
  for(const handle of handles)handle.classList.remove("moving");
  if(e.type!=="pointerup"){paintAgeRange(...ageRange);return;}
  if(moved){setAgeRange(...next);return;}
  if(part===0)setAgeRange(low>0?low-1:Math.min(1,high),high);
  else if(part===1)setAgeRange(low,high<2?high+1:Math.max(low,1));
  else chooseAge(cell);
}
ageTrack.onpointerup=ageTrack.onpointercancel=ageTrack.onlostpointercapture=endAgeDrag;
ageTrack.ondblclick=()=>setAgeRange(0,2);

function addHoverScroll(region){
  const host=region.parentElement;
  const lane=el("div","scrollLane"),thumb=el("div","scrollThumb");
  lane.hidden=true;
  lane.setAttribute("aria-hidden","true");
  lane.append(thumb);
  host.append(lane);
  region.classList.add("hoverScroll");
  let overflow=0,travel=0,grab=null,timer;
  function place(){
    if(overflow>0)thumb.style.transform="translateY("+bound(region.scrollTop/overflow,0,1)*travel+"px)";
  }
  function size(){
    const height=region.clientHeight;
    overflow=region.scrollHeight-height;
    lane.hidden=height<40||overflow<=0;
    if(lane.hidden)return;
    const length=height-16;
    const visible=Math.max(24,length*height/region.scrollHeight);
    travel=length-visible;
    lane.style.top=(region.getBoundingClientRect().top-host.getBoundingClientRect().top-host.clientTop+host.scrollTop+8)+"px";
    lane.style.height=length+"px";
    thumb.style.height=visible+"px";
    place();
  }
  const observer=new ResizeObserver(size);
  observer.observe(region);
  if(region.closest("#viewer,#info")||host.classList.contains("scrollMenu")){
    let pending=0;
    const schedule=()=>{if(!pending)pending=requestAnimationFrame(()=>{pending=0;size();});};
    new MutationObserver(schedule).observe(region,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden","open","class"]});
    region.addEventListener("load",schedule,true);
    window.addEventListener("resize",schedule);
  }
  if(region.id==="filterScroll"){
    observer.observe($("catalogInfo"));
    observer.observe(region.querySelector(".stack"));
  }
  region.addEventListener("scroll",()=>{
    place();lane.classList.add("scrolling");
    clearTimeout(timer);
    timer=setTimeout(()=>lane.classList.remove("scrolling"),650);
  },{passive:true});
  lane.addEventListener("wheel",e=>{
    if(e.ctrlKey||!e.deltaY)return;
    region.scrollTop+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?region.clientHeight:1);
    e.preventDefault();
  },{passive:false});
  lane.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||travel<=0)return;
    e.preventDefault();
    if(e.target!==thumb){
      const offset=e.clientY-lane.getBoundingClientRect().top-thumb.offsetHeight/2;
      region.scrollTop=offset*overflow/travel;
    }
    grab={id:e.pointerId,start:e.clientY,top:region.scrollTop};
    lane.setPointerCapture(e.pointerId);
    lane.classList.add("held");
  };
  lane.onpointermove=e=>{
    if(grab?.id===e.pointerId&&travel>0)region.scrollTop=grab.top+(e.clientY-grab.start)*overflow/travel;
  };
  lane.onpointercancel=lane.onpointerup=lane.onlostpointercapture=()=>{
    grab=null;lane.classList.remove("held");
  };
}
for(const region of [$("filterScroll"),document.querySelector("#viewer .detail"),...$("info").querySelectorAll('[role="tabpanel"]')])addHoverScroll(region);

addHoverScroll($("frame"));
for(const area of document.querySelectorAll("dialog > .toolBody")){
  const dialog=area.parentElement;
  dialog.classList.add("scrollMenu");
  dialog.addEventListener("close",()=>{if(!dialog.open)area.scrollTop=0;});
  addHoverScroll(area);
}
for(const id of ["composeBody","planRows","issueRows","trashRows","actionRows","downloadPaths"]){
  const area=$(id);area.parentElement.classList.add("scrollMenu");addHoverScroll(area);
}
// Keep the same inset, draggable thumb in every search menu. Only the results
// scroll, so the heading, paging controls and search field stay accessible.
for(const id of ["hintRows","authorList","cardTagRows","known","tagScroll","manageRows"]){
  const region=$(id);
  region.parentElement.classList.add("scrollMenu");
  addHoverScroll(region);
}
const settingsTabs=[...$("settingsTabs").children];
function showSettingsTab(tab){
  for(const button of settingsTabs){
    const active=tab===button;
    button.setAttribute("aria-selected",String(active));
    button.tabIndex=active?0:-1;
    $(button.getAttribute("aria-controls")).hidden=!active;
  }
  $(tab.getAttribute("aria-controls")).scrollTop=0;
  tab.focus({preventScroll:true});
}
for(const [index,tab] of settingsTabs.entries()){
  tab.onclick=()=>showSettingsTab(tab);
  tab.onkeydown=e=>{
    const n=settingsTabs.length;
    const next={ArrowLeft:(index+n-1)%n,ArrowRight:(index+1)%n,Home:0,End:n-1}[e.key];
    if(!Number.isInteger(next))return;
    e.preventDefault();showSettingsTab(settingsTabs[next]);
  };
}
$("settings").onclick=()=>{
  closeSuggestions();closeAuthors();closePersonal();
  $("info").showModal();showSettingsTab($("generalTab"));
};
$("info").onclick=e=>{
  if(e.target!==$("info"))return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
};
const coverPreference=$("hideCovers");
coverPreference.checked=preference("hideCovers","true")!=="false";
function refreshCovers(){
  if(!$("collection").hidden)drawPage();
}
coverPreference.onchange=()=>{
  remember("hideCovers",coverPreference.checked);refreshCovers();
};
window.addEventListener("storage",e=>{
  if(e.key!=="pabt.hideCovers"&&e.key!==null)return;
  coverPreference.checked=e.newValue!=="false";
  refreshCovers();
});
