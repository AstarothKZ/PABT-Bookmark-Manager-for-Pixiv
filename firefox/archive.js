"use strict";
// Store already compressed files without recompressing. Only the directory and
// the current work stay in memory. Emit ZIP64 offsets/counts when necessary.
const zipCrcTable=Uint32Array.from({length:256},(_,value)=>{
  let x=value;
  for(let n=0;n<8;n++)x=(x>>>1)^((x&1)?0xedb88320:0);
  return x;
});
async function fileCRC(blob,signal){
  let crc=-1;
  for(let pos=0;pos<blob.size;pos+=1048576){
    if(signal.aborted)throw Error("pause");
    const bytes=new Uint8Array(await blob.slice(pos,pos+1048576).arrayBuffer());
    for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^zipCrcTable[(crc^bytes[i])&255];
  }
  return (crc^-1)>>>0;
}
function zipRecord(size){
  const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);
  let p=0;
  return {bytes,u16(x){v.setUint16(p,x,true);p+=2;},u32(x){v.setUint32(p,x,true);p+=4;},
    u64(x){v.setBigUint64(p,BigInt(x),true);p+=8;}};
}
// The queue in IndexedDB is the resume source. OPFS is disposable output.
// All live archives and per-owner sweeps hold the same transfer lock.
function archivePrefix(){return collectionKind+"-"+account+"-";}
async function sweepArchives(legacy=false,remove=true){
  if(!navigator.storage?.getDirectory)return 0;
  let dir;
  try{dir=await (await navigator.storage.getDirectory()).getDirectoryHandle("pabt-queue");}
  catch(e){if(["NotFoundError","SecurityError","NotAllowedError","NotSupportedError"].includes(e.name))return 0;throw e;}
  const uuid="[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
  const format=new RegExp("^"+(legacy?"":archivePrefix()+"(?:"+uuid+"-)?")+uuid+"\\.part$");
  let bytes=0;
  for await(const [name,file] of dir.entries()){
    if(file.kind!=="file"||!format.test(name))continue;
    try{
      bytes+=Math.max(1,(await file.getFile()).size);
      if(remove)await dir.removeEntry(name);
    }catch(e){if(e.name!=="NotFoundError")throw e;}
  }
  return bytes;
}
async function startArchive(signal,task=null){
  let tmp,file,stream,offset=0,closed=false;
  const prefix=typeof account!=="undefined"&&account?archivePrefix():"";
  const tempName=prefix+(task?.id?task.id+"-":"")+crypto.randomUUID()+".part";
  try{
    tmp=await (await navigator.storage.getDirectory()).getDirectoryHandle("pabt-queue",{create:true});
    file=await tmp.getFileHandle(tempName,{create:true});
    stream=await file.createWritable();
  }catch(e){
    if(file)try{await tmp.removeEntry(tempName);}catch{}
    if(!["SecurityError","NotAllowedError","NotSupportedError","TypeError"].includes(e.name))throw e;
    // Some profiles deny OPFS (including local file previews). Keep references
    // to browser-managed Blobs; never assemble a single array of all bytes.
    tmp=null;
    const slices=[];
    stream={write:blob=>{slices.push(blob);},close(){},abort(){slices.length=0;}};
    file={getFile:()=>new Blob(slices)};
  }
  const index=[],encoder=new TextEncoder(),limit=0xffffffff;
  const now=new Date(),date=(now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
  const time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1;
  // Group tiny files and directory records into bounded writes. Offsets
  // count staged bytes as well as bytes already flushed to the stream.
  let pending=[],buffered=0;
  async function flush(){
    if(!pending.length)return;
    if(signal.aborted)throw Error("pause");
    await stream.write(pending.length===1?pending[0]:new Blob(pending));
    pending=[];buffered=0;
  }
  async function push(blob){
    if(signal.aborted)throw Error("pause");
    pending.push(blob);buffered+=blob.size;offset+=blob.size;
    if(buffered>=2097152||pending.length>=128)await flush();
  }
  function common(h,entry,version){
    h.u16(version);h.u16(0x800);h.u16(0);h.u16(time);h.u16(date);
    h.u32(entry.crc);h.u32(entry.size);h.u32(entry.size);h.u16(entry.name.length);
  }
  async function add(path,blob){
    const name=encoder.encode(path);
    if(blob.size>=limit||name.length>=65535||path.split("/").some(part=>!part||part===".."||part==="."))throw Error("disk");
    const entry={name,offset,size:blob.size,crc:await fileCRC(blob,signal)};
    const h=zipRecord(30);
    h.u32(0x04034b50);common(h,entry,20);h.u16(0);
    await push(new Blob([h.bytes,name,blob]));
    index.push(entry);
  }
  async function finish(){
    const count=index.length,start=offset;
    let parts=[];
    for(const entry of index){
      const large=entry.offset>=limit,h=zipRecord(46);
      h.u32(0x02014b50);h.u16(45);common(h,entry,large?45:20);
      h.u16(large?12:0);h.u16(0);h.u16(0);h.u16(0);h.u32(0);h.u32(large?limit:entry.offset);
      parts.push(h.bytes,entry.name);
      if(large){
        const extra=zipRecord(12);extra.u16(1);extra.u16(8);extra.u64(entry.offset);
        parts.push(extra.bytes);
      }
      if(parts.length>=2048){await push(new Blob(parts));parts=[];}
    }
    if(parts.length)await push(new Blob(parts));
    const length=offset-start;
    if(count>=65535||start>=limit||length>=limit){
      const end=zipRecord(56),loc=zipRecord(20);
      end.u32(0x06064b50);end.u64(44);end.u16(45);end.u16(45);end.u32(0);end.u32(0);
      end.u64(count);end.u64(count);end.u64(length);end.u64(start);
      loc.u32(0x07064b50);loc.u32(0);loc.u64(offset);loc.u32(1);
      await push(new Blob([end.bytes,loc.bytes]));
    }
    const e=zipRecord(22);
    e.u32(0x06054b50);e.u16(0);e.u16(0);e.u16(Math.min(count,65535));e.u16(Math.min(count,65535));
    e.u32(Math.min(length,limit));e.u32(Math.min(start,limit));e.u16(0);
    await push(new Blob([e.bytes]));
    await flush();await stream.close();closed=true;
    const saved=await file.getFile();
    if(saved.size!==offset)throw Error("disk");
    return saved.slice(0,saved.size,"application/zip");
  }
  async function cleanup(){
    pending=[];index.length=0;
    if(!closed)try{await stream.abort();}catch{}
    if(tmp)try{await tmp.removeEntry(tempName);}catch{}
  }
  return {add,finish,cleanup};
}
