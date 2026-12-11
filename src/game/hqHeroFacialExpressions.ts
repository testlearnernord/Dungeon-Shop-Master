import type {HqAnatomicalAsset,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type Fit=ReturnType<typeof fitHqAnatomicalHead>;
export const HQ_EMOTIONS=["happy","sad","angry","surprised","fear","pain","disgust"] as const;
export type HqActiveEmotion=typeof HQ_EMOTIONS[number];
export type HqEmotion="neutral"|HqActiveEmotion;
export const HQ_EXPRESSION_ACTIONS=["innerBrowRaise","outerBrowRaise","browLower","eyeWiden","eyeSquint","cheekRaise","mouthFrown","mouthStretch","lipPress","noseWrinkle","smile","jawOpen"] as const;
export type Actions=readonly [number,number,number,number,number,number,number,number,number,number,number,number];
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
export const HQ_BILATERAL_ACTIONS=HQ_EXPRESSION_ACTIONS.slice(0,10).flatMap((action,index)=>[
  {name:action+"-left",action,index,side:-1 as const},{name:action+"-right",action,index,side:1 as const}
]);
export const HQ_FACE_TARGET_COUNT=3+2*HQ_EMOTIONS.length+HQ_BILATERAL_ACTIONS.length;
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
// A blink must preserve the mouth, brows and cheeks while taking over
// the actual eyelid envelope. Smoothly protect all source eyelid motion.
function buildBlinkMask(asset:HqAnatomicalAsset){
  const n=asset.positions.length/3,active=new Set<number>(),near=new Set<number>();
  for(let i=0;i<n;i++)if(Math.hypot(asset.blink[i*3],asset.blink[i*3+1],asset.blink[i*3+2])>1e-6)active.add(i);
  for(const i of active)near.add(i);
  for(let t=0;t<asset.indices.length;t+=3){
    const tri=asset.indices.slice(t,t+3);if(tri.some(i=>active.has(i)))for(const i of tri)near.add(i);
  }
  const feather=new Set<number>();
  for(let t=0;t<asset.indices.length;t+=3){
    const tri=asset.indices.slice(t,t+3);if(tri.some(i=>near.has(i)))for(const i of tri)feather.add(i);
  }
  // Exactly protect the one-ring of every licensed blink vertex, then
  // feather the next ring. This avoids folds beside near-closed lids.
  return Array.from({length:n},(_,i)=>near.has(i)?0:feather.has(i)?.5:1);
}
function mappedAction(asset:HqAnatomicalAsset,fit:Fit,i:number,w:Actions){
  const source=asset.positions.slice(i,i+3) as [number,number,number],d=hqFaceActionOffset(asset,i,w);
  if(fit.neckBlend[i/3]<.999||!d.some(v=>v!==0))return [0,0,0];
  const before=fit.mapSource(source),after=fit.mapSource([source[0]+d[0],source[1]+d[1],source[2]+d[2]]);
  return after.map((v,k)=>v-before[k]);
}
export function buildHqFacialExpressions(asset:HqAnatomicalAsset,fit:Fit){
  const rest=fit.positions,blinkMask=buildBlinkMask(asset);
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
      // Keep the full expression at open eyes and use a blink-compatible
      // endpoint with the lid region restored during closure.
      const safe=rest.slice(),maskedBase=rest.slice();
      for(let i=0;i<asset.positions.length;i+=3){
        const mask=blinkMask[i/3];
        for(let k=0;k<3;k++){
          safe[i+k]=rest[i+k]+(positions[i+k]-rest[i+k])*mask;
          maskedBase[i+k]=rest[i+k]+(base[i+k]-rest[i+k])*mask;
        }
      }
      let blinkStrength=0,blinkArea=1,blinkNormal=1,blinkPositions=rest.slice();
      // Retain full non-lid expression wherever the sampled incremental
      // geometry permits. At minimum the original closed lid stays safe.
      for(const bs of [1,.85,.7,.55,.4,.25,.125,.0625]){
        const candidate=safe.map((v,i)=>maskedBase[i]+(v-maskedBase[i])*bs);
        let area=1,normal=1;
        for(const blink of [.5,1])for(const amount of [.5,1]){
          const b=rest.map((v,i)=>v+blink*(fit.blink[i]-v)+amount*((1-blink)*(base[i]-v)+blink*(maskedBase[i]-v)));
          const p=rest.map((v,i)=>v+blink*(fit.blink[i]-v)+amount*((1-blink)*(positions[i]-v)+blink*(candidate[i]-v)));
          const q=hqExpressionGeometryQuality(b,p,fit.indices);area=Math.min(area,q.area);normal=Math.min(normal,q.normal);
        }
        if(area>=.35&&normal>=.45){blinkStrength=bs;blinkArea=area;blinkNormal=normal;blinkPositions=candidate;break;}
      }
      // Try the next smaller open-eye field if no checked companion
      // exists. Never mark an untested fallback as geometrically safe.
      if(!blinkStrength)continue;
      return {name,positions,blinkPositions,jaw,smile,report:{name,strength,minAreaRatio,minNormalDot,maxDisplacement,browOffset:browOffset*strength,lidOffset:lidOffset*strength,mouthOffset:mouthOffset*strength,blinkStrength,blinkArea,blinkNormal}};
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

/** Independently address the negative/positive X side in the Lab front
 * view. These are geometric targets, not a second portrait or texture. */
export function buildHqBilateralActions(asset:HqAnatomicalAsset,fit:Fit){
  const rest=fit.positions,blinkMask=buildBlinkMask(asset);
  return HQ_BILATERAL_ACTIONS.map(channel=>{
    const w=Array.from({length:12},(_,i)=>i===channel.index?1:0) as unknown as Actions;
    const offsets=new Float64Array(rest.length),lid=channel.index===3||channel.index===4;
    for(let i=0;i<asset.positions.length;i+=3){
      const mask=smooth(0,.085,asset.positions[i]*channel.side)*(lid?1:blinkMask[i/3]);
      if(!mask)continue;
      const d=mappedAction(asset,fit,i,w);
      for(let k=0;k<3;k++)offsets[i+k]=d[k]*mask;
    }
    for(const strength of [1,.85,.7,.55,.4,.25,.18,.125,.08,.04]){
      const positions=rest.map((v,i)=>v+offsets[i]*strength);
      let area=1,normal=1;
      for(const amount of [.5,1]){
        const p=rest.map((v,i)=>v+offsets[i]*strength*amount),q=hqExpressionGeometryQuality(rest,p,fit.indices);
        area=Math.min(area,q.area);normal=Math.min(normal,q.normal);
      }
      if(area<.35||normal<.45)continue;
      const maxDisplacement=positions.reduce((m,v,i)=>Math.max(m,Math.abs(v-rest[i])),0);
      if(maxDisplacement<.00002)continue;
      return {...channel,lid,positions,report:{name:channel.name,strength,minAreaRatio:area,minNormalDot:normal,maxDisplacement}};
    }
    throw Error("No safe bilateral action: "+channel.name);
  });
}
type Bilateral=ReturnType<typeof buildHqBilateralActions>[number];
/** On a changed slider combination only, verify the sum of the strongest
 * four independent controls. Cap overlap rather than silently permitting
 * arbitrarily many unvalidated additive targets. Blink gates only lid fields.
 * Compare to the inherited manual baseline, not to an imaginary clean rig. */
export function resolveHqActionMix(fit:Pick<Fit,"positions"|"indices"|"smile"|"open"|"blink">,actions:readonly Bilateral[],requested:readonly number[],smile:number,open:number){
  const ranked=actions.map((_,i)=>({i,weight:hqExpressionUnit(requested[i]??0)})).filter(a=>a.weight>0).sort((a,b)=>b.weight-a.weight||a.i-b.i);
  const picked=ranked.slice(0,4),rest=fit.positions;
  if(!picked.length)return {weights:actions.map(()=>0),scale:1,limited:0,minAreaRatio:1,minNormalDot:1};
  const lid=new Float64Array(rest.length),other=new Float64Array(rest.length);
  for(const a of picked){
    const target=actions[a.i],offset=target.lid?lid:other;
    for(let i=0;i<rest.length;i++)offset[i]+=(target.positions[i]-rest[i])*a.weight;
  }
  for(const scale of [1,.85,.7,.55,.4,.25,.125,.0625]){
    let area=1,normal=1;
    for(const blink of [0,.5,1])for(const amount of [.5,1]){
      const base=rest.map((v,i)=>v+smile*(fit.smile[i]-v)+open*(fit.open[i]-v)+blink*(fit.blink[i]-v));
      const p=base.map((v,i)=>v+scale*amount*(other[i]+(1-blink)*lid[i])),q=hqExpressionGeometryQuality(base,p,fit.indices);
      area=Math.min(area,q.area);normal=Math.min(normal,q.normal);
    }
    if(area>=.35&&normal>=.45)return {weights:actions.map((_,i)=>(picked.find(a=>a.i===i)?.weight??0)*scale),scale,limited:ranked.length-picked.length,minAreaRatio:area,minNormalDot:normal};
  }
  return {weights:actions.map(()=>0),scale:0,limited:ranked.length,minAreaRatio:1,minNormalDot:1};
}
/** Sample real source rim vertices. The ellipsoid score and signed lip
 * separation are diagnostics, not a full mesh intersection/occlusion proof. */
export function measureHqFacialClearance(fit:Pick<Fit,"eyes">,p:ArrayLike<number>){
  const lidPaths=[[2278,2275,2271,2265,2213,2214,3263,3261,3259,2230,2233],[67,64,60,54,2,1,1149,1147,1145,19,22]];
  const lids=lidPaths.map((ids,j)=>{
    const eye=fit.eyes[j],r=ids.map(i=>Math.hypot(...[0,1,2].map(k=>(p[i*3+k]-eye.center[k])/eye.radii[k])));
    return {minRadius:Math.min(...r),insideSamples:r.filter(n=>n<.97).length,samples:r.length};
  });
  const pairs=[[521,684],[519,542],[2700,2722]];
  const lipGaps=pairs.map(([upper,lower])=>p[upper*3+1]-p[lower*3+1]);
  return {lids,lipGaps,minLipGap:Math.min(...lipGaps)};
}
