import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {hqIdentityHeadFrame} from "./hqHeroIdentityProfile.ts";

type V3=readonly [number,number,number];
export type HqAnatomicalPortrait=26|29;
export const HQ_ANATOMICAL_PILOTS={26:"female",29:"male"} as const;
export function isHqAnatomicalPilot(portrait:number,body:HqHeroBody):portrait is HqAnatomicalPortrait{
  return (portrait===26&&body==="female")||(portrait===29&&body==="male");
}
export interface HqAnatomicalAsset{
  readonly version:1;readonly portrait:HqAnatomicalPortrait;readonly body:HqHeroBody;
  readonly skin:V3;readonly iris:V3;
  readonly source:{readonly repository:string;readonly license:string;readonly meshBlob:string};
  readonly positions:number[];readonly indices:number[];readonly blink:number[];readonly smile:number[];readonly open:number[];
  readonly eyes:readonly {readonly center:V3;readonly radius:number}[];
}
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
const triple=(v:unknown):v is V3=>Array.isArray(v)&&v.length===3&&v.every(finite);
export function parseHqAnatomicalAsset(value:unknown,portrait:HqAnatomicalPortrait,body:HqHeroBody):HqAnatomicalAsset{
  const a=value as Partial<HqAnatomicalAsset>|null;
  if(!a||a.version!==1||a.portrait!==portrait||a.body!==body||!isHqAnatomicalPilot(portrait,body)||
    a.source?.license!=="CC0-1.0"||!triple(a.skin)||!triple(a.iris)||
    ![...a.skin,...a.iris].every(n=>n>=0&&n<=255)||
    !Array.isArray(a.positions)||a.positions.length%3||a.positions.length<9000||a.positions.length>30000||!a.positions.every(finite)||
    !Array.isArray(a.indices)||a.indices.length%3||a.indices.length<9000||a.indices.length>90000||
    !a.indices.every(n=>Number.isInteger(n)&&n>=0&&n<a.positions!.length/3)||
    ![a.blink,a.smile,a.open].every(d=>Array.isArray(d)&&d.length===a.positions!.length&&d.every(finite)&&d.some(n=>Math.abs(n)>1e-6))||
    !Array.isArray(a.eyes)||a.eyes.length!==2||!a.eyes.every(e=>triple(e.center)&&finite(e.radius)&&e.radius>.05&&e.radius<.4))
    throw Error("Invalid anatomical pilot asset");
  return a as HqAnatomicalAsset;
}
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function bounds(p:ArrayLike<number>,select:(i:number)=>boolean=()=>true){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let count=0;
  for(let i=0;i<p.length;i+=3){if(!select(i))continue;count++;for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[i+k]);max[k]=Math.max(max[k],p[i+k]);}}
  if(!count)throw Error("Empty anatomical fit region");
  return {min,max,count};
}
export function hqAnatomicalBodyIndices(body:HqHeroBody,positions:ArrayLike<number>,indices:ArrayLike<number>){
  const keep:number[]=[],cut=HQ_HEAD_NECK_Y[body];
  let removed=0;
  for(let i=0;i<indices.length;i+=3){
    const tri=[indices[i],indices[i+1],indices[i+2]];
    if(tri.some(n=>!Number.isInteger(n)||n<0||n*3+2>=positions.length))throw Error("Invalid body triangle");
    if(tri.every(n=>positions[n*3+1]>=cut)){removed++;continue;}
    keep.push(...tri);
  }
  if(!removed||!keep.length)throw Error("Could not isolate original head surface");
  return {indices:keep,removed};
}
/** Authored head data remains in its source coordinates. Fit from upper skull
 * extents, preserve the actual face topology and align the lower collar with
 * the existing neck. No dependency on an additional skeleton or animation set. */
export function fitHqAnatomicalHead(asset:HqAnatomicalAsset,source:ArrayLike<number>,oral?:HqOralAsset){
  const f=hqIdentityHeadFrame(asset.body,source),p=asset.positions;
  const full=bounds(p),h=full.max[1]-full.min[1],top=full.max[1],low=full.min[1];
  const skull=bounds(p,i=>p[i+1]>=low+h*.67&&p[i+1]<=low+h*.91);
  const oldHeight=f.top-f.bottom;
  const sx=f.width/(skull.max[0]-skull.min[0]),sy=(oldHeight+.012)/h,sz=f.depth/(skull.max[2]-skull.min[2]);
  if(![sx,sy,sz].every(n=>finite(n)&&n>0&&n<1))throw Error("Invalid anatomical scale");
  const cx=(skull.min[0]+skull.max[0])/2,cz=(skull.min[2]+skull.max[2])/2;
  const bottom=f.bottom-.012;
  const map=(v:V3):V3=>[f.x+(v[0]-cx)*sx,f.top+(v[1]-top)*sy,f.z+(v[2]-cz)*sz];
  const lower=bounds(p,i=>p[i+1]<low+h*.08);
  const neck=bounds(source,i=>source[i+1]>=f.bottom-.018&&source[i+1]<=f.bottom+.002&&Math.abs(source[i]-f.x)<f.width*.7);
  const nx=(neck.min[0]+neck.max[0])/2,nz=(neck.min[2]+neck.max[2])/2;
  const rx=Math.max(f.width*.17,(neck.max[0]-neck.min[0])*.5),rz=Math.max(f.depth*.17,(neck.max[2]-neck.min[2])*.5);
  const lx=(lower.min[0]+lower.max[0])/2,lz=(lower.min[2]+lower.max[2])/2;
  const lrX=Math.max(.01,(lower.max[0]-lower.min[0])*.5),lrZ=Math.max(.01,(lower.max[2]-lower.min[2])*.5);
  const fitted:number[]=[],colors:number[]=[],neckBlend:number[]=[];
  const eyes=asset.eyes.map(e=>({center:map(e.center),radii:[e.radius*sx,e.radius*sy,e.radius*sz] as V3}));
  const eyeY=(asset.eyes[0].center[1]+asset.eyes[1].center[1])/2;
  const eyeZ=(asset.eyes[0].center[2]+asset.eyes[1].center[2])/2;
  const cavityBounds=oral?{upper:bounds(oral.parts.upper.positions),lower:bounds(oral.parts.lower.positions)}:null;
  for(let i=0;i<p.length;i+=3){
    const v:V3=[p[i],p[i+1],p[i+2]],q=map(v),t=smooth(0,.15,(v[1]-low)/h);
    fitted.push((nx+(v[0]-lx)*rx/lrX)*(1-t)+q[0]*t,q[1],(nz+(v[2]-lz)*rz/lrZ)*(1-t)+q[2]*t);
    neckBlend.push(t);
    // Modest local lip pigment follows real mouth geometry. Eyes, nose and
    // expression are geometry, not painted substitutes for missing anatomy.
    const lip=Math.exp(-(((v[1]-(eyeY-h*.23))/(h*.035))**2)-((v[0]/.31)**4))*smooth(eyeZ,eyeZ+.24,v[2]);
    // The existing anatomical mesh includes the internal oral surface.
    // Pigment it behind the real teeth landmarks, not a circle on the lips.
    const cavity=cavityBounds?oralCavity(cavityBounds,v):0;
    const cheek=Math.exp(-(((Math.abs(v[0])-.39)/.17)**2)-(((v[1]-eyeY+h*.095)/(h*.12))**2))*smooth(eyeZ-.15,eyeZ+.15,v[2]);
    colors.push((1-lip*.06-cheek*.025)*(1-cavity*.86),(1-lip*.27-cheek*.085)*(1-cavity*.95),(1-lip*.23-cheek*.065)*(1-cavity*.93),1);
  }
  const morph=(delta:number[])=>fitted.map((v,i)=>v+delta[i]*[sx,sy,sz][i%3]*neckBlend[Math.floor(i/3)]);
  return {positions:fitted,indices:asset.indices.slice(),colors,neckBlend,eyes,blink:morph(asset.blink),smile:morph(asset.smile),open:morph(asset.open),
    frame:{bottom,top:f.top,scale:[sx,sy,sz],neckCenter:[nx,bottom,nz],neckRadius:[rx,rz]},mapSource:map};
}
/** Separate eyeball surface with iris/pupil at the audited forward pole.
 * Vertex pigment is continuous on a tessellated 3D sphere, not face paint. */
export function buildHqAnatomicalEye(center:V3,radii:V3,iris:V3){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],n=40,m=32;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const theta=i/n*2*Math.PI,phi=j/m*Math.PI,s=Math.sin(phi),z=Math.cos(phi);
    positions.push(center[0]+radii[0]*s*Math.cos(theta),center[1]+radii[1]*s*Math.sin(theta),center[2]+radii[2]*z);
    const pupil=1-smooth(.16,.21,phi),ring=1-smooth(.43,.48,phi);
    const rim=smooth(.34,.43,phi),striations=.88+.12*Math.sin(theta*23+phi*18);
    const rgb=[.85,.81,.76].map((white,k)=>{
      const pigment=Math.pow(iris[k]/255,2.2)*(.72+striations*.28)*(1-rim*.45);
      return (white*(1-ring)+pigment*ring)*(1-pupil)+.008*pupil;
    });
    colors.push(...rgb,1);
    if(i&&j){const a=(j-1)*(n+1)+i-1,b=a+1,c=a+n+1,d=c+1;indices.push(a,c,b,b,c,d);}
  }
  return {positions,colors,indices};
}
export function hqAnatomicalExpression(time:number,smile:number,open:number,auto:boolean){
  const phase=((time%4.7)+4.7)%4.7;
  const blink=auto?Math.max(0,1-Math.abs(phase-4.1)/.115):0;
  return {blink,smile:clamp(smile),open:clamp(open)};
}

export type HqOralPart="upper"|"lower"|"tongue";
interface OralMesh{readonly positions:number[];readonly indices:number[];}
export interface HqOralAsset{readonly version:1;readonly portrait:HqAnatomicalPortrait;readonly source:HqAnatomicalAsset["source"];readonly parts:Readonly<Record<HqOralPart,OralMesh>>;}
export const HQ_ORAL_PARTS=["upper","lower","tongue"] as const;
export function parseHqOralAsset(value:unknown,head:HqAnatomicalAsset):HqOralAsset{
  const a=value as Partial<HqOralAsset>|null;
  if(!a||a.version!==1||a.portrait!==head.portrait||a.source?.meshBlob!==head.source.meshBlob||
     a.source?.license!=="CC0-1.0"||!a.parts)throw Error("Invalid oral asset provenance");
  for(const name of HQ_ORAL_PARTS){
    const p=a.parts[name];
    if(!p||!Array.isArray(p.positions)||p.positions.length<100||p.positions.length>3000||p.positions.length%3||
      !p.positions.every(finite)||!Array.isArray(p.indices)||p.indices.length<100||p.indices.length>10000||p.indices.length%3||
      !p.indices.every(i=>Number.isInteger(i)&&i>=0&&i<p.positions.length/3))throw Error("Invalid oral mesh "+name);
  }
  return a as HqOralAsset;
}
function oralCavity(oral:{upper:ReturnType<typeof bounds>;lower:ReturnType<typeof bounds>},v:V3){
  const u=oral.upper,l=oral.lower;
  const mid=(u.min[1]+l.max[1])*.5;
  const half=Math.max(.10,(u.max[1]-l.min[1])*.5);
  const front=Math.max(u.max[2],l.max[2]);
  return (1-smooth(.22,.38,Math.abs(v[0])))*(1-smooth(half*.78,half*1.35,Math.abs(v[1]-mid)))*
    smooth(front-.75,front-.45,v[2])*(1-smooth(front-.04,front+.075,v[2]));
}
/** Fit the actual upstream oral helper geometry. Lower teeth and tongue
 * follow a bounded jaw displacement measured from the authored open morph.
 * This is a first expression-compatible dental fit, not a complete jaw rig. */
export function fitHqOralParts(head:HqAnatomicalAsset,oral:HqOralAsset,fit:ReturnType<typeof fitHqAnatomicalHead>){
  const upper=bounds(oral.parts.upper.positions),lower=bounds(oral.parts.lower.positions);
  const candidates:number[]=[];
  for(let i=0;i<head.positions.length;i+=3){
    const [x,y,z]=head.positions.slice(i,i+3);
    if(Math.abs(x)<.14&&y>=lower.min[1]-.08&&y<=upper.min[1]+.10&&z>=upper.max[2]-.10&&head.open[i+1]<-.1)candidates.push(i);
  }
  candidates.sort((a,b)=>head.open[a+1]-head.open[b+1]);
  if(!candidates.length)throw Error("Missing authored lower lip movement");
  const sample=candidates.slice(0,12),dy=sample.reduce((s,i)=>s+head.open[i+1],0)/sample.length,
    dz=sample.reduce((s,i)=>s+head.open[i+2],0)/sample.length;
  const parts=HQ_ORAL_PARTS.map(name=>{
    const mesh=oral.parts[name],positions:number[]=[],open:number[]=[],colors:number[]=[];
    for(let i=0;i<mesh.positions.length;i+=3){
      const p:V3=[mesh.positions[i],mesh.positions[i+1],mesh.positions[i+2]],q=fit.mapSource(p);
      const factor=name==="upper"?0:name==="lower"?.85:.58;
      const moved=fit.mapSource([p[0],p[1]+dy*factor,p[2]+dz*factor]);
      positions.push(...q);open.push(...moved);colors.push(1,1,1,1);
    }
    return {name,positions,indices:mesh.indices.slice(),colors,open};
  });
  return {parts,jawTravel:Math.hypot(dy*fit.frame.scale[1],dz*fit.frame.scale[2])};
}
/** Rotate the iris-bearing vertices about the actual eye center, in normalized
 * ellipsoid coordinates so the eyelid/eyeball fit does not change with gaze. */
export function hqEyeGazePositions(positions:readonly number[],center:V3,radii:V3,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return positions.map((v,i)=>{
    const k=i%3,start=i-k;
    if(k===1)return v;
    const x=(positions[start]-center[0])/radii[0],z=(positions[start+2]-center[2])/radii[2];
    return k===0?center[0]+(x*c+z*s)*radii[0]:center[2]+(z*c-x*s)*radii[2];
  });
}
