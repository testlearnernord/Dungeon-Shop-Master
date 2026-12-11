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

/** H042 Pass 3: forward-only nasal projection. The broad, smooth field
 * avoids local pinching at the alar edges and excludes the accepted mouth.
 * Never select this field based on skin color or presumed ancestry. */
export function hqNasalProjection(v:V3):number{
  const [x,y,z]=v;
  return .06*band(y,8.10,8.25,8.45,8.64)*(1-smooth(.07,.30,Math.abs(x)))*smooth(.9,1.52,z);
}
function nasalChanges(source:readonly number[],before:readonly number[],after:readonly number[]){
  let tip=0,bridge=0,tipSamples=0,bridgeSamples=0,protectedDisplacement=0,lateralDisplacement=0;
  for(let i=0;i<source.length;i+=3){
    const [x,y,z]=source.slice(i,i+3),d=after[i+2]-before[i+2];
    if(Math.abs(x)<.10&&z>1.5){
      if(y>=8.19&&y<=8.31){tip+=d;tipSamples++;}
      if(y>=8.38&&y<=8.53){bridge+=d;bridgeSamples++;}
    }
    lateralDisplacement=Math.max(lateralDisplacement,Math.abs(after[i]-before[i]),Math.abs(after[i+1]-before[i+1]));
    if(y<=8.10||y>=8.64||Math.abs(x)>=.30||z<=.9)protectedDisplacement=Math.max(protectedDisplacement,Math.abs(d));
  }
  return {tipProjection:tip/Math.max(1,tipSamples),bridgeProjection:bridge/Math.max(1,bridgeSamples),tipSamples,bridgeSamples,protectedDisplacement,lateralDisplacement};
}
/** H042 Pass 4: independent tip and alar contour correction on the
 * projected nose. Preserve the upper dorsum, eye region and oral silhouette.
 * Broad transitions keep the existing nostril topology intact. */
export function hqNasalContourOffset(v:V3):V3{
  const [x,y,z]=v,ax=Math.abs(x);
  const tip=band(y,8.10,8.19,8.29,8.48)*(1-smooth(.09,.40,ax))*smooth(.9,1.58,z);
  const wing=band(y,8.10,8.20,8.30,8.48)*smooth(.035,.12,ax)*(1-smooth(.23,.45,ax))*smooth(.9,1.52,z);
  return [-x*.08*wing,0,-.04*tip];
}
function nasalContourChanges(source:readonly number[],before:readonly number[],after:readonly number[]){
  let tipSetback=0,bridgeSetback=0,wingInset=0,tipSamples=0,bridgeSamples=0,wingSamples=0,protectedDisplacement=0,verticalDisplacement=0;
  for(let i=0;i<source.length;i+=3){
    const [x,y,z]=source.slice(i,i+3),ax=Math.abs(x),dx=after[i]-before[i],dy=after[i+1]-before[i+1],dz=after[i+2]-before[i+2];
    if(ax<.10&&z>1.5){
      if(y>=8.19&&y<=8.31){tipSetback-=dz;tipSamples++;}
      if(y>=8.38&&y<=8.53){bridgeSetback-=dz;bridgeSamples++;}
    }
    if(ax>=.12&&ax<=.25&&z>1.48&&y>=8.17&&y<=8.35){wingInset-=Math.sign(x)*dx;wingSamples++;}
    verticalDisplacement=Math.max(verticalDisplacement,Math.abs(dy));
    if(y<=8.10||y>=8.48||ax>=.45||z<=.9)protectedDisplacement=Math.max(protectedDisplacement,Math.hypot(dx,dy,dz));
  }
  tipSetback/=Math.max(1,tipSamples);bridgeSetback/=Math.max(1,bridgeSamples);wingInset/=Math.max(1,wingSamples);
  return {tipSetback,bridgeSetback,wingInset,tipSamples,bridgeSamples,wingSamples,relativeDorsumGain:tipSetback-bridgeSetback,protectedDisplacement,verticalDisplacement};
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
  const neutral={basePortrait:base,profile,strength:0,maxDisplacement:0,minAreaRatio:1,minNormalDot:1,regions:hqIdentityRegionChanges(asset.positions,fit.positions,fit.positions),nasal:{strength:0,minAreaRatio:1,minNormalDot:1,...nasalChanges(asset.positions,fit.positions,fit.positions)},nasalContour:{strength:0,minAreaRatio:1,minNormalDot:1,...nasalContourChanges(asset.positions,fit.positions,fit.positions),finalTipProjection:0,finalBridgeProjection:0}};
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
    // Freeze the accepted Pass 2 result before evaluating a separate nasal
    // stage. Never trade its mouth/jaw correction for a stronger nose.
    for(const nasalStrength of [1,.9,.8,.7]){
      const project=(p:V3)=>hqNasalProjection(p)*scale[2]*nasalStrength;
      const applyNose=(p:number[],delta?:number[])=>{
        const q=p.slice();
        for(let i=0;i<source.length;i+=3){
          q[i+2]+=project([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
        }
        return q;
      };
      const np=applyNose(positions),nb=applyNose(blink,asset.blink),ns=applyNose(smile,asset.smile),no=applyNose(open,asset.open);
      const incremental=[[positions,np],[blink,nb],[smile,ns],[open,no]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const cumulative=[[fit.positions,np],[fit.blink,nb],[fit.smile,ns],[fit.open,no]].map(([a,b])=>compareTriangles(a,b,fit.indices));
      const area=Math.min(...incremental.map(g=>g.minAreaRatio)),normal=Math.min(...incremental.map(g=>g.minNormalDot));
      const totalArea=Math.min(...cumulative.map(g=>g.minAreaRatio)),totalNormal=Math.min(...cumulative.map(g=>g.minNormalDot));
      const nasal=nasalChanges(source,positions,np);
      const finalRegions=hqIdentityRegionChanges(source,fit.positions,np);
      if(area<.35||normal<.45||totalArea<.35||totalNormal<.45||nasal.tipSamples<20||nasal.bridgeSamples<15||
        nasal.tipProjection<.002||nasal.bridgeProjection<.002||nasal.protectedDisplacement>1e-10||nasal.lateralDisplacement>1e-10||
        Math.abs(finalRegions.mouthSetback-regions.mouthSetback)>1e-10||Math.abs(finalRegions.lipCompression-regions.lipCompression)>1e-10||
        Math.abs(finalRegions.jawInset-regions.jawInset)>1e-10||Math.abs(finalRegions.noseInset-regions.noseInset)>1e-10)continue;
      // Keep Pass 3's measured projection as an intermediate stage. Sculpt
      // the tip and alae separately; report final geometry rather than
      // confusing intermediate forward displacement with final projection.
      const nasalMap=(p:V3):V3=>{const q=mapSource(p);return [q[0],q[1],q[2]+project(p)];};
      for(const contourStrength of [1,.9,.8,.7]){
        const sculpt=(p:V3):V3=>{const d=hqNasalContourOffset(p);return [d[0]*scale[0]*contourStrength,d[1]*scale[1]*contourStrength,d[2]*scale[2]*contourStrength];};
        const applyContour=(p:number[],delta?:number[])=>{
          const q=p.slice();
          for(let i=0;i<source.length;i+=3){
            const d=sculpt([source[i]+(delta?.[i]??0),source[i+1]+(delta?.[i+1]??0),source[i+2]+(delta?.[i+2]??0)]);
            for(let k=0;k<3;k++)q[i+k]+=d[k];
          }
          return q;
        };
        const cp=applyContour(np),cb=applyContour(nb,asset.blink),cs=applyContour(ns,asset.smile),co=applyContour(no,asset.open);
        const local=[[np,cp],[nb,cb],[ns,cs],[no,co]].map(([a,b])=>compareTriangles(a,b,fit.indices));
        const full=[[fit.positions,cp],[fit.blink,cb],[fit.smile,cs],[fit.open,co]].map(([a,b])=>compareTriangles(a,b,fit.indices));
        const contourArea=Math.min(...local.map(g=>g.minAreaRatio)),contourNormal=Math.min(...local.map(g=>g.minNormalDot));
        const fullArea=Math.min(...full.map(g=>g.minAreaRatio)),fullNormal=Math.min(...full.map(g=>g.minNormalDot));
        const contour=nasalContourChanges(source,np,cp),projected=nasalChanges(source,positions,cp);
        const measured=hqIdentityRegionChanges(source,fit.positions,cp);
        if(contourArea<.35||contourNormal<.45||fullArea<.35||fullNormal<.45||
          contour.tipSamples<20||contour.bridgeSamples<15||contour.wingSamples<70||
          contour.tipSetback<.0012||contour.wingInset<.0004||contour.relativeDorsumGain<.001||
          contour.bridgeSetback>.0005||projected.tipProjection<.0004||projected.bridgeProjection<.002||
          contour.protectedDisplacement>1e-10||contour.verticalDisplacement>1e-10||measured.collarDisplacement>1e-10||
          Math.abs(measured.mouthSetback-regions.mouthSetback)>1e-10||Math.abs(measured.lipCompression-regions.lipCompression)>1e-10||
          Math.abs(measured.jawInset-regions.jawInset)>1e-10||measured.noseInset+1e-10<regions.noseInset)continue;
        let totalMax=0;
        for(let i=0;i<cp.length;i+=3)totalMax=Math.max(totalMax,Math.hypot(cp[i]-fit.positions[i],cp[i+1]-fit.positions[i+1],cp[i+2]-fit.positions[i+2]));
        const contourMap=(p:V3):V3=>{const q=nasalMap(p),d=sculpt(p);return [q[0]+d[0],q[1]+d[1],q[2]+d[2]];};
        return {...fit,positions:cp,blink:cb,smile:cs,open:co,mapSource:contourMap,identity:{...neutral,strength,maxDisplacement:totalMax,minAreaRatio:fullArea,minNormalDot:fullNormal,regions:measured,
          nasal:{...nasal,strength:nasalStrength,minAreaRatio:area,minNormalDot:normal},nasalContour:{...contour,strength:contourStrength,minAreaRatio:contourArea,minNormalDot:contourNormal,finalTipProjection:projected.tipProjection,finalBridgeProjection:projected.bridgeProjection}}};
      }
      throw Error("H042 nasal contour failed independent safety or visibility gates");
    }
    throw Error("H042 nasal projection failed independent safety or visibility gates");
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
