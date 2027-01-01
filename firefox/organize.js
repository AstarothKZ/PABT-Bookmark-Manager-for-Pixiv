"use strict";
let userDictionary="",dictionaryRevision=null;
async function loadOrganizer(){
  const local=db?await storeCall(db,"readonly",s=>s.get("workspace")):null;
  userDictionary=local?.words||"";
  dictionaryRevision=local?.revision??null;
  indexWords();
  await loadTransfers();
}
function validDictionary(text){
  return typeof text==="string"&&text.length<=40000&&text.split("\n").every(row=>{
    if(!row.trim())return true;
    const parts=row.split(/[|,;=]/);
    return parts.length<=40&&parts.filter(t=>t.trim()).length>=2;
  });
}
async function setDictionary(words){
  if(!db)throw Error("storage");
  if(!validDictionary(words))throw Error("options");
  const next={words:words.trim(),revision:crypto.randomUUID()};
  await catalogLock(account,async()=>{
    const old=await storeCall(db,"readonly",s=>s.get("workspace"));
    if((old?.revision??null)!==dictionaryRevision)throw Error("stale");
    await storeCall(db,"readwrite",s=>s.put(next,"workspace"));
  });
  userDictionary=next.words;dictionaryRevision=next.revision;
  indexWords();notifyPanels("workspace");
}
const studioStatus=(text,bad=false)=>{
  $("deskStatus").textContent=text;$("deskStatus").classList.toggle("danger",bad);
};
function studioError(e){studioStatus(tr(faults[e.message])||tr("Проверьте данные и повторите попытку."),true);}
function panel(title){
  closeAuthors();closeSuggestions();hideCardTags();hideWords();
  const body=$("deskBody");
  body.replaceChildren();body.scrollTop=0;studioStatus("");
  $("deskTitle").textContent=title;
  if(!$("desk").open)$("desk").showModal();
  return body;
}
function action(text,fn,cls="",glyph=""){
  const b=btn(text,cls,async e=>{
    if(b.disabled)return;
    try{await fn(e);}catch(e){studioError(e);}
  });
  if(glyph)b.prepend(icon(glyph));return b;
}
function field(placeholder,value="",type="text"){
  const input=el("input");input.type=type;input.placeholder=placeholder;input.value=value;
  input.setAttribute("aria-label",placeholder);input.autocomplete="off";return input;
}
function area(label,value="",height=3){
  const input=el("textarea");input.placeholder=label;input.value=value;input.rows=height;
  input.setAttribute("aria-label",label);return input;
}
function line(...items){const node=el("div","actions deskLine");node.append(...items);return node;}
function pick(options,value){
  const select=el("select");
  for(const [key,text] of options)select.add(new Option(text,key));
  if(value!==undefined)select.value=value;return select;
}
function prefSwitch(id,changed,initial=true){
  const node=$(id);node.checked=preference(id,String(initial))==="true";
  node.onchange=()=>{remember(id,node.checked);changed?.();};
  window.addEventListener("storage",e=>{
    if(e.key==="pabt."+id||e.key===null){
      node.checked=preference(id,String(initial))==="true";changed?.();
    }
  });
}
function studioControls(){
  $("openLedger").disabled=!downloadsEnabled()||!db;
  $("clearThumbs").disabled=!db;
  $("editWords").disabled=!db;
  $("exportCatalog").disabled=backupBusy||!(db&&state.current&&!state.draft&&!running&&!writing);
  $("animateThumb").closest("label").hidden=novelMode;
  wordOptions();
}
// Read the active filter fields once per search, outside the per-work loop.
function compileSpec(s,dates,geometry){
  const f=Object.fromEntries(s.fields),min=Number(f.min),max=Number(f.max);
  const [low,high]=s.ages,limited=low!==0||high!==2;
  const authors=new Set(s.authorYes),denied=new Set(s.authorNo);
  function base(r){
    if(geometry.test&&!geometry.test(r))return false;
    if(inTrash(r)||!s.types[r.type]||denied.has(r.creatorKey)||authors.size&&!authors.has(r.creatorKey))return false;
    if(f.access==="yes"&&r.unavailable||f.access==="no"&&!r.unavailable||f.visibility!=="all"&&r.scope!==f.visibility)return false;
    if(limited&&(!Number.isInteger(r.xRestrict)||r.xRestrict<low||r.xRestrict>high))return false;
    if(f.ai==="yes"&&r.ai!==2||f.ai==="exclude"&&r.ai===2||f.ai==="no"&&r.ai!==1||f.ai==="unknown"&&[1,2].includes(r.ai))return false;
    if(dates.active&&(dates.error||!hasPublication(r)||r.publishedAt<dates.start||r.publishedAt>=dates.end))return false;
    if(min&&(!r.pages||r.pages<min)||max&&(!r.pages||r.pages>max))return false;
    if(f.mine==="none"&&r.personal?.length!==0)return false;
    if(f.mine==="some"){
      if(!r.personal?.length||s.mineNo.some(t=>r.personal.includes(t)))return false;
      if(s.mineYes.length&&!(s.mineAny?s.mineYes.some(t=>r.personal.includes(t)):s.mineYes.every(t=>r.personal.includes(t))))return false;
    }
    return true;
  }
  const pos=Array.from(s.include,t=>r=>r.tags.includes(t)),neg=Array.from(s.exclude,t=>r=>r.tags.includes(t));
  for(const term of s.terms){
    const spec=broadWord(term.q);
    // Per-word bit flags cache tag and optional text hits independently.
    (term.neg?neg:pos).push((r,i)=>matchWordAt(spec,r,i,s.searchText));
  }
  function tags(r,i){
    for(const test of neg)if(test(r,i))return false;
    if(!pos.length)return true;
    const any=f.match==="any";
    for(const test of pos)if(test(r,i)===any)return any;
    return !any;
  }
  return {base,tags};
}
function showDictionary(){
  const body=panel(tr("Словарь синонимов"));
  const text=area("море | ocean | 海 | 海辺",userDictionary,9);
  body.append(el("p","",tr("Каждая строка объединяет синонимы и переводы. Разделяйте их символом |. Словарь дополняет встроенные группы.")),text,
    line(action(tr("Сохранить"),async()=>{
      if(!validDictionary(text.value))return studioStatus(tr("В строке должно быть от 2 до 40 слов или фраз."),true);
      await setDictionary(text.value);$("desk").close();if(!$("collection").hidden)filter();
    },"primary")));
}
$("editWords").onclick=showDictionary;
for(const id of ["deskBody","wordList"]){
  const node=$(id);node.parentElement.classList.add("scrollMenu");addHoverScroll(node);
}

// Drop detached file previews, backup data and list handlers on dismissal.
$("desk").addEventListener("close",()=>{
  if(!$("desk").open){
    $("deskBody").replaceChildren();$("catalogFile").value="";
  }
});
$("tagManager").addEventListener("close",()=>{
  if(!$("tagManager").open)$("manageRows").replaceChildren();
});
