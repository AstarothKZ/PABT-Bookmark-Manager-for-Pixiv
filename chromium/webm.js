"use strict";
// Ugoira frame delays are not constant. Store one individually decodable VP8
// frame per image and write its exact delay in milliseconds. No real-time recording.
function webNumber(x,n=0){
  if(!n){n=1;while(x>=256**n)n++;}
  const bytes=new Uint8Array(n);
  for(let i=n-1;i>=0;i--){bytes[i]=x&255;x=Math.floor(x/256);}
  return bytes;
}
function webElement(id,...parts){
  const data=parts.map(p=>typeof p==="number"?webNumber(p):typeof p==="string"?new TextEncoder().encode(p):p);
  const size=data.reduce((total,x)=>total+(x.size??x.byteLength),0);
  let length=1;
  while(size>=2**(7*length)-1)length++;
  const marker=webNumber(size,length);
  marker[0]|=1<<(8-length);
  return new Blob([webNumber(id),marker,...data]);
}
async function webFrame(canvas){
  const image=await canvas.convertToBlob({type:"image/webp",quality:0.94});
  const data=await image.arrayBuffer(),v=new DataView(data);
  for(let p=12;p+8<=data.byteLength;){
    const len=v.getUint32(p+4,true);
    if(p+8+len>data.byteLength)break;
    if(v.getUint32(p)===0x56503820&&len>10&&!(v.getUint8(p+8)&1))return image.slice(p+8,p+8+len);
    p+=8+len+(len&1);
  }
  throw Error("webm");
}
async function animationWebM(archive,meta,signal,onFrame){
  const frames=await animationFrames(archive,meta.frames,signal);
  const el=webElement,clusters=[],cues=[];
  let width,height,canvas,ctx,t=0,start=0,blocks=[],clusterSize=0;
  function flush(){
    clusters.push({time:start,data:el(0x1f43b675,el(0xe7,start),...blocks)});
    start=t;blocks=[];clusterSize=0;
  }
  for(const [i,frame] of frames.entries()){
    if(signal.aborted)throw Error("pause");
    onFrame(i+1,frames.length);
    const bitmap=await createImageBitmap(frame.blob);
    try{
      if(!canvas){
        width=bitmap.width;height=bitmap.height;
        if(!width||!height||width>16383||height>16383||width*height>36000000)throw Error("webm");
        canvas=new OffscreenCanvas(width,height);
        ctx=canvas.getContext("2d",{alpha:false});
      }
      if(t-start>=5000||clusterSize>=8*1024*1024)flush();
      ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);
      ctx.drawImage(bitmap,0,0,width,height);
      const vp8=await webFrame(canvas);
      const delay=Math.max(1,Math.min(60000,Math.round(Number(meta.frames[i].delay)||frame.delay)));
      const block=el(0xa1,Uint8Array.of(0x81),webNumber(t-start,2),Uint8Array.of(0),vp8);
      blocks.push(el(0xa0,block,el(0x9b,delay)));
      clusterSize+=vp8.size;t+=delay;
    }finally{bitmap.close();frame.blob=null;}
  }
  if(!blocks.length)throw Error("webm");
  flush();
  const ebml=el(0x1a45dfa3,el(0x4286,1),el(0x42f7,1),el(0x42f2,4),el(0x42f3,8),
    el(0x4282,"webm"),el(0x4287,2),el(0x4285,2));
  const duration=new DataView(new ArrayBuffer(8));duration.setFloat64(0,t);
  const info=el(0x1549a966,el(0x2ad7b1,1000000),el(0x4489,duration.buffer),el(0x4d80,"PABT"),el(0x5741,"PABT"));
  const tracks=el(0x1654ae6b,el(0xae,el(0xd7,1),el(0x73c5,1),el(0x83,1),el(0x9c,0),
    el(0x86,"V_VP8"),el(0xe0,el(0xb0,width),el(0xba,height))));
  let offset=info.size+tracks.size;
  for(const cluster of clusters){
    cues.push(el(0xbb,el(0xb3,cluster.time),el(0xb7,el(0xf7,1),el(0xf1,offset))));
    offset+=cluster.data.size;
  }
  const segment=el(0x18538067,info,tracks,...clusters.map(c=>c.data),el(0x1c53bb6b,...cues));
  return new Blob([ebml,segment],{type:"video/webm"});
}
