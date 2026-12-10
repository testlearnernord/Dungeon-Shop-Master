import type {HqAnatomicalAsset,HqAnatomicalPortrait,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type V3=readonly [number,number,number];
type Fit=ReturnType<typeof fitHqAnatomicalHead>;
export const HQ_CONTRAST_PORTRAIT=41 as const;
export function hqAnatomicalSourcePortrait(portrait:HqAnatomicalPortrait):26|29{
  return portrait===HQ_CONTRAST_PORTRAIT?29:portrait;
}
/** H042 uses the same licensed topology and expression source as H030, not
 * a newly sourced sculpt. Complexion and geometric identity are independent. */
export function hqContrastAnatomicalAsset(base:HqAnatomicalAsset,portrait:HqAnatomicalPortrait):HqAnatomicalAsset{
  if(portrait===base.portrait)return base;
  if(portrait!==HQ_CONTRAST_PORTRAIT||base.portrait!==29||base.body!=="male")throw Error("Unsupported anatomical identity source");
  return {...base,portrait,skin:[221,170,135],iris:[107,135,150]};
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const band=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*(1-smooth(c,d,x));
export interface HqFaceShape {readonly lipVolume:number;readonly lipWidth:number;readonly jawWidth:number;readonly chinDepth:number;readonly noseWidth:number;readonly noseBridge:number;readonly cheekVolume:number;}
export const HQ_NEUTRAL_FACE_SHAPE:HqFaceShape=Object.freeze({lipVolume:0,lipWidth:0,jawWidth:0,chinDepth:0,noseWidth:0,noseBridge:0,cheekVolume:0});
export const HQ_CONTRAST_FACE_SHAPE:HqFaceShape=Object.freeze({lipVolume:-.24,lipWidth:-.09,jawWidth:-.13,chinDepth:.07,noseWidth:-.17,noseBridge:.07,cheekVolume:-.045});
/** Source-space artist controls for the audited male topology. Masks are
 * compact and exclude the collar, scalp, eyelids and interior teeth. They
 * are identity controls, not rules inferred from complexion or ancestry. */
export function hqFaceShapeOffset(v:V3,s:HqFaceShape):V3{
  const [x,y,z]=v,ax=Math.abs(x);
  const lip=band(y,7.77,7.91,8.05,8.17)*(1-smooth(.22,.38,ax))*smooth(1.43,1.61,z);
  const jaw=band(y,7.45,7.70,8.10,8.34)*smooth(.32,.54,ax)*smooth(.45,1.05,z);
  const chin=band(y,7.51,7.69,7.79,7.93)*(1-smooth(.18,.40,ax))*smooth(1.05,1.44,z);
  const nose=band(y,8.12,8.21,8.43,8.53)*(1-smooth(.19,.32,ax))*smooth(1.38,1.63,z);
  const cheek=band(y,8.07,8.20,8.36,8.49)*band(ax,.29,.43,.58,.72)*smooth(1.05,1.44,z);
  return [x*(s.lipWidth*lip+s.jawWidth*jaw+s.noseWidth*nose),
    (y-7.99)*s.lipVolume*lip,
    Math.max(0,z-1.42)*s.lipVolume*lip+s.chinDepth*chin+s.noseBridge*nose+s.cheekVolume*cheek];
}
function compareTriangles(a:number[],b:number[],indices:number[]){
  let minAreaRatio=1,minNormalDot=1;
  const cross=(p:number[],i:number,j:number,k:number)=>{
    const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
    const u=p[k]-p[i],v=p[k+1]-p[i+1],w=p[k+2]-p[i+2];
    return [y*w-z*v,z*u-x*w,x*v-y*u];
  };
  for(let t=0;t<indices.length;t+=3){
    const i=indices[t]*3,j=indices[t+1]*3,k=indices[t+2]*3;
    if([i,j,k].every(n=>a[n]===b[n]&&a[n+1]===b[n+1]&&a[n+2]===b[n+2]))continue;
    const u=cross(a,i,j,k),v=cross(b,i,j,k),l=Math.hypot(...u),m=Math.hypot(...v);
    if(l<1e-12)continue;
    minAreaRatio=Math.min(minAreaRatio,m/l);
    minNormalDot=Math.min(minNormalDot,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/Math.max(1e-20,l*m));
  }
  return {minAreaRatio,minNormalDot};
}
export function hqAnatomicalIdentity<T extends Fit>(asset:HqAnatomicalAsset,fit:T){
  const base=hqAnatomicalSourcePortrait(asset.portrait),profile=asset.portrait===HQ_CONTRAST_PORTRAIT?HQ_CONTRAST_FACE_SHAPE:HQ_NEUTRAL_FACE_SHAPE;
  const neutral={basePortrait:base,profile,strength:0,maxDisplacement:0,minAreaRatio:1,minNormalDot:1};
  if(asset.portrait!==HQ_CONTRAST_PORTRAIT)return {...fit,identity:neutral};
  const source=asset.positions,scale=fit.frame.scale;
  for(const strength of [1,.75,.5,.25]){
    const warp=(p:V3):V3=>{const d=hqFaceShapeOffset(p,profile);return [d[0]*scale[0]*strength,d[1]*scale[1]*strength,d[2]*scale[2]*strength];};
    const apply=(positions:number[],delta?:number[])=>{
      const result=positions.slice();
      for(let i=0;i<source.length;i+=3){
        const d=warp([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
        for(let k=0;k<3;k++)result[i+k]+=d[k];
      }
      return result;
    };
    const positions=apply(fit.positions),blink=apply(fit.blink,asset.blink),smile=apply(fit.smile,asset.smile),open=apply(fit.open,asset.open);
    const guards=[[fit.positions,positions],[fit.blink,blink],[fit.smile,smile],[fit.open,open]].map(([a,b])=>compareTriangles(a,b,fit.indices));
    const minAreaRatio=Math.min(...guards.map(g=>g.minAreaRatio)),minNormalDot=Math.min(...guards.map(g=>g.minNormalDot));
    let maxDisplacement=0;
    for(let i=0;i<positions.length;i+=3)maxDisplacement=Math.max(maxDisplacement,Math.hypot(positions[i]-fit.positions[i],positions[i+1]-fit.positions[i+1],positions[i+2]-fit.positions[i+2]));
    if(minAreaRatio<.35||minNormalDot<.45||maxDisplacement<.001)continue;
    // The fitted boundary and eye spheres remain fixed. Dental and groom
    // points use the same local map; morph anchors use the deformed arrays.
    const mapSource=(p:V3):V3=>{const q=fit.mapSource(p),d=warp(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
    return {...fit,positions,blink,smile,open,mapSource,identity:{...neutral,strength,maxDisplacement,minAreaRatio,minNormalDot}};
  }
  throw Error("Contrasting anatomical identity failed geometry safety");
}
/** Continuous model-space pigment and UV coordinates on both surfaces.
 * No baked seam, no texture copied from a portrait and no gameplay state. */
export function hqSkinPigment(p:V3):V3{
  const [x,y,z]=p;
  const broad=Math.sin(x*63+y*43+z*28)*Math.sin(z*51-y*37);
  const fine=Math.sin(x*249+z*123)*Math.sin(y*181-x*99);
  const tone=.955+.024*broad+.012*fine;
  return [tone+.006*broad,tone-.008*broad,tone-.012*broad];
}
export function hqSkinUvs(positions:ArrayLike<number>){
  const uv:number[]=[];
  for(let i=0;i<positions.length;i+=3)uv.push((positions[i]+positions[i+2]*.43)*34,(positions[i+1]+positions[i+2]*.17)*34);
  return uv;
}
export function hqSkinColors(positions:ArrayLike<number>,base?:readonly number[]){
  const colors:number[]=[];
  for(let i=0;i<positions.length;i+=3){
    const rgb=hqSkinPigment([positions[i],positions[i+1],positions[i+2]]);
    for(let k=0;k<3;k++)colors.push(rgb[k]*(base?.[i/3*4+k]??1));
    colors.push(1);
  }
  return colors;
}
/** Original, deterministic tileable tangent-space micro-normal detail.
 * Broad complexion is vertex pigment; this is a subtle pore approximation,
 * not a scanned or portrait-reconstructed texture. */
export const HQ_SKIN_DETAIL_SIZE=64;
export function hqSkinDetailNormalMap(){
  const n=HQ_SKIN_DETAIL_SIZE,heights=new Float64Array(n*n),out=new Uint8Array(n*n*4);
  for(let i=0;i<heights.length;i++){let x=Math.imul(i+1,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);heights[i]=((x^(x>>>16))>>>0)/4294967295;}
  const at=(x:number,y:number)=>heights[((y+n)%n)*n+(x+n)%n];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(at(x-1,y)-at(x+1,y))*.20,dy=(at(x,y-1)-at(x,y+1))*.20,l=Math.hypot(dx,dy,1),i=(y*n+x)*4;
    out[i]=Math.round(127.5*(1+dx/l));out[i+1]=Math.round(127.5*(1+dy/l));out[i+2]=Math.round(127.5*(1+1/l));out[i+3]=255;
  }
  return out;
}
