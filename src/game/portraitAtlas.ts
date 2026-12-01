/** Calibrated crop of the authored 350px atlas, shared by HTML and canvas.
 * The five rows/columns are spaced about 67px, not evenly across 350px.
 * Center the circle instead of progressively drifting towards the edges. */
export const PORTRAIT_GRID=5;
const ATLAS_REFERENCE=350;
const CENTERS_X=[41,108,175,241,308] as const;
const CENTERS_Y=[40,107,175,242,309] as const;
const CROP_SIZE=66;
function slot(index:number):number{
  return ((Math.floor(index)%25)+25)%25;
}
function normalizedFrame(index:number){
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
