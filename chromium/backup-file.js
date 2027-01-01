"use strict";
// Ordinary backups remain v2 JSON. Large ones use one indexed file with
// independently readable blocks. Only validated v2 data reaches prepareRestore.
const plainBackupLimit=300*1048576,packedBackupLimit=2*1024*1048576;
const blockLimit=64*1048576,indexLimit=4*1048576,blockCountLimit=40000;
const backupSignature="PABT-BLOCKS-1\n";
const reservedBackupKeys=new Set(["__proto__","prototype","constructor"]);
let backupBusy=false;
Object.assign(faults,{
  backupSize:"Копия слишком большая. Уменьшите состав копии или экспортируйте разделы отдельно.",
  largeLegacy:"JSON больше 300 МиБ. Сохраните коллекцию заново в формате PABT.",
  backupCorrupt:"Копия повреждена или неполная. Выберите другой файл."
});
function checkBackupFile(ok){if(!ok)throw Error("backupCorrupt");}
const backupCRC=blob=>fileCRC(blob,{aborted:false});
function allowBackupSize(ok){if(!ok)throw Error("backupSize");}
async function encodeBackup(data,plainLimit=plainBackupLimit){
  const blocks=[],ordinary=["{"];
  let payloadSize=0,lastYield=performance.now();
  function add(key,items,body){
    const blob=new Blob([body]);
    payloadSize+=blob.size;
    allowBackupSize(blob.size<=blockLimit&&payloadSize<=packedBackupLimit&&blocks.length<blockCountLimit);
    blocks.push({key,items,blob});
    ordinary.push(blob);
  }
  for(const [key,value] of Object.entries(data)){
    if(value===undefined)continue;
    if(blocks.length)ordinary.push(",");
    ordinary.push(JSON.stringify(key)+":");
    if(!Array.isArray(value)){
      add(key,-1,JSON.stringify(value));continue;
    }
    ordinary.push("[");
    let group=[],size=0;
    for(let i=0;i<value.length;i++){
      const text=JSON.stringify(value[i])??"null";
      if(group.length&&(group.length>=2048||size+text.length>1048576)){
        add(key,group.length,group.join(","));ordinary.push(",");
        size=0;group=[];
        if(performance.now()-lastYield>14){await sleep(0);lastYield=performance.now();}
      }
      group.push(text);size+=text.length+1;
    }
    add(key,group.length,group.join(","));ordinary.push("]");
  }
  ordinary.push("}");
  const json=new Blob(ordinary,{type:"application/json"});
  if(json.size<=plainLimit)return {blob:json,extension:".json"};
  const entries=[];
  for(const {key,items,blob} of blocks)entries.push([key,items,blob.size,await backupCRC(blob)]);
  const index=new Blob([JSON.stringify({entries,rows:data.rows.length})]);
  allowBackupSize(index.size<=indexLimit);
  const header=zipRecord(8);
  header.u32(index.size);header.u32(await backupCRC(index));
  const blob=new Blob([backupSignature,header.bytes,index,...blocks.map(b=>b.blob)],{type:"application/octet-stream"});
  allowBackupSize(blob.size<=packedBackupLimit);
  return {blob,extension:".pabt"};
}
async function readBackupFile(file){
  allowBackupSize(file.size<=packedBackupLimit);
  const start=backupSignature.length;
  if(await file.slice(0,start).text()!==backupSignature){
    if(file.size>plainBackupLimit)throw Error("largeLegacy");
    return JSON.parse(await file.text());
  }
  checkBackupFile(file.size>=start+8);
  const header=new DataView(await file.slice(start,start+8).arrayBuffer());
  const n=header.getUint32(0,true);
  checkBackupFile(n>0&&n<=indexLimit&&start+8+n<=file.size);
  const index=file.slice(start+8,start+8+n);
  checkBackupFile(await backupCRC(index)===header.getUint32(4,true));
  const {entries,rows:count}=JSON.parse(await index.text());
  checkBackupFile(Array.isArray(entries)&&entries.length<=blockCountLimit&&Number.isSafeInteger(count)&&count>=0);
  let offset=start+8+n;
  const data=Object.create(null);
  for(const entry of entries){
    checkBackupFile(Array.isArray(entry)&&entry.length===4);
    const [key,items,size,crc]=entry;
    checkBackupFile(typeof key==="string"&&key.length<=48&&!reservedBackupKeys.has(key)&&
      Number.isInteger(items)&&items>=-1&&items<=2048&&Number.isInteger(size)&&size>=0&&size<=blockLimit&&offset+size<=file.size);
    const block=file.slice(offset,offset+size);offset+=size;
    checkBackupFile(await backupCRC(block)===crc);
    const text=await block.text();
    if(items===-1){
      checkBackupFile(!Object.hasOwn(data,key));
      data[key]=JSON.parse(text);
    }else{
      const list=JSON.parse("["+text+"]");
      checkBackupFile(list.length===items);
      if(!Object.hasOwn(data,key))data[key]=[];
      checkBackupFile(Array.isArray(data[key]));
      data[key].push(...list);
    }
  }
  checkBackupFile(offset===file.size&&Array.isArray(data.rows)&&data.rows.length===count&&data.version===2);
  return data;
}
function busyBackup(on){
  backupBusy=on;
  $("readCatalog").disabled=on;
  if(on)$("backupStatus").textContent=tr("Проверяем копию…");
  studioControls();
}
