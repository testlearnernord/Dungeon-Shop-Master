import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {hqSkinPigment,hqSkinTint,sampleHqNeutralFace,type HqNeutralFaceMap} from "./hqHeroIdentityProfile.ts";
import {hqGarmentContains,HQ_GARMENT_REGIONS} from "./hqHeroGarmentGeometry.ts";

type RGB=readonly [number,number,number];
export interface HqFaceReference{
  readonly portrait:number;readonly label:string;
  readonly skin:RGB;readonly brow:RGB;readonly iris:RGB;readonly lip:RGB;
  readonly eyeWidth:number;readonly browSlope:number;readonly mouthWidth:number;
  readonly age:number;readonly freckles:number;readonly stubble:number;
  readonly eyeSpacing?:number;readonly eyeHeight?:number;readonly eyeTilt?:number;readonly noseWidth?:number;readonly mouthHeight?:number;
}
/** Provisional neutral albedo interpretations of eight visible humanlike
 * atlas tiles, not extracted photographs or approved portrait reconstructions.
 * Eye colors, bilateral symmetry and proportions are authored approximations.
 * No hair, beard geometry, jewelry, shadow, armor or hidden features baked in. */
export const HQ_FACE_REFERENCES:readonly HqFaceReference[]=Object.freeze([
  {portrait:26,label:"Copper-haired woman",skin:[205,151,121],brow:[105,49,32],iris:[107,119,76],lip:[151,79,71],eyeWidth:.145,browSlope:.14,mouthWidth:.28,age:.05,freckles:.65,stubble:0,eyeSpacing:.30,eyeHeight:.031,eyeTilt:.11,noseWidth:.081,mouthHeight:.034},
  {portrait:29,label:"Dark-skinned bearded man",skin:[126,81,56],brow:[42,29,25],iris:[77,50,34],lip:[104,54,49],eyeWidth:.13,browSlope:.08,mouthWidth:.33,age:.23,freckles:0,stubble:.3,eyeSpacing:.34,eyeHeight:.022,eyeTilt:.02,noseWidth:.116,mouthHeight:.036},
  {portrait:33,label:"Brown-haired young man",skin:[202,152,119],brow:[81,52,36],iris:[93,103,103],lip:[151,83,70],eyeWidth:.155,browSlope:.19,mouthWidth:.28,age:.08,freckles:.08,stubble:.05,eyeSpacing:.31,eyeHeight:.03,eyeTilt:.15,noseWidth:.075,mouthHeight:.027},
  {portrait:34,label:"Golden-haired young man",skin:[220,172,130],brow:[149,102,49],iris:[90,118,83],lip:[162,94,76],eyeWidth:.15,browSlope:-.02,mouthWidth:.35,age:.02,freckles:.28,stubble:0,eyeSpacing:.35,eyeHeight:.029,eyeTilt:-.05,noseWidth:.093,mouthHeight:.041},
  {portrait:37,label:"Dark-skinned woman",skin:[113,72,48],brow:[40,28,25],iris:[83,53,34],lip:[100,49,48],eyeWidth:.17,browSlope:.12,mouthWidth:.34,age:.04,freckles:0,stubble:0,eyeSpacing:.32,eyeHeight:.035,eyeTilt:.13,noseWidth:.108,mouthHeight:.044},
  {portrait:43,label:"Dark-haired young man",skin:[180,124,84],brow:[53,36,29],iris:[78,63,40],lip:[130,69,55],eyeWidth:.145,browSlope:.21,mouthWidth:.31,age:.05,freckles:.03,stubble:.07,eyeSpacing:.29,eyeHeight:.027,eyeTilt:.19,noseWidth:.082,mouthHeight:.029},
  {portrait:45,label:"Silver-haired elder",skin:[188,142,117],brow:[137,125,115],iris:[101,116,119],lip:[141,79,72],eyeWidth:.125,browSlope:-.12,mouthWidth:.28,age:.86,freckles:.08,stubble:0,eyeSpacing:.33,eyeHeight:.019,eyeTilt:-.10,noseWidth:.097,mouthHeight:.023},
  {portrait:54,label:"Red-haired mature woman",skin:[199,137,106],brow:[116,51,32],iris:[103,115,73],lip:[158,75,63],eyeWidth:.15,browSlope:.24,mouthWidth:.32,age:.25,freckles:.36,stubble:0,eyeSpacing:.30,eyeHeight:.028,eyeTilt:.18,noseWidth:.089,mouthHeight:.037},
]);
export function hqFaceReference(portrait:number):HqFaceReference|null{
  return HQ_FACE_REFERENCES.find(r=>r.portrait===portrait)??null;
}
export interface HqFaceFit{
  readonly shiftX:number;readonly shiftY:number;
  readonly width:number;readonly height:number;readonly front:1|-1;readonly yaw?:number;
}
export const HQ_FACE_DEFAULT_FIT:HqFaceFit=Object.freeze({shiftX:0,shiftY:0,width:1,height:1,front:1});
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const ellipse=(x:number,y:number,rx:number,ry:number)=>1-smooth(.62,1,Math.hypot(x/rx,y/ry));
/** Neutral, unlit face-color swatch. Eyelids, brows, mouth and fine pigment
 * are intentionally conservative. This does not change facial geometry. */
export function sampleHqFace(reference:HqFaceReference,x:number,y:number):RGB{
  const side=Math.abs(x);
  const eyeHeight=reference.eyeHeight??.025;
  const eyeX=side-(reference.eyeSpacing??.32),eyeY=y-(.43-(reference.eyeTilt??0)*eyeX);
  let color:RGB=reference.skin;
  const cheek=ellipse(side-.48,y-.58,.27,.12);
  color=mix(color,reference.lip,cheek*.12);
  const brow=ellipse(eyeX,y-(.345+reference.browSlope*eyeX-.025*(1-Math.min(1,Math.abs(eyeX)/.19))),.2,.024);
  color=mix(color,reference.brow,brow*.84);
  const eye=ellipse(eyeX,eyeY,reference.eyeWidth,eyeHeight);
  color=mix(color,[211,195,179],eye*.88);
  const iris=ellipse(eyeX,eyeY,.044,.035)*eye;
  color=mix(color,reference.iris,iris);
  color=mix(color,[29,22,22],ellipse(eyeX,eyeY,.017,.024)*eye);
  const lash=ellipse(eyeX,eyeY+eyeHeight*.85,reference.eyeWidth,.009);
  color=mix(color,reference.brow,lash*.56);
  const nostril=ellipse(side-(reference.noseWidth??.088),y-.615,.035,.014);
  color=mix(color,reference.brow,nostril*.45);
  const lips=ellipse(x,y-.727+.013*Math.cos(x*7),reference.mouthWidth,reference.mouthHeight??.036);
  color=mix(color,reference.lip,lips*.75);
  const line=ellipse(x,y-.73,reference.mouthWidth*.9,.008);
  color=mix(color,reference.brow,line*.38);
  // Stable tiny pigment variations, not a directional light or a photo shadow.
  const hash=Math.sin(Math.floor((x+1)*124)*127.1+Math.floor(y*193)*311.7)*43758.5453;
  const noise=hash-Math.floor(hash);
  const freckleBand=ellipse(side-.35,y-.555,.42,.09);
  if(noise>.935)color=mix(color,reference.brow,freckleBand*reference.freckles*.48);
  const crease=ellipse(side-.5,y-.48-.018*Math.sin(side*11),.19,.008)+
    ellipse(x,y-.24-.008*Math.cos(x*11),.57,.009)+
    ellipse(side-.18,y-.69-.1*(side-.18),.014,.075);
  color=mix(color,reference.brow,clamp(crease)*reference.age*.34);
  color=mix(color,reference.brow,reference.stubble*(noise>.55?.33:.1)*smooth(.65,.83,y)*(1-smooth(.72,.97,side)));
  return color;
}
export interface HqFaceBakeInput{
  readonly body:HqHeroBody;readonly positions:ArrayLike<number>;readonly uv:ArrayLike<number>;readonly indices:ArrayLike<number>;
  readonly pixels:Uint8Array;readonly width:number;readonly height:number;
  readonly reference:HqFaceReference;readonly fit:HqFaceFit;
  readonly harmonizeSkin?:boolean;readonly neutralMap?:HqNeutralFaceMap;
}
export interface HqFaceBakeResult{
  readonly pixels:Uint8Array;readonly changedPixels:number;readonly candidatePixels:number;
  readonly protectedPixels:number;readonly skippedBorderPixels:number;readonly headTriangles:number;
  readonly projection:HqFaceProjectionReport;readonly featurePixels:readonly number[];
  readonly skinPixels:number;readonly skinBodyPixels:number;readonly sourceSkin:RGB|null;readonly neutralMapUsed:boolean;
}
function validateFit(fit:HqFaceFit){
  if(![fit.shiftX,fit.shiftY,fit.width,fit.height,fit.yaw??0].every(Number.isFinite)||Math.abs(fit.yaw??0)>60||
    Math.abs(fit.shiftX)>.35||Math.abs(fit.shiftY)>.25||fit.width<.6||fit.width>1.5||fit.height<.6||fit.height>1.5||
    (fit.front!==1&&fit.front!==-1))throw RangeError("Invalid HQ face fit");
}
export interface HqFaceProjectionReport{
  readonly yawDegrees:number;readonly inferredYawDegrees:number;readonly center:readonly number[];
  readonly lateralSpan:number;readonly verticalSpan:number;readonly depthSpan:number;
  readonly fullLateralSpan:number;readonly fullLateralMidpoint:number;readonly skullLateralBounds:readonly number[];
}
const FACE_DEPTH_GRID=160;
/** Calibrate a neutral frontal plane from the decoded head vertices. A nose-band
 * direction is a bounded geometric estimate, not an anatomically verified landmark.
 * Sparse or ambiguous input keeps the nominated front axis. The per-ray front
 * surface prevents the old global depth cutoff from erasing recessed features. */
export function calibrateHqFaceProjection(positions:ArrayLike<number>,head:Uint8Array,fit:HqFaceFit){
  const vertices:number[][]=[];
  for(let i=0;i<head.length;i++)if(head[i])vertices.push([positions[i*3],positions[i*3+1],positions[i*3+2]]);
  if(!vertices.length)throw Error("Missing head projection vertices");
  const bounds=(points:readonly number[][],axis:number)=>[Math.min(...points.map(p=>p[axis])),Math.max(...points.map(p=>p[axis]))];
  const [bottom,top]=bounds(vertices,1),height=top-bottom;
  const upper=vertices.filter(p=>p[1]>=bottom+height*.68&&p[1]<=bottom+height*.92);
  const nose=vertices.filter(p=>p[1]>=bottom+height*.32&&p[1]<=bottom+height*.58);
  const skull=upper.length>=16?upper:vertices;
  const [sx0,sx1]=bounds(skull,0),[sz0,sz1]=bounds(skull,2);
  const cx=(sx0+sx1)/2,cz=(sz0+sz1)/2;
  let inferredYaw=0;
  if(upper.length>=16&&nose.length>=16){
    const ordered=[...nose].sort((a,b)=>fit.front*(b[2]-a[2]));
    const leading=ordered.slice(0,Math.max(3,Math.ceil(ordered.length*.07)));
    const nx=leading.reduce((n,p)=>n+p[0],0)/leading.length-cx;
    const nz=fit.front*(leading.reduce((n,p)=>n+p[2],0)/leading.length-cz);
    if(nz>Math.max(.00001,(sz1-sz0)*.12))inferredYaw=Math.max(-55,Math.min(55,Math.atan2(nx,nz)*180/Math.PI));
  }
  const yaw=Math.max(-80,Math.min(80,inferredYaw+(fit.yaw??0))),r=yaw*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  const local=(x:number,y:number,z:number)=>[(x-cx)*c-(z-cz)*fit.front*s,y,(x-cx)*s+(z-cz)*fit.front*c];
  const rotated=vertices.map(p=>local(p[0],p[1],p[2]));
  const [left,right]=bounds(rotated,0),[back,front]=bounds(rotated,2);
  // The upper skull supplies a bilateral reference; a lateral protrusion in
  // the lower head must not move the facial midline or stretch one eye off
  // the usable face. Run 47797957785 measured a female skull center near
  // zero but a full-head lateral midpoint of +0.028812 source units.
  const [skullLeft,skullRight]=bounds(skull.map(p=>local(p[0],p[1],p[2])),0);
  const center=(skullLeft+skullRight)*.5;
  const width=skullRight-skullLeft,depth=front-back;
  if([width,height,depth].some(v=>!Number.isFinite(v)||v<1e-6))throw Error("Missing three-dimensional head projection");
  const report:HqFaceProjectionReport={yawDegrees:yaw,inferredYawDegrees:inferredYaw,center:[cx,center,cz],lateralSpan:width,verticalSpan:height,depthSpan:depth,
    fullLateralSpan:right-left,fullLateralMidpoint:(left+right)*.5,skullLateralBounds:[skullLeft,skullRight]};
  return {report,project:(x:number,y:number,z:number)=>{
    const p=local(x,y,z);
    return {x:(p[0]-center)/(width*.5),y:(top-p[1])/height,depth:(p[2]-back)/depth};
  }};
}
/** Full-resolution UV raster. Source +Z is the provisional front direction
 * (both audited toe chains extend toward +Z). Only pure-head triangles and a
 * feathered frontal ellipse are eligible. Any other triangle coverage, UV
 * collision or neighboring protected sample wins over painting. Original
 * alpha, all unselected bytes and source inputs remain unchanged. */
export function bakeHqFacePixels(input:HqFaceBakeInput):HqFaceBakeResult{
  const {body,positions,uv,indices,pixels,width,height,reference,fit}=input;
  validateFit(fit);
  const count=positions.length/3,cut=HQ_HEAD_NECK_Y[body];
  if(!Number.isInteger(count)||!count||uv.length!==count*2||indices.length%3||
    !Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width>4096||height>4096||
    pixels.length!==width*height*4)throw Error("Invalid HQ face bake buffers");
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],head=new Uint8Array(count);
  for(let i=0;i<count;i++){
    const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2],u=uv[i*2],v=uv[i*2+1];
    if(![x,y,z,u,v].every(Number.isFinite)||u<0||u>1||v<0||v>1)throw Error("Unsupported HQ face UV or geometry");
    if(y<cut)continue;head[i]=1;
    min[0]=Math.min(min[0],x);min[1]=Math.min(min[1],y);min[2]=Math.min(min[2],z);
    max[0]=Math.max(max[0],x);max[1]=Math.max(max[1],y);max[2]=Math.max(max[2],z);
  }
  const span=max.map((v,i)=>v-min[i]);
  if(span.some(v=>!Number.isFinite(v)||v<1e-6))throw Error("Missing three-dimensional head bounds");
  const calibration=calibrateHqFaceProjection(positions,head,fit);
  const projected=Array.from({length:count},(_,i)=>head[i]?calibration.project(positions[i*3],positions[i*3+1],positions[i*3+2]):null);
  const grid=FACE_DEPTH_GRID,frontDepth=new Float32Array(grid*grid).fill(-Infinity);
  // A small orthographic z-buffer in calibrated head space: determine the outer
  // surface at each lateral/vertical ray before mapping any face pigment to UVs.
  for(let t=0;t<indices.length;t+=3){
    const i=indices[t],j=indices[t+1],k=indices[t+2];
    if(![i,j,k].every(v=>Number.isInteger(v)&&v>=0&&v<count))throw Error("Invalid HQ face triangle");
    const a=projected[i],b=projected[j],c=projected[k];if(!a||!b||!c)continue;
    const ax=(a.x+1)*grid/2,ay=a.y*grid,bx=(b.x+1)*grid/2,by=b.y*grid,cx=(c.x+1)*grid/2,cy=c.y*grid;
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
    const left=Math.max(0,Math.floor(Math.min(ax,bx,cx))),right=Math.min(grid-1,Math.floor(Math.max(ax,bx,cx)));
    const top=Math.max(0,Math.floor(Math.min(ay,by,cy))),bottom=Math.min(grid-1,Math.floor(Math.max(ay,by,cy)));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den;
      const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,w=1-u-v;
      if(u>=-1e-8&&v>=-1e-8&&w>=-1e-8){
        const index=y*grid+x;frontDepth[index]=Math.max(frontDepth[index],u*a.depth+v*b.depth+w*c.depth);
      }
    }
  }
  const plane=(x:number,y:number,z:number)=>{
    const p=calibration.project(x,y,z);
    const nx=(p.x-fit.shiftX)/fit.width,ny=(p.y-.5-fit.shiftY)/fit.height+.5;
    // Do not borrow the depth of a neighboring ray for an outlying surface.
    if(Math.abs(p.x)>1||p.y<0||p.y>1)return {x:nx,y:ny,alpha:0};
    const gx=Math.max(0,Math.min(grid-1,Math.floor((p.x+1)*grid/2))),gy=Math.max(0,Math.min(grid-1,Math.floor(p.y*grid)));
    const visible=frontDepth[gy*grid+gx];
    const edge=Math.hypot(nx/.92,(ny-.52)/.46);
    const alpha=Number.isFinite(visible)?(1-smooth(.78,1,edge))*smooth(.39,.54,p.depth)*(1-smooth(.035,.12,visible-p.depth))*.97:0;
    return {x:nx,y:ny,alpha};
  };
  const mask=new Uint8Array(width*height),result=new Uint8Array(pixels);
  const pure:number[]=[];
  // Barycentric evaluation in UV texel coordinates; no vertex/color mutation.
  const raster=(ia:number,ib:number,ic:number,visit:(offset:number,a:number,b:number,c:number)=>void)=>{
    const ax=uv[ia*2]*width,ay=uv[ia*2+1]*height,bx=uv[ib*2]*width,by=uv[ib*2+1]*height,cx=uv[ic*2]*width,cy=uv[ic*2+1]*height;
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(den)<1e-10)return;
    const left=Math.max(0,Math.floor(Math.min(ax,bx,cx))),right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const top=Math.max(0,Math.floor(Math.min(ay,by,cy))),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den;
      const b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,c=1-a-b;
      if(a>=-1e-8&&b>=-1e-8&&c>=-1e-8)visit(y*width+x,a,b,c);
    }
  };
  const project=(i:number,j:number,k:number,a:number,b:number,c:number)=>plane(
    positions[i*3]*a+positions[j*3]*b+positions[k*3]*c,
    positions[i*3+1]*a+positions[j*3+1]*b+positions[k*3+1]*c,
    positions[i*3+2]*a+positions[j*3+2]*b+positions[k*3+2]*c);
  for(let t=0;t<indices.length;t+=3){
    const i=indices[t],j=indices[t+1],k=indices[t+2];
    if(![i,j,k].every(v=>Number.isInteger(v)&&v>=0&&v<count))throw Error("Invalid HQ face triangle");
    const isHead=!!(head[i]&&head[j]&&head[k]);if(isHead)pure.push(t);
    raster(i,j,k,(offset,a,b,c)=>{
      // Overlaps, including head/head and head/body, are fail-closed.
      if(mask[offset]!==0||!isHead){mask[offset]=2;return;}
      mask[offset]=project(i,j,k,a,b,c).alpha>0.005?1:2;
    });
  }
  // A separate, opt-in skin pass must not relax the face detail protection.
  // Source garment triangles and ambiguous overlaps take priority. Head/neck
  // and exposed arms/hands are eligible only with plausible source pigment.
  let skinPixels=0,skinBodyPixels=0,sourceSkin:RGB|null=null;
  if(input.harmonizeSkin){
    const skinMask=new Uint8Array(width*height);
    const eligible=(i:number)=>{
      const x=positions[i*3],y=positions[i*3+1];
      if(y>=cut)return true;
      if(HQ_GARMENT_REGIONS.some(r=>hqGarmentContains(body,r,x,y)))return false;
      const side=Math.abs(x-.0019);
      return (y>=cut-.035&&side<.115)||(y>=.30&&side> (body==="female"?.145:.157));
    };
    for(let t=0;t<indices.length;t+=3){
      const i=indices[t],j=indices[t+1],k=indices[t+2];
      const flag=eligible(i)&&eligible(j)&&eligible(k)?(head[i]&&head[j]&&head[k]?1:3):2;
      raster(i,j,k,offset=>{
        const old=skinMask[offset];
        skinMask[offset]=old===2||flag===2||(old!==0&&old!==flag)?2:flag;
      });
    }
    const sums=[0,0,0];let samples=0;
    for(let offset=0;offset<mask.length;offset+=3){
      if(mask[offset]!==1||skinMask[offset]!==1)continue;
      const p=offset*4,r=pixels[p],g=pixels[p+1],b=pixels[p+2];
      if(!hqSkinPigment(r,g,b))continue;
      sums[0]+=r;sums[1]+=g;sums[2]+=b;samples++;
    }
    if(samples>0){
      const source:RGB=[sums[0]/samples,sums[1]/samples,sums[2]/samples];
      sourceSkin=source;
      for(let offset=0;offset<skinMask.length;offset++){
        const flag=skinMask[offset];
        if(flag!==1&&flag!==3)continue;
        const p=offset*4,r=pixels[p],g=pixels[p+1],b=pixels[p+2];
        if(!hqSkinPigment(r,g,b))continue;
        const rgb=hqSkinTint([r,g,b],source,reference.skin);
        let changed=false;
        for(let k=0;k<3;k++){
          const value=Math.round(rgb[k]);changed||=value!==result[p+k];result[p+k]=value;
        }
        if(changed){skinPixels++;if(flag===3)skinBodyPixels++;}
      }
    }
  }
  let candidatePixels=0,protectedPixels=0,changedPixels=0,skippedBorderPixels=0;
  const featurePixels=[0,0,0]; // negative-X eye, positive-X eye, mouth; geometric coverage only
  for(const flag of mask){if(flag===1)candidatePixels++;else if(flag===2)protectedPixels++;}
  const touchesProtected=(index:number)=>{
    const x=index%width,y=Math.floor(index/width);
    if(x===0||y===0||x===width-1||y===height-1)return true;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(mask[index+dy*width+dx]===2)return true;
    return false;
  };
  for(const t of pure){
    const i=indices[t],j=indices[t+1],k=indices[t+2];
    raster(i,j,k,(offset,a,b,c)=>{
      if(mask[offset]!==1)return;
      if(touchesProtected(offset)){skippedBorderPixels++;return;}
      const p=project(i,j,k,a,b,c),color=sampleHqFace(reference,p.x,p.y),idx=offset*4;
      const art=input.neutralMap?sampleHqNeutralFace(input.neutralMap,p.x,p.y):null;
      let changed=false;
      for(let channel=0;channel<3;channel++){
        const base=result[idx+channel];
        // With coherent skin, paint detail relative to the reference pigment,
        // retaining the original local color variation instead of a flat mask.
        const detail=sourceSkin?Math.max(0,Math.min(255,base+color[channel]-reference.skin[channel])):color[channel];
        const target=art?detail*(1-art[3])+art[channel]*art[3]:detail;
        const next=Math.round(base*(1-p.alpha)+target*p.alpha);
        result[idx+channel]=next;changed||=next!==base;
      }
      if(changed){
        changedPixels++;
        if(p.alpha>.35){
          const dx=Math.abs(p.x)-(reference.eyeSpacing??.32);
          if(Math.abs(dx)<reference.eyeWidth*.75&&Math.abs(p.y-.43)<.027)featurePixels[p.x<0?0:1]++;
          if(Math.abs(p.x)<reference.mouthWidth*.75&&Math.abs(p.y-.727)<.028)featurePixels[2]++;
        }
      }
    });
  }
  if(!changedPixels)throw Error("No eligible face texels; inspect projection fit and UV protection");
  return {pixels:result,changedPixels,candidatePixels,protectedPixels,skippedBorderPixels,headTriangles:pure.length,projection:calibration.report,featurePixels,skinPixels,skinBodyPixels,sourceSkin,neutralMapUsed:!!input.neutralMap};
}
