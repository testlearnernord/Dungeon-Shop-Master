import {hqBatchOneProfile,hqBatchIdentityOffset} from "./hqHeroPortraitBatchOne.ts";
import type {HqAnatomicalAsset,HqAnatomicalPortrait,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type V3=readonly [number,number,number];
type Fit=ReturnType<typeof fitHqAnatomicalHead>;
export const HQ_CONTRAST_PORTRAIT=41 as const;
export const HQ_FEMALE_CONTRAST_PORTRAIT=37 as const;
export function hqAnatomicalSourcePortrait(portrait:HqAnatomicalPortrait):26|29{
  const batch=hqBatchOneProfile(portrait);
  if(batch)return batch.body==="female"?26:29;
  return portrait===29||portrait===HQ_CONTRAST_PORTRAIT?29:26;
}
/** H042 uses the same licensed topology and expression source as H030, not
 * a newly sourced sculpt. Complexion and geometric identity are independent. */
export function hqContrastAnatomicalAsset(base:HqAnatomicalAsset,portrait:HqAnatomicalPortrait):HqAnatomicalAsset{
  if(portrait===base.portrait)return base;
  const batch=hqBatchOneProfile(portrait);
  if(batch){if(base.body!==batch.body||base.portrait!==hqAnatomicalSourcePortrait(portrait))throw Error("Wrong production identity source");return {...base,portrait,skin:batch.skin,iris:batch.iris};}
  if(portrait===HQ_FEMALE_CONTRAST_PORTRAIT&&base.portrait===26&&base.body==="female")return {...base,portrait,skin:[112,73,53],iris:[76,48,31]};
  if(portrait!==HQ_CONTRAST_PORTRAIT||base.portrait!==29||base.body!=="male")throw Error("Unsupported anatomical identity source");
  return {...base,portrait,skin:[221,170,135],iris:[107,135,150]};
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const band=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*(1-smooth(c,d,x));
export interface HqFaceShape {readonly lipVolume:number;readonly lipWidth:number;readonly lipDepth:number;readonly mouthSetback:number;readonly jawWidth:number;readonly chinDepth:number;readonly noseWidth:number;readonly noseBridge:number;readonly cheekVolume:number;}
export const HQ_NEUTRAL_FACE_SHAPE:HqFaceShape=Object.freeze({lipVolume:0,lipWidth:0,lipDepth:0,mouthSetback:0,jawWidth:0,chinDepth:0,noseWidth:0,noseBridge:0,cheekVolume:0});
export const HQ_CONTRAST_FACE_SHAPE:HqFaceShape=Object.freeze({lipVolume:-.50,lipWidth:-.08,lipDepth:-.22,mouthSetback:-.25,jawWidth:-.20,chinDepth:.12,noseWidth:-.38,noseBridge:.11,cheekVolume:-.06});
/** Source-space artist controls for the audited male topology. Masks are
 * compact and exclude the collar, scalp, eyelids and interior teeth. They
 * are identity controls, not rules inferred from complexion or ancestry. */
export function hqFaceShapeOffset(v:V3,s:HqFaceShape):V3{
  const [x,y,z]=v,ax=Math.abs(x);
  // Broad, overlapping smooth fields reshape the entire oral projection,
  // not just the lip rim. The separate chin and bridge retain definition.
  // The actual source collar ends at y=7.24862. Never deform that boundary.
  const protectedCollar=smooth(7.25,7.36,y);
  const muzzle=band(y,7.23,7.72,8.04,8.50)*(1-smooth(.20,.80,ax))*smooth(.68,1.42,z);
  const lip=band(y,7.64,7.88,8.05,8.25)*(1-smooth(.20,.52,ax))*smooth(1.29,1.66,z);
  const jaw=band(y,7.26,7.70,8.20,8.57)*smooth(.18,.50,ax)*smooth(.15,1.05,z);
  const chin=band(y,7.30,7.55,7.70,7.91)*(1-smooth(.16,.47,ax))*smooth(.78,1.45,z);
  const nose=band(y,8.03,8.18,8.39,8.56)*(1-smooth(.10,.34,ax))*smooth(1.24,1.59,z);
  const bridge=band(y,8.22,8.37,8.49,8.60)*(1-smooth(.07,.22,ax))*smooth(1.30,1.55,z);
  const cheek=band(y,7.87,8.11,8.33,8.57)*band(ax,.23,.40,.56,.82)*smooth(.72,1.43,z);
  return [protectedCollar*x*(s.lipWidth*lip+s.jawWidth*jaw+s.noseWidth*nose),
    protectedCollar*(y-7.99)*s.lipVolume*lip,
    protectedCollar*(s.mouthSetback*muzzle+Math.max(0,z-1.42)*s.lipDepth*lip+s.chinDepth*chin+s.noseBridge*bridge+s.cheekVolume*cheek)];
}
/** Measure actual fitted vertex changes, not requested slider values.
 * Positive setbacks/insets mean reduced projection/width. The regions are
 * fixed by the licensed source coordinates, not by complexion. */
export function hqIdentityRegionChanges(source:readonly number[],before:readonly number[],after:readonly number[]){
  let mouthSetback=0,mouthSamples=0,jawInset=0,jawSamples=0,noseInset=0,noseSamples=0;
  let collarDisplacement=0,lipCompression=0,lipSamples=0;
  for(let i=0;i<source.length;i+=3){
    const [x,y,z]=source.slice(i,i+3),ax=Math.abs(x);
    if(y>=7.88&&y<=8.06&&ax<.20&&z>1.55){mouthSetback+=before[i+2]-after[i+2];mouthSamples++;}
    if(y>=7.87&&y<=8.09&&Math.abs(y-7.99)>.035&&ax<.20&&z>1.55){lipCompression+=(before[i+1]-after[i+1])*Math.sign(y-7.99);lipSamples++;}
    if(y>=7.70&&y<=8.10&&ax>.42&&z>.9){jawInset+=Math.abs(before[i])-Math.abs(after[i]);jawSamples++;}
    if(y>=8.17&&y<=8.39&&ax>.12&&ax<.25&&z>1.48){noseInset+=Math.abs(before[i])-Math.abs(after[i]);noseSamples++;}
    if(y<=7.25)collarDisplacement=Math.max(collarDisplacement,Math.hypot(after[i]-before[i],after[i+1]-before[i+1],after[i+2]-before[i+2]));
  }
  return {mouthSetback:mouthSetback/Math.max(1,mouthSamples),mouthSamples,lipCompression:lipCompression/Math.max(1,lipSamples),lipSamples,jawInset:jawInset/Math.max(1,jawSamples),jawSamples,noseInset:noseInset/Math.max(1,noseSamples),noseSamples,collarDisplacement};
}

/** Portrait recovery: one direct source-space profile field replaces the
 * rejected stacked projection/contour stages. Tip, dorsum and alae have
 * different signed corrections. Do not select by complexion. */
export function hqNasalRecoveryOffset(v:V3):V3{
  const [x,y,z]=v,ax=Math.abs(x);
  const tip=band(y,8.10,8.20,8.25,8.43)*(1-smooth(.09,.30,ax))*smooth(.9,1.52,z);
  const upper=band(y,8.25,8.38,8.48,8.65)*(1-smooth(.07,.30,ax))*smooth(.9,1.52,z);
  const wing=band(y,8.10,8.20,8.30,8.48)*smooth(.035,.12,ax)*(1-smooth(.23,.45,ax))*smooth(.9,1.52,z);
  return [-x*.12*wing,0,.025*tip-.06*upper];
}
/** Sample actual fitted midline envelope, not just requested displacement.
 * The maximum must lie at the tip, not on the rejected swollen dorsum.
 * Source bins identify the same anatomical landmarks across all fits. */
export function hqNasalProfile(source:readonly number[],positions:readonly number[]){
  const heights=[8.15,8.20,8.25,8.30,8.35,8.40,8.45,8.50,8.55];
  const samples=heights.map(y=>{
    let max=-Infinity,count=0;
    for(let i=0;i<source.length;i+=3)if(Math.abs(source[i])<.10&&Math.abs(source[i+1]-y)<.025){
      max=Math.max(max,positions[i+2]);count++;
    }
    return {y,z:count?max:0,count};
  });
  const peak=samples.reduce((a,b)=>a.z>=b.z?a:b);
  return {samples,peakY:peak.y,tipToDorsum:samples[2].z-samples[5].z,
    dorsumToRoot:samples[5].z-samples[8].z,
    descending:samples.slice(2).every((p,i)=>i===0||p.z<samples[i+1].z+1e-10)};
}
function recoveryChanges(source:readonly number[],before:readonly number[],after:readonly number[]){
  let wingInset=0,wingSamples=0,protectedDisplacement=0,verticalDisplacement=0;
  for(let i=0;i<source.length;i+=3){
    const [x,y,z]=source.slice(i,i+3),ax=Math.abs(x),dx=after[i]-before[i],dy=after[i+1]-before[i+1],dz=after[i+2]-before[i+2];
    if(ax>=.12&&ax<=.25&&z>1.48&&y>=8.17&&y<=8.35){wingInset-=Math.sign(x)*dx;wingSamples++;}
    verticalDisplacement=Math.max(verticalDisplacement,Math.abs(dy));
    if(y<=8.10||y>=8.65||ax>=.45||z<=.9)protectedDisplacement=Math.max(protectedDisplacement,Math.hypot(dx,dy,dz));
  }
  return {wingInset:wingInset/Math.max(1,wingSamples),wingSamples,protectedDisplacement,verticalDisplacement};
}
/** H038's individual source-space sculpt, independent of complexion.
 * Leaner cheeks and jaw, preserved oral setback and a defined chin.
 * The female source collar ends at Y 5.64877; eyes and scalp stay fixed. */
export function hqFemaleIdentityOffset(v:V3):V3{
  const [x,y,z]=v,ax=Math.abs(x),collar=smooth(5.65,5.83,y);
  const jaw=band(y,5.75,6.03,6.35,6.65)*smooth(.18,.5,ax)*smooth(.3,1.05,z);
  const cheek=band(y,6.23,6.42,6.68,6.86)*band(ax,.20,.38,.55,.80)*smooth(.65,1.2,z);
  const lip=band(y,6.15,6.26,6.36,6.45)*(1-smooth(.22,.40,ax))*smooth(1.20,1.45,z);
  const nose=band(y,6.40,6.49,6.64,6.78)*(1-smooth(.10,.34,ax))*smooth(1.05,1.40,z);
  const chin=band(y,5.80,5.97,6.10,6.23)*(1-smooth(.15,.43,ax))*smooth(.8,1.25,z);
  const muzzle=band(y,6.08,6.24,6.39,6.59)*(1-smooth(.22,.65,ax))*smooth(.8,1.40,z);
  return [collar*x*(-.12*jaw-.085*cheek+.12*nose+.05*lip),collar*.15*(y-6.31)*lip,collar*(-.08*muzzle-.045*cheek+.04*chin-.025*nose)];
}
function femaleIdentityChanges(source:readonly number[],before:readonly number[],after:readonly number[]){
  let cheek=0,lip=0,jaw=0,chin=0,cheekSamples=0,lipSamples=0,jawSamples=0,chinSamples=0,protectedDisplacement=0;
  for(let i=0;i<source.length;i+=3){
    const [x,y,z]=source.slice(i,i+3),ax=Math.abs(x),dx=after[i]-before[i],dy=after[i+1]-before[i+1],dz=after[i+2]-before[i+2];
    if(y>=6.42&&y<=6.68&&ax>=.38&&ax<=.55&&z>=1.10){cheek+=dz;cheekSamples++;}
    if(y>=6.26&&y<=6.36&&ax<.20&&z>1.40){lip+=dz;lipSamples++;}
    if(y>=5.97&&y<=6.10&&ax<.15&&z>1.20){chin+=dz;chinSamples++;}
    if(y>=6.03&&y<=6.35&&ax>.42&&z>.9){jaw+=Math.sign(x)*dx;jawSamples++;}
    if(y<=5.65||y>=6.86||z<=.3)protectedDisplacement=Math.max(protectedDisplacement,Math.hypot(dx,dy,dz));
  }
  return {cheekProjection:cheek/Math.max(1,cheekSamples),lipProjection:lip/Math.max(1,lipSamples),jawExpansion:jaw/Math.max(1,jawSamples),chinProjection:chin/Math.max(1,chinSamples),chinSamples,cheekSamples,lipSamples,jawSamples,protectedDisplacement};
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
  const neutral={basePortrait:base,profile,femaleContrast:{strength:0,...femaleIdentityChanges(asset.positions,fit.positions,fit.positions)},strength:0,maxDisplacement:0,minAreaRatio:1,minNormalDot:1,regions:hqIdentityRegionChanges(asset.positions,fit.positions,fit.positions),nasalRecovery:{strength:0,minAreaRatio:1,minNormalDot:1,...recoveryChanges(asset.positions,fit.positions,fit.positions),profile:hqNasalProfile(asset.positions,fit.positions)}};
  const batch=hqBatchOneProfile(asset.portrait);
  if(batch){
    const source=asset.positions,scale=fit.frame.scale,eye=asset.eyes[0].center;
    for(const strength of [1,.85,.7,.55,.4,.25,.125]){
      const warp=(p:V3):V3=>{const d=hqBatchIdentityOffset(p,eye,batch);return [d[0]*scale[0]*strength,d[1]*scale[1]*strength,d[2]*scale[2]*strength];};
      const apply=(positions:number[],delta?:number[])=>{
        const q=positions.slice();
        for(let i=0;i<source.length;i+=3){
          if(fit.neckBlend[i/3]<.999)continue;
          const d=warp([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
          for(let k=0;k<3;k++)q[i+k]+=d[k];
        }
        return q;
      };
      const positions=apply(fit.positions),blink=apply(fit.blink,asset.blink),smile=apply(fit.smile,asset.smile),open=apply(fit.open,asset.open);
      const guards=[[fit.positions,positions],[fit.blink,blink],[fit.smile,smile],[fit.open,open]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const minAreaRatio=Math.min(...guards.map(g=>g.minAreaRatio)),minNormalDot=Math.min(...guards.map(g=>g.minNormalDot));
      let maxDisplacement=0;
      for(let i=0;i<positions.length;i+=3)maxDisplacement=Math.max(maxDisplacement,Math.hypot(positions[i]-fit.positions[i],positions[i+1]-fit.positions[i+1],positions[i+2]-fit.positions[i+2]));
      if(minAreaRatio<.35||minNormalDot<.45||maxDisplacement<.0004)continue;
      const mapSource=(p:V3):V3=>{const q=fit.mapSource(p),d=warp(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
      const colors=fit.colors.slice();
      // Restrained authored complexion details: never touch collar or teeth.
      // Vertex pigment is intentionally provisional until visual comparison.
      for(let i=0;i<source.length;i+=3){
        if(fit.neckBlend[i/3]<.999)continue;
        const x=source[i],dy=source[i+1]-eye[1],dz=source[i+2]-eye[2],ax=Math.abs(x);
        const cheek=band(ax,.23,.33,.57,.72)*band(dy,-.61,-.48,-.22,-.13)*smooth(.05,.24,dz);
        const crease=(batch.age??0)*cheek*.13*Math.pow(Math.max(0,Math.cos((dy+.52+ax*.30)*92)),8);
        const mark=batch.mark==="freckles"?cheek*.12*Math.pow(Math.max(0,Math.sin(x*173+dy*91)*Math.sin(dy*143)),10):batch.mark?cheek*.65*Math.exp(-Math.pow((dy+.38+(ax-.40)*.65)/.025,2))*(x>0?1:0):0;
        for(let k=0;k<3;k++)colors[i/3*4+k]*=(1-crease)*(batch.mark==="light"?1+mark*.40:1-mark*.68);
      }
      return {...fit,positions,blink,smile,open,colors,mapSource,identity:{...neutral,strength,maxDisplacement,minAreaRatio,minNormalDot}};
    }
    throw Error("Production identity failed geometry safety: "+asset.portrait);
  }
  if(asset.portrait===HQ_FEMALE_CONTRAST_PORTRAIT){
    const source=asset.positions,scale=fit.frame.scale;
    for(const strength of [1,.85,.7,.55]){
      const warp=(p:V3):V3=>{const d=hqFemaleIdentityOffset(p);return [d[0]*scale[0]*strength,d[1]*scale[1]*strength,d[2]*scale[2]*strength];};
      const apply=(positions:number[],delta?:number[])=>{
        const q=positions.slice();
        for(let i=0;i<source.length;i+=3){
          const d=warp([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
          for(let k=0;k<3;k++)q[i+k]+=d[k];
        }
        return q;
      };
      const positions=apply(fit.positions),blink=apply(fit.blink,asset.blink),smile=apply(fit.smile,asset.smile),open=apply(fit.open,asset.open);
      const guards=[[fit.positions,positions],[fit.blink,blink],[fit.smile,smile],[fit.open,open]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const minAreaRatio=Math.min(...guards.map(g=>g.minAreaRatio)),minNormalDot=Math.min(...guards.map(g=>g.minNormalDot));
      const femaleContrast=femaleIdentityChanges(source,fit.positions,positions);
      let maxDisplacement=0;
      for(let i=0;i<positions.length;i+=3)maxDisplacement=Math.max(maxDisplacement,Math.hypot(positions[i]-fit.positions[i],positions[i+1]-fit.positions[i+1],positions[i+2]-fit.positions[i+2]));
      if(minAreaRatio<.35||minNormalDot<.45||maxDisplacement<.0025||femaleContrast.protectedDisplacement>1e-10||
        femaleContrast.cheekSamples<10||femaleContrast.lipSamples<20||femaleContrast.jawSamples<10||
        femaleContrast.cheekProjection>-.0008||femaleContrast.lipProjection>-.0015||femaleContrast.chinProjection<.0005||femaleContrast.chinSamples<10||femaleContrast.jawExpansion>-.0008)continue;
      const mapSource=(p:V3):V3=>{const q=fit.mapSource(p),d=warp(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
      return {...fit,positions,blink,smile,open,mapSource,identity:{...neutral,strength,maxDisplacement,minAreaRatio,minNormalDot,femaleContrast:{...femaleContrast,strength}}};
    }
    throw Error("H038 independent female identity failed geometry safety");
  }
  if(asset.portrait!==HQ_CONTRAST_PORTRAIT)return {...fit,identity:neutral};
  const source=asset.positions,scale=fit.frame.scale;
  for(const strength of [1,.85,.7,.65,.6,.55,.5]){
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
    const regions=hqIdentityRegionChanges(source,fit.positions,positions);
    // Reject a technically safe but visually negligible fallback, as in Pass 1.
    if(minAreaRatio<.35||minNormalDot<.45||maxDisplacement<.0055||regions.mouthSetback<.005||regions.lipCompression<.00035||regions.jawInset<.0015||regions.noseInset<.0006||regions.collarDisplacement>1e-10)continue;
    // The fitted boundary and eye spheres remain fixed. Dental and groom
    // points use the same local map; morph anchors use the deformed arrays.
    const mapSource=(p:V3):V3=>{const q=fit.mapSource(p),d=warp(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
    // Freeze the accepted lower face. Select a single direct nasal field,
    // with an explicit silhouette gate instead of the former stacked warps.
    for(const recoveryStrength of [1,.95,.9,.85]){
      const sculpt=(p:V3):V3=>{const d=hqNasalRecoveryOffset(p);return [d[0]*scale[0]*recoveryStrength,d[1]*scale[1]*recoveryStrength,d[2]*scale[2]*recoveryStrength];};
      const applyRecovery=(p:number[],delta?:number[])=>{
        const q=p.slice();
        for(let i=0;i<source.length;i+=3){
          const d=sculpt([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
          for(let k=0;k<3;k++)q[i+k]+=d[k];
        }
        return q;
      };
      const cp=applyRecovery(positions),cb=applyRecovery(blink,asset.blink),cs=applyRecovery(smile,asset.smile),co=applyRecovery(open,asset.open);
      const local=[[positions,cp],[blink,cb],[smile,cs],[open,co]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const full=[[fit.positions,cp],[fit.blink,cb],[fit.smile,cs],[fit.open,co]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const area=Math.min(...local.map(g=>g.minAreaRatio)),normal=Math.min(...local.map(g=>g.minNormalDot));
      const fullArea=Math.min(...full.map(g=>g.minAreaRatio)),fullNormal=Math.min(...full.map(g=>g.minNormalDot));
      const measured=hqIdentityRegionChanges(source,fit.positions,cp),recovery=recoveryChanges(source,positions,cp);
      const silhouette=hqNasalProfile(source,cp);
      if(area<.35||normal<.45||fullArea<.35||fullNormal<.45||recovery.wingSamples<70||recovery.wingInset<.0007||
        silhouette.samples.some(p=>p.count<5)||silhouette.peakY<8.15||silhouette.peakY>8.30||silhouette.tipToDorsum<.035*scale[2]||silhouette.dorsumToRoot<.035*scale[2]||!silhouette.descending||
        recovery.protectedDisplacement>1e-10||recovery.verticalDisplacement>1e-10||measured.collarDisplacement>1e-10||
        Math.abs(measured.mouthSetback-regions.mouthSetback)>1e-10||Math.abs(measured.lipCompression-regions.lipCompression)>1e-10||
        Math.abs(measured.jawInset-regions.jawInset)>1e-10||measured.noseInset+1e-10<regions.noseInset)continue;
      let totalMax=0;
      for(let i=0;i<cp.length;i+=3)totalMax=Math.max(totalMax,Math.hypot(cp[i]-fit.positions[i],cp[i+1]-fit.positions[i+1],cp[i+2]-fit.positions[i+2]));
      const recoveryMap=(p:V3):V3=>{const q=mapSource(p),d=sculpt(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
      return {...fit,positions:cp,blink:cb,smile:cs,open:co,mapSource:recoveryMap,identity:{...neutral,strength,maxDisplacement:totalMax,minAreaRatio:fullArea,minNormalDot:fullNormal,regions:measured,
        nasalRecovery:{...recovery,strength:recoveryStrength,minAreaRatio:area,minNormalDot:normal,profile:silhouette}}};
    }
    throw Error("H042 nasal recovery failed silhouette or geometry safety");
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
