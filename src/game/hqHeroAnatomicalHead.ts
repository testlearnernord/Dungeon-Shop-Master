import {hqBatchOneProfile,HQ_HUMAN_PROFILES,type HqHumanPortrait} from "./hqHeroPortraitBatchOne.ts";
import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {hqIdentityHeadFrame} from "./hqHeroIdentityProfile.ts";

type V3=readonly [number,number,number];
export type HqAnatomicalPortrait=26|29|37|41|HqHumanPortrait;
export const HQ_ANATOMICAL_PILOTS={26:"female",29:"male",37:"female",41:"male",...Object.fromEntries(Object.entries(HQ_HUMAN_PROFILES).map(([id,p])=>[id,p.body])) as Record<HqHumanPortrait,HqHeroBody>} as const;
export function isHqAnatomicalPilot(portrait:number,body:HqHeroBody):portrait is HqAnatomicalPortrait{
  return ((portrait===26||portrait===37)&&body==="female")||((portrait===29||portrait===41)&&body==="male")||hqBatchOneProfile(portrait)?.body===body;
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
export interface HqNeckFitAnchor {readonly positions:ArrayLike<number>;readonly ring:readonly number[];readonly cut:number;}
/** The imported collar is an open topological boundary, not the lowest
 * vertex band (the identity target can move its vertices vertically). */
function authoredCollar(asset:HqAnatomicalAsset){
  const counts=new Map<string,{a:number;b:number;count:number}>();
  for(let i=0;i<asset.indices.length;i+=3)for(let k=0;k<3;k++){
    const a=asset.indices[i+k],b=asset.indices[i+(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b);
    const old=counts.get(key);if(old)old.count++;else counts.set(key,{a,b,count:1});
  }
  const ids=new Set<number>();
  for(const e of counts.values())if(e.count===1){ids.add(e.a);ids.add(e.b);}
  if(ids.size<8)throw Error("Missing authored collar");
  return bounds(asset.positions,i=>ids.has(i/3));
}
export function fitHqAnatomicalHead(asset:HqAnatomicalAsset,source:ArrayLike<number>,oral?:HqOralAsset,anchor?:HqNeckFitAnchor){
  const f=hqIdentityHeadFrame(asset.body,source),p=asset.positions;
  const full=bounds(p),h=full.max[1]-full.min[1],top=full.max[1],low=full.min[1];
  const skull=bounds(p,i=>p[i+1]>=low+h*.67&&p[i+1]<=low+h*.91);
  const oldHeight=f.top-f.bottom;
  const lower=authoredCollar(asset);
  const neck=anchor?bounds(anchor.ring.flatMap(i=>[anchor.positions[i*3],anchor.positions[i*3+1],anchor.positions[i*3+2]])):
    bounds(source,i=>source[i+1]>=f.bottom-.018&&source[i+1]<=f.bottom+.002&&Math.abs(source[i]-f.x)<f.width*.7);
  const nx=(neck.min[0]+neck.max[0])/2,nz=(neck.min[2]+neck.max[2])/2;
  const lx=(lower.min[0]+lower.max[0])/2,lz=(lower.min[2]+lower.max[2])/2,ly=(lower.min[1]+lower.max[1])/2;
  const rx=Math.max(.001,(neck.max[0]-neck.min[0])*.5),rz=Math.max(.001,(neck.max[2]-neck.min[2])*.5);
  // Preserve the authored skull-to-collar relationship. The real clipped
  // neck fixes X/Z; the old upper scalp fixes height, not depth alignment.
  const collarY=anchor?anchor.cut+.009:f.bottom-.012;
  const sx=f.width/(skull.max[0]-skull.min[0]),sy=anchor?(f.top-collarY)/(top-ly):(oldHeight+.012)/h;
  const sz=f.depth/(skull.max[2]-skull.min[2]);
  if(![sx,sy,sz].every(n=>finite(n)&&n>0&&n<1))throw Error("Invalid anatomical scale");
  const cx=(skull.min[0]+skull.max[0])/2,cz=(skull.min[2]+skull.max[2])/2;
  const shiftX=anchor?nx+(cx-lx)*sx-f.x:0,shiftZ=anchor?nz+(cz-lz)*sz-f.z:0;
  const map=(v:V3):V3=>[f.x+shiftX+(v[0]-cx)*sx,f.top+(v[1]-top)*sy,f.z+shiftZ+(v[2]-cz)*sz];
  const bottom=map([lx,low,lz])[1];
  const lrX=Math.max(.01,(lower.max[0]-lower.min[0])*.5),lrZ=Math.max(.01,(lower.max[2]-lower.min[2])*.5);
  const fitted:number[]=[],colors:number[]=[],neckBlend:number[]=[];
  const eyes=asset.eyes.map(e=>({center:map(e.center),radii:[e.radius*sx,e.radius*sy,e.radius*sz] as V3}));
  const eyeY=(asset.eyes[0].center[1]+asset.eyes[1].center[1])/2;
  const eyeZ=(asset.eyes[0].center[2]+asset.eyes[1].center[2])/2;
  const oralMask=oral?hqInteriorOralMask(asset,oral):new Uint8Array(p.length/3);
  for(let i=0;i<p.length;i+=3){
    const v:V3=[p[i],p[i+1],p[i+2]],q=map(v),t=smooth(0,.22,(v[1]-low)/h);
    fitted.push((nx+(v[0]-lx)*rx/lrX)*(1-t)+q[0]*t,q[1],(nz+(v[2]-lz)*rz/lrZ)*(1-t)+q[2]*t);
    neckBlend.push(t);
    // Modest local lip pigment follows real mouth geometry. Eyes, nose and
    // expression are geometry, not painted substitutes for missing anatomy.
    const lip=Math.exp(-(((v[1]-(eyeY-h*.23))/(h*.035))**2)-((v[0]/.31)**4))*smooth(eyeZ,eyeZ+.24,v[2]);
    // Only conservative topology/depth-tested interior vertices receive
    // cavity pigment. No broad mouth-region skin darkening.
    const cavity=oralMask[i/3];
    const cheek=Math.exp(-(((Math.abs(v[0])-.39)/.17)**2)-(((v[1]-eyeY+h*.095)/(h*.12))**2))*smooth(eyeZ-.15,eyeZ+.15,v[2]);
    // H027 owner review: soften external lip/cheek redness only.
    // The independently validated oral cavity mask and H030 stay unchanged.
    const tint=asset.portrait===26?.58:1;
    colors.push((1-tint*(lip*.06+cheek*.025))*(1-cavity*.86),(1-tint*(lip*.27+cheek*.085))*(1-cavity*.95),(1-tint*(lip*.23+cheek*.065))*(1-cavity*.93),1);
  }
  const morph=(delta:number[])=>fitted.map((v,i)=>v+delta[i]*[sx,sy,sz][i%3]*neckBlend[Math.floor(i/3)]);
  return {positions:fitted,indices:asset.indices.slice(),colors,neckBlend,eyes,blink:morph(asset.blink),smile:morph(asset.smile),open:morph(asset.open),
    frame:{bottom,top:f.top,scale:[sx,sy,sz],neckCenter:[nx,collarY,nz],neckRadius:[rx,rz],skullShift:[shiftX,shiftZ],
      collarAnchorError:Math.hypot(map([lx,ly,lz])[0]-nx,map([lx,ly,lz])[1]-collarY,map([lx,ly,lz])[2]-nz)},
    oralMaskVertices:oralMask.reduce((sum,n)=>sum+n,0),mapSource:map};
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
/** A dark vertex must lie behind actual indexed skin in frontal and both
 * oblique views, behind dental landmarks, and have no incident triangle
 * containing an unqualified vertex. Eroding the boundary avoids interpolating
 * cavity pigment onto exterior mouth corners. Conservative neutral-pose mask. */
export function hqInteriorOralMask(head:HqAnatomicalAsset,oral:HqOralAsset){
  const p=head.positions,ind=head.indices,count=p.length/3,upper=bounds(oral.parts.upper.positions),lower=bounds(oral.parts.lower.positions);
  const front=Math.max(upper.max[2],lower.max[2]);
  const views=[0,-.7,.7].map(angle=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    return Array.from({length:count},(_,i):V3=>[p[i*3]*c-p[i*3+2]*s,p[i*3+1],p[i*3]*s+p[i*3+2]*c]);
  });
  const hidden=(i:number,v:V3[])=>{
    const [x,y,z]=v[i];
    for(let j=0;j<ind.length;j+=3){
      const a=v[ind[j]],b=v[ind[j+1]],c=v[ind[j+2]];
      if(x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0])||y<Math.min(a[1],b[1],c[1])||y>Math.max(a[1],b[1],c[1]))continue;
      const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
      if(Math.abs(d)<1e-10)continue;
      const w=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,q=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d;
      if(w>=-1e-7&&q>=-1e-7&&w+q<=1+1e-7&&w*a[2]+q*b[2]+(1-w-q)*c[2]>z+.06)return true;
    }
    return false;
  };
  const mask=new Uint8Array(count);
  for(let i=0;i<count;i++){
    const [x,y,z]=views[0][i];
    if(Math.abs(x)<.32&&y>lower.min[1]-.08&&y<upper.max[1]+.08&&z>.5&&z<front-.035&&views.every(v=>hidden(i,v)))mask[i]=1;
  }
  const safe=mask.slice();
  for(let i=0;i<ind.length;i+=3){
    const a=ind[i],b=ind[i+1],c=ind[i+2];
    if(!mask[a]||!mask[b]||!mask[c])safe[a]=safe[b]=safe[c]=0;
  }
  return safe;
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
export function hqEyeGazePositions(positions:readonly number[],center:V3,radii:V3,yaw:number,pitch=0){
  const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),out:number[]=[];
  for(let i=0;i<positions.length;i+=3){
    const x=(positions[i]-center[0])/radii[0],y=(positions[i+1]-center[1])/radii[1],z=(positions[i+2]-center[2])/radii[2];
    const yy=y*cp+z*sp,zz=z*cp-y*sp;
    out.push(center[0]+(x*c+zz*s)*radii[0],center[1]+yy*radii[1],center[2]+(zz*c-x*s)*radii[2]);
  }
  return out;
}
/** Both eyes converge on one head-local point. Transform real gameplay
 * targets into this rest/head space before calling this presentation rule. */
export function hqEyeTargetAngles(center:V3,target:V3,radii:V3){
  const x=(target[0]-center[0])/radii[0],y=(target[1]-center[1])/radii[1],z=Math.max(1e-5,(target[2]-center[2])/radii[2]);
  const bounded=(a:number,max:number)=>Math.max(-max,Math.min(max,a));
  return {yaw:bounded(Math.atan2(x,z),.38),pitch:bounded(Math.atan2(y,Math.hypot(x,z)),.28)};
}
export type HqGazePreset="center"|"left"|"right"|"up"|"down"|"auto";
/** Portrait-specific resting expression, independent of explicit gaze tests.
 * Reuse the fitted blink target so lids, lashes and brows move together. */
export function hqPortraitRestingExpression(portrait:number,preset:HqGazePreset,auto:boolean,inspect:boolean){
  const batch=hqBatchOneProfile(portrait);
  if(batch&&preset==="auto"&&auto&&!inspect)return {blinkFloor:batch.rest[0],gazeYOffset:batch.rest[1]};
  return preset==="auto"&&auto&&!inspect?(portrait===41?{blinkFloor:.24,gazeYOffset:-.055}:portrait===37?{blinkFloor:.28,gazeYOffset:-.018}:{blinkFloor:0,gazeYOffset:0}):{blinkFloor:0,gazeYOffset:0};
}
export function hqGazeTarget(eyes:readonly {center:V3}[],time:number,preset:HqGazePreset,inspect:boolean):V3{
  const c=eyes[0].center.map((v,i)=>(v+eyes[1].center[i])*.5);
  const offsets:Record<Exclude<HqGazePreset,"auto">,readonly [number,number]>={center:[0,0],left:[-.17,0],right:[.17,0],up:[0,.13],down:[0,-.13]};
  // Dwell at discrete targets; quick smooth transitions instead of a sine.
  const sequence:readonly (readonly [number,number])[]=inspect?[[.12,-.07],[-.13,-.09],[.04,-.11],[.16,-.03],[-.07,.01]]:
    [[0,0],[.09,.025],[.09,.025],[-.08,-.035],[0,0]];
  const interval=inspect?1.35:2.1,phase=Math.max(0,time)/interval,i=Math.floor(phase)%sequence.length;
  const from=sequence[(i+sequence.length-1)%sequence.length],to=sequence[i],t=smooth(0,.12/interval,phase%1);
  const offset=preset==="auto"?[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]:offsets[preset];
  return [c[0]+offset[0],c[1]+offset[1],c[2]+.5];
}
