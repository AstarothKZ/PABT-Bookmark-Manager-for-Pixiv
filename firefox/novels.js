"use strict";
// Text lives in the reader or the current download only. The catalog holds metadata.
async function getNovel(r,signal){
  if(!novelMode||!r.novel||r.unavailable)throw Error("shape");
  return requestPixiv(account,"novel",0,10,r.workId,{signal});
}
function plainNovel(text){
  return text.replace(/\r\n?/g,"\n").replace(/\[newpage\]/gi,"\n\n⁂\n\n")
    .replace(/\[chapter:([^\]\n]*)\]/gi,"\n$1\n")
    .replace(/\[\[rb:([^\n]*?)\s*>\s*([^\n]*?)\]\]/gi,"$1 ($2)")
    .replace(/\[\[jumpuri:([^\n]*?)\s*>\s*([^\n]*?)\]\]/gi,"$1 ($2)")
    .replace(/\[pixivimage:(\d+)(?:-\d+)?\]/gi,"\nhttps://www.pixiv.net/artworks/$1\n")
    .replace(/\[uploadedimage:\d+\]/gi,()=>"\n["+tr("Иллюстрация на Pixiv")+"]\n")
    .replace(/\[jump:\d+\]/gi,"").trim();
}
const novelLanguages={ru:"Русский",en:"English",ja:"日本語",zh:"简体中文","zh-Hant":"繁體中文",ko:"한국어",
  fr:"Français",de:"Deutsch",es:"Español",it:"Italiano",pt:"Português",uk:"Українська",pl:"Polski",
  vi:"Tiếng Việt",th:"ไทย",id:"Bahasa Indonesia",ar:"العربية",tr:"Türkçe"};
function normalizedLang(code){
  const key=(code||"").toLowerCase().replace(/_/g,"-");
  if(/^zh-(tw|hk|hant)/.test(key))return "zh-Hant";
  const lang=key.split("-")[0];
  return Object.hasOwn(novelLanguages,lang)?lang:"";
}
const srcLang=$("translateSource"),destLang=$("translateTarget");
for(const [id,name] of Object.entries(novelLanguages)){
  srcLang.add(new Option(name,id));destLang.add(new Option(name,id));
}
let novelView=null;
function resetNovel(){
  novelView?.task?.abort();
  novelView=null;
  $("translatorPane").hidden=true;
  $("frame").classList.remove("reading");
}
function guessLanguage(text){
  if(/[\u3041-\u309f\u30a1-\u30ff]/u.test(text))return "ja";
  if(/[\uac00-\ud7af]/u.test(text))return "ko";
  if(/\p{Script=Han}/u.test(text))return "zh";
  if(/\p{Script=Cyrillic}/u.test(text))return "ru";
  return "en";
}
// Images remain in place when the user switches between translation and original.
function layOutNovel(body,r,data,signal){
  const blocks=[],figures=[],refs=new Set();
  const append=text=>{
    const clean=plainNovel(text);
    if(!clean)return;
    const node=el("div","readingPassage",clean);
    blocks.push({node,text:clean});body.append(node);
  };
  let at=0;
  for(const match of data.content.matchAll(/\[(uploadedimage|pixivimage):([1-9]\d{0,19}(?:-\d{1,5})?)\]/gi)){
    append(data.content.slice(at,match.index));at=match.index+match[0].length;
    const ref=match[2],linked=match[1].toLowerCase()==="pixivimage";
    const figure=el("figure","novelFigure"),slot=el("div","",tr("Загрузка…"));
    figure.setAttribute("aria-busy","true");figure.append(slot);
    if(linked){
      refs.add(ref);
      const link=el("a","",tr("Открыть на Pixiv"));
      link.href="https://www.pixiv.net/artworks/"+ref.split("-")[0];
      link.target="_blank";link.rel="noopener noreferrer";figure.append(link);
    }
    figures.push({figure,slot,ref,linked});body.append(figure);
  }
  append(data.content.slice(at));
  if(figures.length)loadNovelFigures(r,data,figures,[...refs],signal);
  return blocks;
}
async function loadNovelFigures(r,data,figures,refs,signal){
  const fetched=new Map(),lookup=new Map(),queue=[];
  const views=new Map(figures.map(f=>[f.figure,f]));
  let active=0,refQueue=Promise.resolve(),next=0;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      observer.unobserve(entry.target);
      queue.push(views.get(entry.target));
    }
    pump();
  },{root:$("frame"),rootMargin:"450px"});
  for(const {figure} of figures)observer.observe(figure);
  signal.addEventListener("abort",()=>{observer.disconnect();queue.length=0;fetched.clear();},{once:true});
  function referenced(ref){
    if(!lookup.has(ref)){
      const start=Math.floor(refs.indexOf(ref)/30)*30;
      const keys=refs.slice(start,start+30);
      const batch=refQueue.then(async()=>{
        if(signal.aborted||mediaCooldown>Date.now())return {};
        await interruptibleWait(Math.max(0,next-Date.now()),signal);
        next=Date.now()+1050;
        const result=await requestPixiv(account,"insert_illusts",0,10,r.workId,{refs:keys,signal});
        return result.images;
      }).catch(e=>{if(e.message==="rate")mediaCooldown=Date.now()+300000;return {};});
      refQueue=batch;
      for(const key of keys)lookup.set(key,batch.then(images=>images?.[key]));
    }
    return lookup.get(ref);
  }
  async function fetchPicture(info){
    const urls=[...new Set([info?.normal,info?.original].map(u=>mediaAddress(u)).filter(Boolean))];
    for(const src of urls){
      if(signal.aborted)break;
      try{
        if(!fetched.has(src))fetched.set(src,mediaForView(src,signal,"image").then(blob=>{
          if(signal.aborted)throw Error("closed");
          return urlFor(blob);
        }));
        return await fetched.get(src);
      }catch{}
    }
    throw Error("unavailable");
  }
  async function draw({figure,slot,ref,linked},reveal=false){
    try{
      const info=linked?await referenced(ref):data.images?.[ref];
      if(signal.aborted)return;
      if(!reveal&&info?.restricted&&$("hideCovers").checked){
        slot.replaceChildren(btn(tr("Показать эту работу"),"",()=>draw({figure,slot,ref,linked},true)));
        return;
      }
      const src=await fetchPicture(info);
      if(signal.aborted)return;
      const img=el("img");img.alt=tr("Иллюстрация на Pixiv");img.decoding="async";
      img.onerror=()=>{slot.textContent=tr("Работа недоступна");};
      img.onclick=()=>img.classList.toggle("expanded");
      img.src=src;slot.replaceChildren(img);
    }catch{if(!signal.aborted)slot.textContent=tr("Работа недоступна");}
    finally{figure.removeAttribute("aria-busy");}
  }
  function pump(){
    while(queue.length&&active<3&&!signal.aborted){
      active++;draw(queue.shift()).finally(()=>{active--;pump();});
    }
  }
}
async function showNovel(r,signal){
  const data=await getNovel(r,signal);
  if(signal.aborted)return;
  const text=plainNovel(data.content);
  if(!text)throw Error("shape");
  const article=el("article","novelText");
  article.tabIndex=0;
  if(r.series)article.append(el("small","",r.series));
  const body=el("div","novelBody");
  const blocks=layOutNovel(body,r,data,signal);
  body.dir="auto";
  article.append(el("h2","",workTitle(r)),body);
  $("frame").classList.add("reading");$("frame").replaceChildren(article);$("frame").scrollTop=0;
  delete $("loadText").dataset.busy;$("loadText").textContent="";
  const detected=normalizedLang(data.language)||normalizedLang(r.language);
  const view=novelView={text,body,blocks,detected:detected||guessLanguage(text),task:null};
  body.lang=view.detected;
  srcLang.value="auto";
  destLang.value=normalizedLang(preference("translationTarget",""))||uiLanguage;
  $("autoTranslate").checked=preference("autoTranslate","false")==="true";
  $("translatorPane").hidden=false;
  $("translationStatus").textContent="";
  if(!blocks.length){$("translatorPane").hidden=true;return;}
  const supported=!!globalThis.Translator?.create;
  $("translateOnce").disabled=$("autoTranslate").disabled=srcLang.disabled=destLang.disabled=!supported;
  labelButton("translateOnce",tr("Перевести"),"globe");
  if(!detected&&globalThis.browser?.i18n?.detectLanguage){
    try{
      const answer=await browser.i18n.detectLanguage(text.slice(0,6000));
      if(signal.aborted||novelView!==view)return;
      if(answer.isReliable&&!view.task)view.detected=normalizedLang(answer.languages[0]?.language)||view.detected;
    }catch{}
  }
  if(novelView!==view)return;
  srcLang.options[0].textContent=tr("Авто")+" · "+novelLanguages[view.detected];
  if(!supported){
    $("translationStatus").textContent=tr("Локальный перевод недоступен. Откройте расширение в браузере с поддержкой Translator API.");
    return;
  }
  if($("autoTranslate").checked&&!view.task)translateNovel();
}
// Split at paragraph or sentence boundaries and never split a surrogate pair.
function* novelChunks(text){
  let offset=0;
  while(offset<text.length){
    let end=Math.min(offset+1200,text.length);
    if(end<text.length){
      const part=text.slice(offset,end);
      let cut=part.lastIndexOf("\n");
      if(cut<300)cut=Math.max(...["。","！","？",". "," "].map(s=>part.lastIndexOf(s)));
      if(cut>300)end=offset+cut+1;
      if(/[\ud800-\udbff]/.test(text[end-1]))end--;
    }
    yield text.slice(offset,end);
    offset=end;
  }
}
function originalNovel(){
  if(!novelView)return;
  const v=novelView;
  v.task?.abort();v.task=null;
  for(const block of v.blocks)block.node.textContent=block.text;
  v.body.lang=v.detected;
  $("translationStatus").textContent="";
  labelButton("translateOnce",tr("Перевести"),"globe");
}
async function translateNovel(){
  const view=novelView;
  if(!view||!globalThis.Translator?.create)return;
  originalNovel();
  const sourceLanguage=srcLang.value==="auto"?view.detected:srcLang.value,targetLanguage=destLang.value;
  const status=$("translationStatus");
  if(sourceLanguage===targetLanguage){status.textContent=tr("Языки совпадают. Показан оригинал.");return;}
  const task=view.task=new AbortController(),signal=task.signal;
  const options={sourceLanguage,targetLanguage};
  let model;
  status.textContent=tr("Подготовка перевода…");
  labelButton("translateOnce",tr("Отменить перевод"),"x");
  try{
    if(await Translator.availability(options)==="unavailable")throw Error("unsupported");
    if(signal.aborted)return;
    model=await Translator.create({...options,signal,monitor:monitor=>{
      monitor.addEventListener("downloadprogress",e=>{
        if(!signal.aborted)status.textContent=tr("Загрузка модели")+" · "+Math.round(e.loaded*100)+"%";
      });
    }});
    if(signal.aborted)return;
    view.body.lang=targetLanguage;
    let done=0;
    const total=view.blocks.reduce((n,b)=>n+b.text.length,0);
    for(const block of view.blocks){
      let translated="";
      for(const chunk of novelChunks(block.text)){
        const trim=chunk.trim();
        const value=trim?await model.translate(trim,{signal}):"";
        if(signal.aborted)return;
        if(trim&&(!value||!value.trim()))throw Error("empty");
        translated+=trim?chunk.slice(0,chunk.indexOf(trim))+value+chunk.slice(chunk.indexOf(trim)+trim.length):chunk;
        done+=chunk.length;
        status.textContent=tr("Перевод")+" · "+Math.floor(100*done/total)+"%";
      }
      block.node.textContent=translated;
    }
    labelButton("translateOnce",tr("Показать оригинал"),"book");
    status.textContent=tr("Переведено на устройстве");
  }catch(e){
    if(signal.aborted)return;
    originalNovel();
    status.textContent=e.name==="NotAllowedError"?tr("Для загрузки модели нажмите «Перевести»."):
      e.message==="unsupported"||e.name==="NotSupportedError"?tr("Эта языковая пара недоступна в браузере."):
      tr("Не удалось перевести текст. Проверьте языки и повторите попытку.");
  }finally{model?.destroy?.();}
}
$("translateOnce").onclick=()=>novelView?.task?originalNovel():translateNovel();
$("autoTranslate").onchange=e=>{
  remember("autoTranslate",e.target.checked);
  if(e.target.checked)translateNovel();else originalNovel();
};
destLang.onchange=srcLang.onchange=e=>{
  if(e.target===destLang)remember("translationTarget",destLang.value);
  if(novelView?.task||$("autoTranslate").checked)translateNovel();else originalNovel();
};
