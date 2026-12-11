import type {HqAnatomicalAsset,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type Fit=ReturnType<typeof fitHqAnatomicalHead>;
export const HQ_EMOTIONS=["happy","sad","angry","surprised","fear","pain","disgust"] as const;
export type HqActiveEmotion=typeof HQ_EMOTIONS[number];
export type HqEmotion="neutral"|HqActiveEmotion;
export const HQ_EXPRESSION_ACTIONS=["innerBrowRaise","outerBrowRaise","browLower","eyeWiden","eyeSquint","cheekRaise","mouthFrown","mouthStretch","lipPress","noseWrinkle","smile","jawOpen"] as const;
type Actions=readonly [number,number,number,number,number,number,number,number,number,number,number,number];
// FACS-inspired artist presets, not a certified FACS measurement system.
// Ten procedural action fields plus the two licensed smile/jaw deltas.
export const HQ_EMOTION_ACTIONS:Readonly<Record<HqActiveEmotion,Actions>>={
  happy:[.15,.12,0,0,.24,.70,0,0,0,0,.72,.08],
  sad:[.85,0,.18,0,.08,0,.80,0,.18,0,0,0],
  angry:[0,0,.95,0,.48,.12,.12,.08,.75,.16,0,.04],
  surprised:[.82,.88,0,.75,0,0,0,0,0,0,0,.74],
  fear:[.75,.48,.38,.63,0,0,.15,.65,0,0,0,.38],
  pain:[.43,0,.72,0,.80,.25,.44,.24,.34,.25,0,.25],
  disgust:[.10,0,.35,0,.35,.15,.35,0,.20,.88,0,.12],
};
export const hqExpressionUnit=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
const smooth=(a:number,b:number,x:number)=>{const t=hqExpressionUnit((x-a)/(b-a));return t*t*(3-2*t);};
const band=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*(1-smooth(c,d,x));
export function hqFaceActionOffset(asset:HqAnatomicalAsset,i:number,w:Actions):[number,number,number]{
  const [x,y,z]=asset.positions.slice(i,i+3),ax=Math.abs(x),ey=(asset.eyes[0].center[1]+asset.eyes[1].center[1])/2,ez=(asset.eyes[0].center[2]+asset.eyes[1].center[2])/2,dy=y-ey,dz=z-ez,sign=Math.sign(x),mouthY=asset.body==="female"?-.63:-.73;
  const front=smooth(-.04,.16,dz),brow=band(dy,.10,.19,.33,.55)*band(ax,.025,.10,.49,.67)*front,inner=brow*(1-smooth(.16,.36,ax)),outer=brow*smooth(.16,.43,ax);
  const cheek=band(dy,-.47,-.32,-.17,-.07)*band(ax,.16,.28,.46,.65)*front;
  const corners=band(dy-mouthY,-.20,-.075,.075,.19)*band(ax,.10,.20,.32,.49)*front;
  const lip=band(dy-mouthY,-.13,-.055,.055,.13)*(1-smooth(.18,.34,ax))*smooth(.08,.22,dz);
  const nose=band(dy,-.48,-.35,-.20,-.10)*band(ax,.05,.12,.24,.36)*front;
  const [ir,or,lower,wide,squint,cheekUp,frown,stretch,press,wrinkle]=w;
  const lid=.48*squint-.31*wide;
  return [-sign*.045*lower*brow+sign*.055*stretch*corners+lid*asset.blink[i],
    .105*ir*inner+.105*or*outer-.095*lower*brow+.065*cheekUp*cheek-.080*frown*corners-(dy-mouthY)*.45*press*lip+.055*wrinkle*nose+lid*asset.blink[i+1],
    .015*lower*brow+.018*cheekUp*cheek-.022*press*lip+.018*wrinkle*nose+lid*asset.blink[i+2]];
}
const cross=(p:number[],i:number,j:number,k:number)=>{
  const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2],u=p[k]-p[i],v=p[k+1]-p[i+1],w=p[k+2]-p[i+2];
  return [y*w-z*v,z*u-x*w,x*v-y*u];
};
/** Check the incremental action field against the existing licensed
 * smile/open baseline at each sampled intensity. The original mouth
 * morph can itself change normals sharply; do not claim new tests prove
 * absolute lip/eye occlusion or eliminate inherited defects. */
export function hqExpressionGeometryQuality(p:number[],q:number[],ids:number[]){
  let area=1,normal=1;
  for(let t=0;t<ids.length;t+=3){
    const i=ids[t]*3,j=ids[t+1]*3,k=ids[t+2]*3;
    if([i,j,k].every(n=>p[n]===q[n]&&p[n+1]===q[n+1]&&p[n+2]===q[n+2]))continue;
    const u=cross(p,i,j,k),v=cross(q,i,j,k),l=Math.hypot(...u),m=Math.hypot(...v);
    if(l<1e-11)continue;
    area=Math.min(area,m/l);normal=Math.min(normal,u.reduce((s,n,i)=>s+n*v[i],0)/Math.max(1e-20,l*m));
  }
  return {area,normal};
}
export function buildHqFacialExpressions(asset:HqAnatomicalAsset,fit:Fit){
  const rest=fit.positions;
  return HQ_EMOTIONS.map(name=>{
    const w=HQ_EMOTION_ACTIONS[name],jaw=w[11],smile=w[10];
    const base=rest.map((v,i)=>v+smile*(fit.smile[i]-v)+jaw*(fit.open[i]-v));
    const offset=new Float64Array(rest.length),ey=asset.eyes[0].center[1];
    let browOffset=0,lidOffset=0,mouthOffset=0;
    for(let i=0;i<asset.positions.length;i+=3){
      // Use the fitted identity map differentially so custom sculpted
      // identities retain their own geometry. The neck and bridge stay fixed.
      const source=asset.positions.slice(i,i+3) as [number,number,number];
      const d=hqFaceActionOffset(asset,i,w);
      if(!d.some(v=>v!==0))continue;
      if(fit.neckBlend[i/3]<.999)continue;
      const before=fit.mapSource(source),after=fit.mapSource([source[0]+d[0],source[1]+d[1],source[2]+d[2]]);
      for(let k=0;k<3;k++)offset[i+k]=after[k]-before[k];
      const amount=Math.hypot(offset[i],offset[i+1],offset[i+2]),dy=source[1]-ey;
      if(dy>.12)browOffset=Math.max(browOffset,amount);
      if(asset.blink[i+1]<-.02)lidOffset=Math.max(lidOffset,amount);
      if(dy<-.4)mouthOffset=Math.max(mouthOffset,amount);
    }
    for(const strength of [1,.85,.7,.55,.4,.25,.18,.125,.08]){
      const positions=base.map((v,i)=>v+strength*offset[i]);
      let minAreaRatio=1,minNormalDot=1;
      for(const intensity of [.25,.5,.75,1]){
        const b=rest.map((v,i)=>v+(base[i]-v)*intensity),p=rest.map((v,i)=>v+(positions[i]-v)*intensity);
        const q=hqExpressionGeometryQuality(b,p,fit.indices);
        minAreaRatio=Math.min(minAreaRatio,q.area);minNormalDot=Math.min(minNormalDot,q.normal);
      }
      if(minAreaRatio<.35||minNormalDot<.45)continue;
      const maxDisplacement=positions.reduce((m,v,i)=>Math.max(m,Math.abs(v-rest[i])),0);
      if(maxDisplacement<.00015||browOffset*strength<.00006)continue;
      return {name,positions,jaw,smile,report:{name,strength,minAreaRatio,minNormalDot,maxDisplacement,browOffset:browOffset*strength,lidOffset:lidOffset*strength,mouthOffset:mouthOffset*strength}};
    }
    throw Error("No safe facial expression candidate: "+name);
  });
}
export type HqEmotionState={name:HqEmotion;weight:number};
export function stepHqEmotion(state:HqEmotionState,requested:HqEmotion,intensity:number,dt:number):HqEmotionState{
  const target=requested==="neutral"?0:hqExpressionUnit(intensity);
  const delta=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0))/.22;
  // Switch through neutral, not additive anger+fear combinations. Only
  // one additional target can be active, even on interrupted transitions.
  if(state.name!==requested&&state.weight>0){
    const weight=Math.max(0,state.weight-delta);
    return {name:weight===0?requested:state.name,weight};
  }
  const weight=state.weight<target?Math.min(target,state.weight+delta):Math.max(target,state.weight-delta);
  return {name:requested,weight};
}
