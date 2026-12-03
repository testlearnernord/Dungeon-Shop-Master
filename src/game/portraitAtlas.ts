/** Calibrated crop of the authored 350px atlas, shared by HTML and canvas.
 * The five rows/columns are spaced about 67px, not evenly across 350px.
 * Center the circle instead of progressively drifting towards the edges. */
export const PORTRAIT_GRID=5;
export const LEGACY_PORTRAIT_COUNT=25;
export const EXPANSION_PORTRAIT_COUNT=64;
export const PORTRAIT_COUNT=LEGACY_PORTRAIT_COUNT+EXPANSION_PORTRAIT_COUNT;
const EXPANSION_GRID=8;
const LEGACY_PATH="assets/hero-portraits.webp";
const EXPANSION_PATH="assets/hero-portraits-expansion.webp";
export type PortraitAtlasPath=typeof LEGACY_PATH|typeof EXPANSION_PATH;
export type PortraitAtlases=Readonly<Record<PortraitAtlasPath,HTMLImageElement>>;
export function portraitAssetPath(index:number):PortraitAtlasPath{
  return Number.isInteger(index)&&index>=LEGACY_PORTRAIT_COUNT&&index<PORTRAIT_COUNT
    ?EXPANSION_PATH:LEGACY_PATH;
}
/** Browser-only shared image loader; each owner repaints on either atlas
 * completing, while the browser caches the immutable source bytes. */
export function loadPortraitAtlases(baseUrl:string,onLoad?:()=>void):PortraitAtlases{
  const images={[LEGACY_PATH]:new Image(),[EXPANSION_PATH]:new Image()};
  for(const path of [LEGACY_PATH,EXPANSION_PATH] as const){
    const image=images[path];
    if(onLoad){
      image.addEventListener("load",onLoad);
      image.addEventListener("error",onLoad);
    }
    image.src=baseUrl+path;
  }
  return images;
}
export function portraitAtlasImage(images:PortraitAtlases,index:number):HTMLImageElement{
  return images[portraitAssetPath(index)];
}
/** Keep the preferred identity during loading. Only an actual failed
 * decode/request permits the legacy crop; never use legacy as filler. */
export function availablePortraitIndex(
  images:Readonly<Record<PortraitAtlasPath,{readonly complete:boolean;readonly naturalWidth:number}>>,
  preferred:number,fallback:number,
):number{
  const image=images[portraitAssetPath(preferred)];
  return image.complete&&image.naturalWidth===0?fallback:preferred;
}
const ATLAS_REFERENCE=350;
const CENTERS_X=[41,108,175,241,308] as const;
const CENTERS_Y=[40,107,175,242,309] as const;
const CROP_SIZE=66;
function slot(index:number):number{
  return ((Math.floor(index)%25)+25)%25;
}
function normalizedFrame(index:number){
  if(portraitAssetPath(index)===EXPANSION_PATH){
    const i=index-LEGACY_PORTRAIT_COUNT;
    return {x:(i%EXPANSION_GRID)/EXPANSION_GRID,
      y:Math.floor(i/EXPANSION_GRID)/EXPANSION_GRID,size:1/EXPANSION_GRID};
  }
  const i=slot(index),col=i%5,row=Math.floor(i/5);
  return {x:(CENTERS_X[col]-CROP_SIZE/2)/ATLAS_REFERENCE,
    y:(CENTERS_Y[row]-CROP_SIZE/2)/ATLAS_REFERENCE,
    size:CROP_SIZE/ATLAS_REFERENCE};
}
export function portraitSourceRect(
  image:{readonly naturalWidth:number;readonly naturalHeight:number},
  index:number,
){
  const f=normalizedFrame(index);
  return {sx:f.x*image.naturalWidth,sy:f.y*image.naturalHeight,
    sw:f.size*image.naturalWidth,sh:f.size*image.naturalHeight};
}
export function portraitCssFrame(index:number){
  const f=normalizedFrame(index);
  const zoom=100/f.size;
  return {backgroundSize:zoom+"% "+zoom+"%",
    backgroundPosition:f.x/(1-f.size)*100+"% "+f.y/(1-f.size)*100+"%"};
}
