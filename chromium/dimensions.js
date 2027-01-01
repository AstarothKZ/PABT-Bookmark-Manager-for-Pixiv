"use strict";
// The list endpoint gives one pair of dimensions per work, including manga.
const sizeInputs=["widthFrom","widthTo","heightFrom","heightTo"].map($);
const orientationSelect=$("orientation");
const usePixels=()=>!novelMode&&$("showSize").checked;
const knownPixels=r=>Number.isSafeInteger(r.width)&&Number.isSafeInteger(r.height)&&r.width>0&&r.height>0;
let sizeRevision=0,hasOldSizes=false;
function clearPixels(){
  orientationSelect.value="all";
  for(const field of sizeInputs)field.value="";
}
function snapshotPixels(){
  return {revision:sizeRevision,orientation:orientationSelect.value,values:sizeInputs.map(i=>i.value)};
}
function restorePixels(saved){
  if(!usePixels()||saved?.revision!==sizeRevision){clearPixels();return;}
  orientationSelect.value=saved.orientation;
  sizeInputs.forEach((field,i)=>field.value=saved.values[i]);
}
function pixelFilter(){
  if(!usePixels())return {};
  const orientation=orientationSelect.value,missing=orientation==="unknown";
  const values=sizeInputs.map(field=>Number(field.value));
  const [w0,w1,h0,h1]=values;
  const badWidth=w1>0&&w0>w1,badHeight=h1>0&&h0>h1;
  let invalid=false;
  for(const [i,input] of sizeInputs.entries()){
    const bad=!missing&&(!input.validity.valid||!Number.isSafeInteger(values[i]));
    invalid||=bad;
    input.setAttribute("aria-invalid",String(bad||(!missing&&(i<2?badWidth:badHeight))));
  }
  const error=missing?"":invalid?tr("Введите целые числа от 1."):badWidth||badHeight?tr("Значение «От» больше «До»."):"";
  const active=orientation!=="all"||values.some(Boolean)||!!error;
  $("pixelLimits").hidden=missing;
  $("resetPixels").hidden=!active;
  const note=$("pixelNote");
  note.classList.toggle("danger",!!error);
  note.textContent=error||(sizeMissing()&&!hasOldSizes?tr("Pixiv не передал размеры работ."):hasOldSizes?tr("Для загрузки размеров старых работ нужна полная синхронизация."):"");
  note.hidden=!note.textContent;
  if(!active)return {};
  if(error)return {test:()=>false,error};
  if(missing)return {test:r=>!knownPixels(r)};
  return {test:r=>{
    if(!knownPixels(r))return false;
    const {width:w,height:h}=r;
    if(orientation==="wide"&&w<=h||orientation==="tall"&&w>=h||orientation==="square"&&w!==h)return false;
    return w>=w0&&(!w1||w<=w1)&&h>=h0&&(!h1||h<=h1);
  }};
}
function sizePreferenceChanged(){
  $("pixelBox").hidden=!usePixels();paintHealth();
  if(!usePixels()){clearPixels();sizeRevision++;}
  if(!$("collection").hidden&&!novelMode)filter();
}
prefSwitch("showSize",sizePreferenceChanged);
$("pixelBox").hidden=!usePixels();
orientationSelect.onchange=()=>filter();
for(const field of sizeInputs)field.oninput=()=>{
  clearTimeout(debounce);
  debounce=setTimeout(()=>filter(),140);
};
$("resetPixels").onclick=()=>{clearPixels();filter();orientationSelect.focus();};
