"use strict";
// These response headers describe the signed-in viewer, unlike the user ID
// in a public bookmark list URL. Never return an inferred account from a list.
function pixivUserHeader(response){
  const read=name=>response.headers?.get?.(name)?.trim()||"";
  const first=read("x-user-id"),second=read("x-userid");
  return first&&second&&first!==second?"invalid":first||second;
}
function sessionLabel(id,profile){
  if(id==="0")return "guest";
  if(!/^[1-9][0-9]{0,19}$/.test(id))return "unknown";
  return id===profile?"connected":"different";
}
async function readPixiv(scope, limit, offset, expectedId, artId = null, options = {}) {
  const uid=expectedId;
  if (typeof uid!=="string"||!/^[1-9]\d{0,19}$/.test(uid))return {error:"options"};
  const novels=options.novels===true;
  const detail=novels?["novel","insert_illusts"].includes(scope):["pages", "ugoira_meta"].includes(scope);
  if ((detail ? !/^[1-9]\d{0,19}$/.test(artId) : !["show", "hide"].includes(scope)) || ![10, 30, 100].includes(limit) ||
      !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) return { error: "options" };

  const {signal,tag="",compact=false}=options;
  if(typeof tag!=="string"||tag.length>100||tag&&(detail||!compact))return {error:"options"};
  const path=detail?(novels?"/ajax/novel/"+artId+(scope==="insert_illusts"?"/insert_illusts":""):"/ajax/illust/"+artId+"/"+scope):
    "/ajax/user/"+uid+(novels?"/novels/bookmarks":"/illusts/bookmarks");
  const url=new URL(path,"https://www.pixiv.net");
  if(scope==="insert_illusts"){
    const refs=options.refs;
    if(!Array.isArray(refs)||!refs.length||refs.length>30||refs.some(ref=>!/^[1-9]\d{0,19}(?:-\d{1,5})?$/.test(ref)))return {error:"options"};
    for(const ref of refs)url.searchParams.append("id[]",ref);
  }
  if (!detail) url.search = new URLSearchParams({ tag, offset, limit, rest: scope }).toString();
  const started = performance.now();
  let http = null;
  const finish = details => ({ http, ms: Math.round(performance.now() - started), ...details });
  try {
    const response = await fetch(url.href, {
      method: "GET", credentials: "include", redirect: "manual",
      cache: "no-store", headers: { Accept: "application/json" }, signal
    });
    if (response.type === "opaqueredirect") return finish({ error: "redirect" });
    http = response.status;
    if (http === 429) return finish({ error: "rate" });
    if (http === 401 || http === 403) return finish({ error: "denied" });
    if (!response.ok) return finish({ error: "http" });
    let payload;
    try { payload = await response.json(); }
    catch (e) {
      if (signal?.aborted) throw e;
      return finish({ error: "notJSON" });
    }
    if (payload?.error) return finish({ error: "api" });
    const body = payload?.body;
    const safeImage=value=>typeof value==="string"&&value.length<=2048&&value.startsWith("https://i.pximg.net/")?value:null;
    if(scope==="insert_illusts"){
      const images={};
      for(const ref of options.refs){
        const illust=body?.[ref]?.illust,urls=illust?.images;
        if(!urls||illust.isMasked||illust.isMuted)continue;
        images[ref]={normal:safeImage(urls.medium),original:safeImage(urls.original),restricted:Number(illust.xRestrict)>0};
      }
      return finish({images});
    }
    if(scope==="novel"){
      if(!body||String(body.id)!==String(artId)||typeof body.content!=="string"||!body.content.trim())return finish({error:"shape"});
      const images={};
      for(const [key,value] of Object.entries(body.textEmbeddedImages||{})){
        if(!/^[1-9]\d{0,19}$/.test(key))continue;
        const urls=value?.urls;
        images[key]={normal:safeImage(urls?.["1200x1200"])||safeImage(urls?.["480mw"]),original:safeImage(urls?.original)};
      }
      return finish({images,content:body.content,language:typeof body.language==="string"?body.language.slice(0,20):""});
    }
    if (scope === "pages") {
      if (!Array.isArray(body) || !body.length || body.length > 2000) return finish({ error: "shape" });
      return finish({ pages:body.map(p=>({normal:p?.urls?.regular || p?.urls?.small, original:p?.urls?.original})) });
    }
    if (scope === "ugoira_meta") {
      if (!Array.isArray(body?.frames) || !body.frames.length || body.frames.length>2000)
        return finish({ error:"shape" });
      return finish({ src:body.src,originalSrc:body.originalSrc, frames:body.frames.map(f=>({file:f.file, delay:f.delay})) });
    }
    if (!Array.isArray(body?.works) || body.works.length > 100) return finish({ error: "shape" });

    const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
    const id = value => (typeof value === "string" || Number.isSafeInteger(value)) &&
      /^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : null;
    const integer = value => {
      if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
      return Number.isSafeInteger(value) && value >= 0 ? value : null;
    };
    const code = value => {
      const n = integer(value);
      return n !== null && n <= 99 ? n : null;
    };
    const string = value => typeof value === "string" ? value.slice(0, 300) : "";
    const tags = list => {
      if (!Array.isArray(list) || list.length > 100) return null;
      const names = list.map(t => string(typeof t === "string" ? t : t?.tag));
      return names.every(Boolean) ? names : null;
    };
    // createDate is the original posting time, independent of edits or bookmarking.
    const publication = value => {
      if(typeof value!=="string"||value.length>48)return null;
      const match=/^(\d{4}-\d\d-\d\d)(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?$/.exec(value);
      if(!match||match[1] < "2007-01-01")return null;
      const day=new Date(match[1]);
      if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==match[1])return null;
      const ms=Date.parse(value.length===10 ? value+"T00:00:00" : value.replace(" ","T"));
      return Number.isFinite(ms)?ms:null;
    };
    const map = body.bookmarkTags;
    const mapKind = record(map) ? "object" :
      Array.isArray(map) ? (map.length ? "array" : "emptyArray") : map == null ? "missing" : "invalid";
    // Some lists supply English names alongside public tags. No extra detail calls.
    const labels=new Map();
    const rows = body.works.map(raw => {
      const w = record(raw) ? raw : {};
      const b = w.bookmarkData;
      const bookmarkId = id(b?.id);
      const hasEntry = bookmarkId && record(map) && Object.hasOwn(map, bookmarkId);
      const mine = hasEntry ? tags(map[bookmarkId]) : null;
      const tagStatus = !bookmarkId ? "noId" : hasEntry ? (mine ? (mine.length ? "tagged" : "empty") : "invalid")
        : (mapKind === "object" || mapKind === "emptyArray") ? "noEntry" : "noMap";
      // Batch operations need only the bookmark fields.
      if(compact)return {
        workId:id(w.id),bookmarkId,scope,mine,tagStatus,
        private:typeof b?.private==="boolean"?b.private:null,
        unavailable:!id(w.id)||w.title==="-----"||w.isBookmarkable===false||(novels&&String(w.userId)==="0")
      };
      if(Array.isArray(w.tags)&&w.tags.length<=100)for(const item of w.tags){
        const name=typeof item==="string"?item:item?.tag;
        if(!name||typeof name!=="string"||name.length>160||labels.has(name))continue;
        const en=item?.translation?.en||w.tagTranslation?.[name]?.en||body.tagTranslation?.[name]?.en;
        if(typeof en==="string"&&en.trim()&&en.length<=240&&en!==name)labels.set(name,en.trim());
      }
      return {
        workId: id(w.id), bookmarkId, title: string(w.title), author: string(w.userName), authorId: id(w.userId),
        avatar: typeof w.profileImageUrl==="string"&&w.profileImageUrl.length<=2048&&
          w.profileImageUrl.startsWith("https://i.pximg.net/")?w.profileImageUrl:null,
        ...(novels?{novel:true,language:string(w.language),series:string(w.seriesTitle)}:{}),
        publishedAt: publication(w.createDate),
        ...(!novels?{width:integer(w.width)||null,height:integer(w.height)||null}:{}),
        description:typeof w.description==="string"?w.description.slice(0,6000):typeof w.caption==="string"?w.caption.slice(0,6000):"",
        translatedText:[w.titleCaptionTranslation?.workTitle,w.titleCaptionTranslation?.workCaption].filter(t=>typeof t==="string").join(" ").slice(0,6000),
        kind: novels?null:code(w.illustType), ai: code(w.aiType),
        pages: integer(novels?(w.textCount??w.wordCount):w.pageCount) || null,
        private: typeof b?.private === "boolean" ? b.private : null,
        publicTags: tags(w.tags), mine, tagStatus, scope,
        thumb: typeof w.url === "string" ? w.url.slice(0, 2048) : novels&&typeof w.coverUrl==="string"?w.coverUrl.slice(0,2048):null,
        xRestrict:code(w.xRestrict),masked:w.isMasked===true||w.isMuted===true,
        sensitive: integer(w.xRestrict) !== 0 || w.isMasked === true || w.isMuted === true,
        unavailable: !id(w.id) || w.title === "-----" || w.isBookmarkable === false || (novels&&String(w.userId)==="0")
      };
    });
    // Store only normalized fields used by the local catalog.
    const header=compact?"":pixivUserHeader(response);
    return finish({ total: integer(body.total), mapKind, rows, ...(labels.size?{labels:[...labels]}:{}),
      ...(header?{accountState:sessionLabel(header,uid)}:{}) });
  } catch {
    return finish({ error: signal?.aborted ? "timeout" : "network" });
  }
}
