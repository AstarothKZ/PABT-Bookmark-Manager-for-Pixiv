"use strict";
// Only public search terms are sent to Pixiv for suggestions.
let terms=[];
const synonymGroups=(
"море моря морю морем морях морей морской морская морские приморье океан океанский sea seas ocean oceans seaside seascape marine 海 海辺 海洋 大海 海景 波打ち際\n"+
"пляж побережье берег beach seaside shore coast sand 浜辺 海岸 砂浜 ビーチ 沙滩\n"+
"волна волны wave waves 波 浪 海浪\nвода водный water 水\nрека river 川 河 川辺\nозеро lake 湖\n"+
"гора горы mountain mountains 山 山脈\nпейзаж природа ландшафт landscape scenery nature 風景 自然 景色 风景\nлес forest woods 森 林 森林\n"+
"небо sky skies 空 天空\nоблако облака cloud clouds 雲 云\nзвезда звезды звёздный star stars 星空 星\nлуна moon 月 月夜\nсолнце sun sunny 太陽 阳光\n"+
"рассвет восход dawn sunrise 朝焼け 日の出 朝日\nзакат сумерки sunset dusk 夕日 夕暮れ 夕焼け 黄昏\nночь ночи ночью night nighttime 夜 夜景\n"+
"дождь дождя rainy rain 雨\nснег зима снежный snow winter 雪 冬\nвесна spring 春\nосень autumn fall 秋 紅葉\nлето летний summer 夏\n"+
"цветок цветы flower flowers 花\nсакура cherryblossom 桜 樱花\nкошка кошки кот коты котенок котята cat cats kitten neko 猫 ねこ ネコ 貓\n"+
"собака пес пёс щенок dog dogs puppy 犬 狗\nлиса лисы fox 狐 キツネ\nволк wolf wolves 狼\nптица птицы bird birds 鳥 鸟\nдракон dragon dragons 竜 龍 ドラゴン 龙\n"+
"город города городской city urban town 街 都市 街並み 城市\nулица street 通り 路地\nдом house home 家\nмаяк lighthouse 灯台 灯塔\n"+
"корабль лодка парусник ship boat 船 帆船\nмашина автомобиль car cars 自動車 車\nпоезд train 列車 電車\nнеон neon ネオン\nкосмос galaxy space 宇宙 銀河\n"+
"арт рисунок illustration drawing イラスト 插画\nанимация анимированный animation animated ugoira うごイラ アニメーション 動くイラスト 动图\nманга комикс комиксы manga comic comics 漫画 マンガ コミック\n"+
"портрет portrait 肖像 ポートレート\nдевушка девушки девочка girl girls woman 女の子 少女 女性 女孩\nпарень мальчик мужчина boy boys man 男の子 少年 男性\n"+
"черный black 黒 黑\nбелый white 白\nкрасный red 赤 红\nсиний голубой blue 青 蓝\nзеленый green 緑 绿\n"+
"фэнтези фантазия fantasy ファンタジー 幻想\nмагия magic 魔法\nигра игры game games ゲーム 游戏\nробот robot mecha ロボット メカ\n"+
"оригинал авторское original オリジナル 創作 原创\nфанарт fanart 二次創作 ファンアート\nобои wallpaper wallpapers 壁紙 壁纸\nакварель watercolor 水彩\nаниме anime アニメ\n"+
"книга книги book books 本 読書\nновелла рассказ novel story 小説 小说\nромантика любовь love romance 恋愛 愛 爱\nприключения adventure 冒険 冒险"
).split("\n").map(line=>line.split(" "));
const simpleWord=v=>norm(String(v||"")).replace(/ё/g,"е");
const stems=new Map();
function stemWord(v){
  if(stems.has(v))return stems.get(v);
  let t=v;
  if(/^[а-я]{4,}$/u.test(v))t=v.replace(/(иями|ями|ами|ого|ему|ому|ыми|ими|его|иях|ах|ях|ов|ев|ам|ям|ом|ем|ий|ый|ой|ая|яя|ое|ее|ие|ые|ую|юю|ых|их|ей|ью|ия|ии|ию|а|и|ы|е|о|у|ю|я|ь)$/u,"");
  if(/^[a-z]{5,}$/.test(v))t=v.replace(/ies$/,"y").replace(/(ing|ed|s)$/,"");
  if(t.length<3)t=v;
  if(stems.size<50000)stems.set(v,t);
  return t;
}
let lexicon=new Map(),wordCache=new Map();
function indexWords(){
  lexicon=new Map();wordCache.clear();wordSource++;
  const groups=[...synonymGroups,...userDictionary.split("\n").map(line=>line.split(/[|,;=]/))];
  const base=new Map();
  for(const [index,group] of groups.entries()){
    if(index===synonymGroups.length)for(const [k,v] of lexicon)base.set(k,[...v]);
    const raw=group.map(simpleWord).filter(Boolean);
    const words=[...new Set([...raw,...raw.flatMap(t=>base.get(stemWord(t))||[])])];
    for(const word of words){
      const k=stemWord(word);
      if(!lexicon.has(k))lexicon.set(k,new Set());
      for(const x of words)lexicon.get(k).add(x);
    }
  }
}
function normalText(r){
  const title=workTitle(r);
  return simpleWord([title,title===r.title?"":r.title,r.description,r.translatedText]
    .filter(Boolean).join(" ").replace(/<[^<>]{1,400}>|&[a-z]+;/gi," "));
}
let textIndex=new WeakMap(),textChars=0,wordEpoch=0,wordSource=0,warmEpoch=0;
const tagTokens=new Map();
function searchableText(r){
  const value=textIndex.get(r);
  if(value!==undefined)return value;
  const text=normalText(r);
  if(textChars+text.length<=8*1024*1024){textIndex.set(r,text);textChars+=text.length;}
  return text;
}
// Warm only the enabled local fields in small idle slices, with a bounded text cache.
function warmWords(reset=false){
  if(reset){textIndex=new WeakMap();textChars=0;}
  const token=++warmEpoch;
  if(!isBroad()||rows.length<6000||!window.requestIdleCallback)return;
  const tags=catalogTags.values(),text=$("searchText").checked;
  let index=0,complete=false;
  function step(deadline){
    if(warmEpoch!==token||!isBroad()||document.hidden||running||writing)return;
    const until=performance.now()+6;
    while(deadline.timeRemaining()>1&&performance.now()<until){
      if(!complete){
        const next=tags.next();
        if(next.done){complete=true;continue;}
        if(!tagTokens.has(next.value))tagTokens.set(next.value,makeTagTokens(next.value));
      }else if(text&&index<rows.length&&textChars<8*1024*1024)searchableText(rows[index++]);
      else return;
    }
    requestIdleCallback(step);
  }
  requestIdleCallback(step);
}
function makeTagTokens(tag){
  const raw=simpleWord(tag),aliases=aliasIndex.get(tag)?.keys;
  if(!aliases&&!/[\s\p{P}\p{S}]/u.test(raw))return raw;
  const values=[...new Set([raw,...(aliases||[]).map(simpleWord)])];
  return {values,roots:values.flatMap(v=>v.split(/[\s\p{P}\p{S}]+/u).filter(Boolean).map(stemWord))};
}
function wordTest(query){
  const q=simpleWord(query),variants=new Set([q,...lexicon.get(stemWord(q))||[]]);
  const words=new Set([...variants].map(stemWord));
  // Retain full substrings. Short English aliases must not match unrelated words (sea / season).
  const fragments=[...variants].filter(w=>w===q||w.length>3||/[^\x00-\x7F]/.test(w));
  const split=/[\s\p{P}\p{S}]+/u;
  const contains=s=>fragments.some(w=>s.includes(w));
  const hasRoot=w=>words.has(w);
  const match=token=>typeof token==="string"?hasRoot(stemWord(token))||contains(token):token.roots.some(hasRoot)||token.values.some(contains);
  // A root keeps its first two characters under both supported suffix rules.
  // Avoid splitting long descriptions that cannot contain any of those roots.
  const starts=Array.from(new Set([...words].map(w=>w.slice(0,2))));
  const test=s=>!!q&&(contains(s)||starts.some(v=>s.includes(v))&&s.split(split).some(w=>words.has(stemWord(w))));
  return {match,test,words,fragments};
}
function* scanWord(q){
  const key=simpleWord(q);
  if(wordCache.has(key))return wordCache.get(key);
  const {match,test,words,fragments}=wordTest(q),matches=new Set(),hints=hintCache.get(norm(q)),extra=new Set();
  let visited=0;
  for(const tag of catalogTags){
    if(++visited%128===0)yield;
    let token=tagTokens.get(tag);
    if(!token){token=makeTagTokens(tag);tagTokens.set(tag,token);}
    if(match(token)||hints?.has(tag)){
      matches.add(tag);
      if(typeof token==="string"){if(extra.size<24&&words.has(stemWord(token))&&(token.length>1||/[\u3400-\u9fff]/u.test(token)))extra.add(token);continue;}
      if(extra.size<24&&token.values.some(v=>words.has(stemWord(v)))){
        for(const v of token.values)if(v.length>1||/[\u3400-\u9fff]/u.test(v))extra.add(v);
      }
    }
  }
  for(const v of extra)if(!fragments.includes(v))fragments.push(v);
  const spec={matches,test};
  wordCache.set(key,spec);
  if(wordCache.size>12)wordCache.delete(wordCache.keys().next().value);
  return spec;
}
function broadWord(q){
  const iter=scanWord(q);
  for(;;){const step=iter.next();if(step.done)return step.value;}
}
function matchWordAt(spec,r,i,text){
  const bits=spec.hits??=new Uint8Array(rows.length);
  let flag=bits[i];
  if(!flag)flag=bits[i]=r.tags.some(t=>spec.matches.has(t))?2:1;
  if(flag===2)return true;
  if(!text)return false;
  if(flag===1)flag=bits[i]=spec.test(searchableText(r))?4:3;
  return flag===4;
}
function stopWordScan(){
  wordEpoch++;
  $("query").removeAttribute("aria-busy");
}
async function prepareWord(q,hits){
  const token=++wordEpoch;
  const input=$("query");
  const valid=()=>token===wordEpoch&&isBroad();
  input.setAttribute("aria-busy","true");
  try{
    while(valid()){
      const version=wordSource;
      const iter=scanWord(q);
      let step,until=performance.now()+8;
      do{
        step=iter.next();
        if(!step.done&&performance.now()>=until){
          await yieldSearch();
          if(!valid())return false;
          if(version!==wordSource)break;
          until=performance.now()+8;
        }
      }while(!step.done);
      if(version!==wordSource)continue;
      if(hits){
        const text=$("searchText").checked;
        for(let i=0;i<rows.length;i++){
          matchWordAt(step.value,rows[i],i,text);
          if(i%64===0&&performance.now()>=until){
            await yieldSearch();
            if(!valid())return false;
            if(version!==wordSource)break;
            until=performance.now()+8;
          }
        }
      }
      if(version===wordSource)return valid();
    }
    return false;
  }finally{if(wordEpoch===token)input.removeAttribute("aria-busy");}
}
// Scheduler continuations can outrank timers. Regularly let debounce, cancellation
// and queue timers run too, even on a large index with many consecutive yields.
let yieldedSlices=0;
const yieldSearch=()=>globalThis.scheduler?.yield&&++yieldedSlices%4?globalThis.scheduler.yield():sleep(0);
const isBroad=()=>$("searchStyle").value==="near";
function wordOptions(){
  $("broadTools").hidden=!isBroad();
  $("query").maxLength=isBroad()?80:160;
  $("query").placeholder=tr(isBroad()?"Слово или часть тега":"Поиск тегов");
}
function setWords(list=[]){
  terms=isBroad()?list.map(t=>({...t})):[];
  wordOptions();
}
let searchRevision=0;
function applySearchPreferences(){
  if(!isBroad()){terms=[];searchRevision++;}
  closeSuggestions();hideWords();$("query").value="";
  wordOptions();warmWords();
  if(!$("collection").hidden)filter();
}
function loadSearchPreferences(){
  $("searchStyle").value=preference("searchStyle","exact")==="near"?"near":"exact";
  $("searchText").checked=preference("searchText","false")==="true";
  applySearchPreferences();
}
$("searchStyle").onchange=()=>{
  remember("searchStyle",$("searchStyle").value);
  applySearchPreferences();
};
$("searchText").onchange=()=>{
  remember("searchText",$("searchText").checked);warmWords();
  if(!$("collection").hidden)filter();
};
window.addEventListener("storage",e=>{
  if(["pabt.searchStyle","pabt.searchText",null].includes(e.key))loadSearchPreferences();
});
async function addTerm(text,neg=false){
  const q=text.trim().slice(0,80);
  if(!q)return;
  clearTimeout(localHintTimer);
  if(rows.length>=6000||catalogTags.size>=6000){
    closeSuggestions();
    if(!await prepareWord(q,true))return;
  }
  terms=terms.filter(t=>norm(t.q)!==norm(q));
  terms.push({q,neg});
  $("query").value="";filter();
}
function broadSuggestion(q){
  const box=$("addWordRow");box.replaceChildren();box.hidden=!q||!isBroad();
  if(box.hidden)return null;
  const word=broadWord(q);
  const main=btn("≈ "+$("query").value.trim(),"wordQuery",()=>addTerm($("query").value));
  box.append(main,el("small","",tr("Тегов")+" · "+fmt(tagPool.reduce((n,t)=>n+word.matches.has(t.tag),0))),
    btn("+","add",()=>addTerm($("query").value),tr("Включить")),btn("−","sub",()=>addTerm($("query").value,true),tr("Исключить")));
  return word;
}
function drawTerms(active){
  hideWords();
  for(const term of terms){
    const b=btn((term.neg?"− ":"+ ")+"≈ "+term.q,term.neg?"minus pill wordChip":"plus pill wordChip",()=>{
      terms=terms.filter(t=>t!==term);filter();
    });
    b.append(icon("x"));active.append(b);
    b.onpointerenter=b.onfocus=()=>{
      hideWords();
      wordOpen=setTimeout(()=>{if(b.isConnected)showWords(term,b);},300);
    };
    b.onpointerleave=b.onblur=delayWords;
    b.setAttribute("aria-description",tr("Снять условие · ")+term.q);
    b.setAttribute("aria-controls","wordBox");
  }
}
let wordClose,wordOpen;
function hideWords(){clearTimeout(wordOpen);clearTimeout(wordClose);$("wordBox").hidden=true;}
function delayWords(){clearTimeout(wordOpen);clearTimeout(wordClose);wordClose=setTimeout(hideWords,180);}
function showWords(term,b){
  clearTimeout(wordClose);
  const box=$("wordBox"),list=$("wordList"),{matches}=broadWord(term.q);
  const found=tagPool.filter(t=>matches.has(t.tag));
  list.replaceChildren(el("small","",tr("Похожие теги")+" · "+fmt(found.length)));
  if(!found.length)list.append(el("small","",tr("Нет совпадений по тегам")));
  let start=0;
  function more(){
    const part=found.slice(start,start+80);
    for(const {tag,n} of part){
      const line=el("div","row wordResult"),label=el("span","",tag);
      const alt=aliasIndex.get(tag)?.label;
      if(alt&&norm(tag)!==norm(alt))label.append(el("small","","  "+alt));
      line.append(label,el("small","",fmt(n)));list.append(line);
    }
    start+=part.length;
    if(start<found.length)list.append(btn(tr("Ещё"),"link",e=>{e.currentTarget.remove();more();}));
  }
  more();box.hidden=false;list.scrollTop=0;
  const rect=b.getBoundingClientRect();
  box.style.left=bound(rect.left,8,Math.max(8,innerWidth-box.offsetWidth-12))+"px";
  box.style.top=(rect.bottom+box.offsetHeight+12<innerHeight?rect.bottom+5:Math.max(5,rect.top-box.offsetHeight-5))+"px";
}
$("wordBox").onpointerenter=()=>clearTimeout(wordClose);
$("wordBox").onpointerleave=delayWords;
window.addEventListener("scroll",hideWords,{passive:true});
window.addEventListener("resize",hideWords);
document.addEventListener("keydown",e=>{if(e.key==="Escape")hideWords();});

loadSearchPreferences();
