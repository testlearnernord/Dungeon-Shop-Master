import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";

export type HqHairStyle="side-wave"|"short-curls"|"swept"|"tousled"|"coils"|"messy"|"pinned"|"pulled-back";
export type HqRgb=readonly [number,number,number];
export interface HqIdentityProfile{
  readonly portrait:number;readonly hair:HqHairStyle;readonly hairColor:HqRgb;
  readonly beard:"none"|"short";readonly beardColor:HqRgb;
  readonly shape:readonly [jaw:number,cheeks:number,chin:number,nose:number];
  readonly volume:number;readonly fringe:number;readonly sideLength:number;readonly rearLength:number;
  readonly ridges:number;readonly wave:number;readonly bun:boolean;
}
/** Authored from the eight visible references. Shape and obscured hair volume
 * are provisional artistic interpretations, not a reconstruction of hidden anatomy.
 * Keep canonical portrait/body identity untouched, including Lab rig overrides. */
export const HQ_IDENTITY_PROFILES:readonly HqIdentityProfile[]=Object.freeze([
  {portrait:26,hair:"side-wave",hairColor:[143,57,25],beard:"none",beardColor:[143,57,25],shape:[-.08,.035,.01,.015],volume:.18,fringe:.17,sideLength:.25,rearLength:.22,ridges:7,wave:.13,bun:false},
  {portrait:29,hair:"short-curls",hairColor:[36,25,22],beard:"short",beardColor:[45,29,23],shape:[.085,.045,-.015,.035],volume:.15,fringe:.03,sideLength:.02,rearLength:.02,ridges:14,wave:.18,bun:false},
  {portrait:33,hair:"swept",hairColor:[85,45,26],beard:"none",beardColor:[85,45,26],shape:[-.035,-.035,.035,.02],volume:.15,fringe:.20,sideLength:.07,rearLength:.07,ridges:8,wave:.10,bun:false},
  {portrait:34,hair:"tousled",hairColor:[166,111,45],beard:"none",beardColor:[166,111,45],shape:[-.055,.035,-.025,-.02],volume:.23,fringe:.16,sideLength:.10,rearLength:.10,ridges:11,wave:.16,bun:false},
  {portrait:37,hair:"coils",hairColor:[39,25,23],beard:"none",beardColor:[39,25,23],shape:[.02,.065,-.02,.045],volume:.28,fringe:.05,sideLength:.17,rearLength:.15,ridges:18,wave:.21,bun:false},
  {portrait:43,hair:"messy",hairColor:[41,29,26],beard:"none",beardColor:[41,29,26],shape:[.055,-.035,.03,.025],volume:.22,fringe:.22,sideLength:.12,rearLength:.12,ridges:9,wave:.17,bun:false},
  {portrait:45,hair:"pinned",hairColor:[151,151,154],beard:"none",beardColor:[151,151,154],shape:[-.055,-.085,.02,.025],volume:.15,fringe:.02,sideLength:.10,rearLength:.08,ridges:9,wave:.08,bun:true},
  {portrait:54,hair:"pulled-back",hairColor:[130,45,23],beard:"none",beardColor:[130,45,23],shape:[.04,-.015,.02,.015],volume:.12,fringe:.015,sideLength:.055,rearLength:.07,ridges:10,wave:.065,bun:true},
]);
export function hqIdentityProfile(portrait:number):HqIdentityProfile|null{
  return HQ_IDENTITY_PROFILES.find(p=>p.portrait===portrait)??null;
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const band=(x:number,center:number,width:number)=>Math.exp(-(((x-center)/width)**2));
type V3=readonly [number,number,number];
export interface HqHeadFrame{
  readonly x:number;readonly z:number;readonly bottom:number;readonly top:number;
  readonly width:number;readonly depth:number;
}
/** Use the same upper-skull reference that solved the asymmetric female
 * projection. A full-head lateral outlier must not determine hair or shape. */
export function hqIdentityHeadFrame(body:HqHeroBody,positions:ArrayLike<number>):HqHeadFrame{
  const points:V3[]=[];
  for(let i=0;i<positions.length;i+=3)if(positions[i+1]>=HQ_HEAD_NECK_Y[body])
    points.push([positions[i],positions[i+1],positions[i+2]]);
  if(points.length<4)throw Error("Missing identity head geometry");
  const bound=(a:readonly V3[],axis:0|1|2)=>[Math.min(...a.map(p=>p[axis])),Math.max(...a.map(p=>p[axis]))];
  const [bottom,top]=bound(points,1),h=top-bottom;
  const upper=points.filter(p=>p[1]>=bottom+h*.68&&p[1]<=bottom+h*.92);
  const skull=upper.length>=16?upper:points;
  const [left,right]=bound(skull,0),[back,front]=bound(skull,2);
  if([h,right-left,front-back].some(n=>!Number.isFinite(n)||n<1e-5))throw Error("Invalid identity head frame");
  return {x:(left+right)*.5,z:(back+front)*.5,bottom,top,width:right-left,depth:front-back};
}
/** Bounded head-only shape on a private position buffer. Rest topology, UV,
 * skin weights, skeleton and the neck transition are preserved. No body scaling. */
export function shapeHqIdentityHead(body:HqHeroBody,positions:ArrayLike<number>,profile:HqIdentityProfile){
  const frame=hqIdentityHeadFrame(body,positions),h=frame.top-frame.bottom;
  const out=Float32Array.from(positions);
  let changedVertices=0,maxDisplacement=0;
  const [jaw,cheeks,chin,nose]=profile.shape;
  for(let i=0;i<out.length;i+=3){
    const x=positions[i]-frame.x,y=(positions[i+1]-frame.bottom)/h,z=positions[i+2]-frame.z;
    if(y<=.055||y>=.95||Math.abs(x)>frame.width*.64)continue;
    const seam=smooth(.055,.20,y)*(1-smooth(.83,.95,y));
    const front=smooth(-frame.depth*.10,frame.depth*.28,z);
    const dx=x*(jaw*band(y,.22,.19)+cheeks*band(y,.48,.19))*seam;
    const dy=chin*h*band(y,.20,.12)*front*seam;
    const dz=nose*frame.depth*band(x/frame.width,0,.13)*band(y,.48,.16)*front*seam;
    const d=Math.hypot(dx,dy,dz);
    if(d>1e-7){out[i]+=dx;out[i+1]+=dy;out[i+2]+=dz;changedVertices++;maxDisplacement=Math.max(maxDisplacement,d);}
  }
  return {positions:out,changedVertices,maxDisplacement};
}
/** Only plausible warm source pigment can be recolored. Geometry eligibility
 * is checked separately; never classify equipment solely by this heuristic. */
export function hqSkinPigment(r:number,g:number,b:number):boolean{
  return r>=55&&r>=g+5&&g>=b-3&&r-b>=12&&r-b<=115&&g/r>=.48&&g/r<=.96;
}
export function hqSkinTint(rgb:HqRgb,source:HqRgb,target:HqRgb):HqRgb{
  // Preserve the local source variation in luminance and chroma rather than
  // replacing the whole visible surface with an opaque flat swatch.
  const scale=(target[0]*.299+target[1]*.587+target[2]*.114)/Math.max(1,source[0]*.299+source[1]*.587+source[2]*.114);
  return [0,1,2].map(i=>Math.max(0,Math.min(255,target[i]+(rgb[i]-source[i])*Math.max(.35,Math.min(1.2,scale))))) as unknown as HqRgb;
}
export interface HqNeutralFaceMap{readonly pixels:Uint8Array|Uint8ClampedArray;readonly width:number;readonly height:number;}
/** Explicit neutral, unlit frontal face art, not a cropped angled atlas tile.
 * Normalized image x spans -1..1, y spans 0..1. Alpha allows local details.
 * This is a review input only; absence uses the current procedural candidate. */
export function sampleHqNeutralFace(map:HqNeutralFaceMap,x:number,y:number):readonly [number,number,number,number]{
  if(!Number.isInteger(map.width)||!Number.isInteger(map.height)||map.width<2||map.height<2||
    map.width>1024||map.height>1024||map.pixels.length!==map.width*map.height*4)throw Error("Invalid neutral face map");
  if(x<-1||x>1||y<0||y>1)return [0,0,0,0];
  const fx=(x+1)*.5*(map.width-1),fy=y*(map.height-1),ix=Math.floor(fx),iy=Math.floor(fy);
  const nx=Math.min(map.width-1,ix+1),ny=Math.min(map.height-1,iy+1),u=fx-ix,v=fy-iy;
  const out=[0,0,0,0];
  for(let k=0;k<4;k++){
    const a=map.pixels[(iy*map.width+ix)*4+k],b=map.pixels[(iy*map.width+nx)*4+k];
    const c=map.pixels[(ny*map.width+ix)*4+k],d=map.pixels[(ny*map.width+nx)*4+k];
    out[k]=(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;
  }
  return [out[0],out[1],out[2],out[3]/255];
}
export interface HqHairGeometry{positions:number[];indices:number[];colors:number[];}
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
/** Fit the stylized cap and beard to the actual neutral surface with
 * source-space ray/triangle intersections. Modules are rigidly head-skinned,
 * not detached primitives in world coordinates. */
export function buildHqIdentityHair(body:HqHeroBody,positions:ArrayLike<number>,indices:ArrayLike<number>,profile:HqIdentityProfile){
  const f=hqIdentityHeadFrame(body,positions),h=f.top-f.bottom;
  const tris:readonly V3[][]=Array.from({length:indices.length/3},(_,i)=>[0,1,2].map(k=>{
    const j=indices[i*3+k]*3;return [positions[j],positions[j+1],positions[j+2]] as V3;
  })).filter(t=>t.every(p=>p[1]>=f.bottom&&Math.abs(p[0]-f.x)<f.width*.8));
  if(!tris.length)throw Error("Missing identity hair fit triangles");
  const hit=(origin:V3,direction:V3,min:number,max:number,ideal:number)=>{
    let best:number|null=null;
    for(const [a,b,c] of tris){
      const e=sub(b,a),g=sub(c,a),p=cross(direction,g),det=dot(e,p);
      if(Math.abs(det)<1e-10)continue;
      const t=sub(origin,a),u=dot(t,p)/det;
      if(u<-.00001||u>1.00001)continue;
      const q=cross(t,e),v=dot(direction,q)/det;
      if(v<-.00001||u+v>1.00001)continue;
      const distance=dot(g,q)/det;
      if(distance>=min&&distance<=max&&(best===null||Math.abs(distance-ideal)<Math.abs(best-ideal)))best=distance;
    }
    return best;
  };
  const hair:HqHairGeometry={positions:[],indices:[],colors:[]};
  const beard:HqHairGeometry={positions:[],indices:[],colors:[]};
  const color=(out:HqHairGeometry,rgb:HqRgb,shade:number)=>{
    // Standard material vertex colors are linear.
    for(const c of rgb)out.colors.push(Math.pow(Math.min(1,c/255*shade),2.2));
    out.colors.push(1);
  };
  const rings=(out:HqHairGeometry,n:number,m:number,sample:(u:number,t:number)=>{p:V3;shade:number},rgb:HqRgb,reverse=false)=>{
    const start=out.positions.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const s=sample(i/n,j/m);out.positions.push(...s.p);color(out,rgb,s.shade);
      if(i&&j){const a=start+(j-1)*(n+1)+i-1,b=a+1,c=a+n+1,d=c+1;
        if(reverse)out.indices.push(a,c,b,b,c,d);else out.indices.push(a,b,c,b,d,c);}
    }
  };
  const center:V3=[f.x,f.bottom+h*.57,f.z],rx=f.width*.55,ry=h*.43,rz=f.depth*.57;
  rings(hair,64,18,(u,t)=>{
    const theta=u*Math.PI*2,front=Math.max(0,Math.cos(theta)),back=Math.max(0,-Math.cos(theta)),side=Math.abs(Math.sin(theta));
    const sweep=profile.fringe*(.5+.5*Math.sin(theta*2+.6));
    const edge=1.13+side*(.56+profile.sideLength)+back*(.85+profile.rearLength)+front*sweep;
    const phi=.012+(edge-.012)*t;
    const d:V3=[rx*Math.sin(phi)*Math.sin(theta),ry*Math.cos(phi),rz*Math.sin(phi)*Math.cos(theta)];
    const fitted=hit(center,d,.42,1.65,1)??1;
    const ridge=Math.sin(theta*profile.ridges+t*5+Math.sin(theta*3)*.65);
    const curl=Math.cos(t*profile.ridges*.75+theta*profile.ridges);
    const mass=(profile.volume+profile.wave*(ridge*.32+curl*.21))*Math.sin(Math.PI*(.09+.83*t));
    const radius=fitted+.035+Math.max(0,mass)*(1-smooth(.85,1,t)*.74);
    return {p:[center[0]+d[0]*radius,center[1]+d[1]*radius,center[2]+d[2]*radius],shade:.88+ridge*.10+curl*.055};
  },profile.hairColor,true);
  if(profile.bun){
    const c:V3=[f.x,f.bottom+h*.76,f.z-rz*.93];
    rings(hair,28,12,(u,t)=>{
      const theta=u*Math.PI*2,phi=.01+(Math.PI-.02)*t,ridge=Math.sin(theta*9+phi*2);
      const r=1+ridge*.045;
      return {p:[c[0]+rx*.58*Math.sin(phi)*Math.sin(theta)*r,c[1]+ry*.54*Math.cos(phi)*r,c[2]+rz*.58*Math.sin(phi)*Math.cos(theta)*r],shade:.88+ridge*.11};
    },profile.hairColor,true);
  }
  if(profile.beard==="short"){
    // A compact chin/jaw patch sampled from the front surface; the mouth
    // remains uncovered. Geometry, not painted stubble alone.
    rings(beard,48,10,(u,t)=>{
      const a=u*Math.PI*2,rad=.012+.988*t;
      const x=f.x+Math.sin(a)*f.width*.40*rad;
      const y=f.bottom+h*(.205+Math.cos(a)*.095*rad);
      const origin:V3=[x,y,f.z+f.depth*1.5],direction:V3=[0,0,-1];
      const distance=hit(origin,direction,f.depth*.55,f.depth*2,f.depth*.65);
      const z=distance===null?f.z+f.depth*.26:origin[2]-distance;
      const ridge=Math.sin(a*15+t*11),thickness=h*(.012+.022*(1-rad)+.006*ridge);
      return {p:[x,y,z+thickness],shade:.86+ridge*.11};
    },profile.beardColor);
  }
  return {hair,beard};
}
