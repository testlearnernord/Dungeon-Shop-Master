import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {HQ_HEAD_NECK_Y} from "./hqHeroHeadAudit.ts";
import {hqIdentityHeadFrame} from "./hqHeroIdentityProfile.ts";
import type {fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type V3=[number,number,number];
type Skin={joints:number[];weights:number[]};
export interface HqNeckBody{
  positions:number[];normals:number[];joints:number[];weights:number[];indices:number[];
  ring:number[];cut:number;removedTriangles:number;splitTriangles:number;
}
const point=(p:ArrayLike<number>,i:number):V3=>[p[i*3],p[i*3+1],p[i*3+2]];
const distance=(a:V3,b:V3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const unit=(v:V3):V3=>{const d=Math.hypot(...v)||1;return [v[0]/d,v[1]/d,v[2]/d];};
function blendSkin(a:Skin,b:Skin,t:number):Skin{
  const sum=new Map<number,number>();
  for(const [s,f] of [[a,1-t],[b,t]] as const)for(let k=0;k<4;k++)
    sum.set(s.joints[k],(sum.get(s.joints[k])??0)+s.weights[k]*f);
  const pairs=[...sum].sort((a,b)=>b[1]-a[1]).slice(0,4);
  while(pairs.length<4)pairs.push([0,0]);
  const total=pairs.reduce((n,p)=>n+p[1],0)||1;
  return {joints:pairs.map(p=>p[0]),weights:pairs.map(p=>p[1]/total)};
}
const skinAt=(j:ArrayLike<number>,w:ArrayLike<number>,i:number):Skin=>({
  joints:Array.from({length:4},(_,k)=>j[i*4+k]),weights:Array.from({length:4},(_,k)=>w[i*4+k])
});
/** Boundary edges must form actual closed cycles. Do not silently sort an
 * arbitrary set of intersection vertices into a fictitious neck contour. */
export function hqBoundaryLoops(edges:readonly (readonly [number,number])[]){
  const adjacency=new Map<number,Set<number>>();
  for(const [a,b] of edges){if(a===b)continue;for(const [v,w] of [[a,b],[b,a]]){let s=adjacency.get(v);if(!s){s=new Set();adjacency.set(v,s);}s.add(w);}}
  if(!adjacency.size||[...adjacency.values()].some(s=>s.size!==2))throw Error("Non-manifold neck contour");
  const unseen=new Set(adjacency.keys()),loops:number[][]=[];
  while(unseen.size){
    const first=unseen.values().next().value as number,ring:number[]=[];
    let next=first,previous=-1;
    do{
      if(!unseen.delete(next))throw Error("Intersecting neck contour");
      ring.push(next);
      const n=[...adjacency.get(next)!].find(v=>v!==previous)!;previous=next;next=n;
    }while(next!==first);
    if(ring.length<3)throw Error("Degenerate neck contour");
    loops.push(ring);
  }
  return loops;
}
function area(p:ArrayLike<number>,ring:number[]){
  let a=0;
  for(let i=0;i<ring.length;i++){const u=point(p,ring[i]),v=point(p,ring[(i+1)%ring.length]);a+=u[0]*v[2]-v[0]*u[2];}
  return a*.5;
}
function orderRing(p:ArrayLike<number>,ring:number[]){
  const r=area(p,ring)>0?ring.slice():ring.slice().reverse();
  const center=r.reduce((a,i)=>{a[0]+=p[i*3]/r.length;a[2]+=p[i*3+2]/r.length;return a;},[0,0,0]);
  let start=0,score=-Infinity;
  for(let i=0;i<r.length;i++){const v=point(p,r[i]),x=v[0]-center[0],z=v[2]-center[2];const q=z/Math.max(1e-8,Math.hypot(x,z));if(q>score){score=q;start=i;}}
  return [...r.slice(start),...r.slice(0,start)];
}
/** Exact planar clipping of the real source triangles. Retains original
 * vertex slots for the existing Lab audit; adds welded intersection vertices
 * with interpolated normals and skin weights. Only the private preview uses it. */
export function clipHqAnatomicalNeck(body:HqHeroBody,p:ArrayLike<number>,n:ArrayLike<number>,j:ArrayLike<number>,w:ArrayLike<number>,indices:ArrayLike<number>):HqNeckBody{
  const count=p.length/3;
  if(n.length!==p.length||j.length!==count*4||w.length!==count*4)throw Error("Invalid neck source buffers");
  const frame=hqIdentityHeadFrame(body,p);
  const attempt=(cut:number):HqNeckBody=>{
    const positions=Array.from(p),normals=Array.from(n),joints=Array.from(j),weights=Array.from(w),out:number[]=[];
    const intersections=new Map<string,number>(),edges:[number,number][]=[];
    let splitTriangles=0;
    const cross=(a:number,b:number)=>{
      const u=point(p,a),v=point(p,b),t=(cut-u[1])/(v[1]-u[1]);
      const q:V3=[lerp(u[0],v[0],t),cut,lerp(u[2],v[2],t)];
      const key=q.map(x=>Math.round(x*1e6)).join(":");
      const old=intersections.get(key);if(old!==undefined)return old;
      const i=positions.length/3;intersections.set(key,i);positions.push(...q);
      const na=point(n,a),nb=point(n,b);
      normals.push(...unit([lerp(na[0],nb[0],t),lerp(na[1],nb[1],t),lerp(na[2],nb[2],t)]));
      const s=blendSkin(skinAt(j,w,a),skinAt(j,w,b),t);joints.push(...s.joints);weights.push(...s.weights);return i;
    };
    for(let i=0;i<indices.length;i+=3){
      const tri=[indices[i],indices[i+1],indices[i+2]],poly:number[]=[],crossings:number[]=[];
      for(let k=0;k<3;k++){
        const a=tri[k],b=tri[(k+1)%3],inside=p[a*3+1]<cut,other=p[b*3+1]<cut;
        if(inside)poly.push(a);
        if(inside!==other){const v=cross(a,b);poly.push(v);crossings.push(v);}
      }
      if(crossings.length===2&&crossings[0]!==crossings[1]){edges.push([crossings[0],crossings[1]]);splitTriangles++;}
      for(let k=1;k+1<poly.length;k++)if(new Set([poly[0],poly[k],poly[k+1]]).size===3)out.push(poly[0],poly[k],poly[k+1]);
    }
    const loops=hqBoundaryLoops(edges).sort((a,b)=>Math.abs(area(positions,b))-Math.abs(area(positions,a)));
    const main=loops[0],a=Math.abs(area(positions,main));
    if(a<1e-5||a>frame.width*frame.depth*1.25)throw Error("Implausible neck cross section");
    // A disconnected tiny source fragment may cross the cut; close it with
    // the same skin material, never leave an unrelated open boundary.
    for(const loop of loops.slice(1)){
      if(Math.abs(area(positions,loop))>a*.08)throw Error("Multiple substantial neck contours");
      const ring=orderRing(positions,loop);
      for(let k=1;k+1<ring.length;k++)out.push(ring[0],ring[k+1],ring[k]);
    }
    const removedTriangles=indices.length/3-out.length/3;
    if(removedTriangles<=0)throw Error("No original head replacement");
    return {positions,normals,joints,weights,indices:out,ring:orderRing(positions,main),cut,removedTriangles,splitTriangles};
  };
  // Pick a real, simple neck section close to the audited cut; report actual
  // chosen plane. Do not fall back to overlapping approximate collars.
  const errors:string[]=[];
  for(const offset of [.008,.013,.018,.023,.003,.028]){
    try{return attempt(HQ_HEAD_NECK_Y[body]+offset);}catch(e){errors.push(String(e));}
  }
  throw Error("No valid anatomical neck section: "+errors.join("; "));
}
function perimeter(p:ArrayLike<number>,ring:number[]){
  const length=[0];
  for(let i=0;i<ring.length;i++)length.push(length[i]+distance(point(p,ring[i]),point(p,ring[(i+1)%ring.length])));
  const total=length[length.length-1];
  if(total<1e-6)throw Error("Degenerate neck perimeter");
  return length.map(n=>n/total);
}
function sampleRing(p:ArrayLike<number>,ring:number[],length:number[],u:number){
  let i=0;while(i+1<ring.length&&length[i+1]<u)i++;
  const a=point(p,ring[i]),b=point(p,ring[(i+1)%ring.length]),t=(u-length[i])/Math.max(1e-8,length[i+1]-length[i]);
  return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)] as V3;
}
export function stitchHqAnatomicalNeck(fit:ReturnType<typeof fitHqAnatomicalHead>,body:HqNeckBody){
  const edgeCount=new Map<string,{edge:[number,number];count:number}>();
  for(let i=0;i<fit.indices.length;i+=3)for(let k=0;k<3;k++){
    const a=fit.indices[i+k],b=fit.indices[i+(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b);
    const old=edgeCount.get(key);if(old)old.count++;else edgeCount.set(key,{edge:[a,b],count:1});
  }
  const loops=hqBoundaryLoops([...edgeCount.values()].filter(e=>e.count===1).map(e=>e.edge));
  if(loops.length!==1)throw Error("Expected one authored head collar boundary");
  const positions=fit.positions.slice(),colors=fit.colors.slice(),neckBlend=fit.neckBlend.slice(),indices=fit.indices.slice();
  const head=orderRing(positions,loops[0]),hLength=perimeter(positions,head),bLength=perimeter(body.positions,body.ring);
  const baseCount=positions.length/3;
  const old=positions.slice(),morphs=[fit.blink.slice(),fit.smile.slice(),fit.open.slice()];
  const shifts=head.map((id,i)=>{
    const a=point(old,id),b=sampleRing(body.positions,body.ring,bLength,hLength[i]);
    return [b[0]-a[0],body.cut+.009-a[1],b[2]-a[2]] as V3;
  });
  const byId=new Map(head.map((id,i)=>[id,i]));
  for(let i=0;i<baseCount;i++){
    let k=byId.get(i),amount=1;
    if(k===undefined){
      let best=Infinity;
      for(let t=0;t<head.length;t++){const d=distance(point(old,i),point(old,head[t]));if(d<best){best=d;k=t;}}
      amount=Math.max(0,1-best/.035);amount=amount*amount*(3-2*amount);
    }
    if(!amount||k===undefined)continue;
    for(let c=0;c<3;c++){
      const delta=shifts[k][c]*amount;positions[i*3+c]+=delta;
      for(const morph of morphs)morph[i*3+c]+=delta;
    }
    if(byId.has(i))for(const morph of morphs)for(let c=0;c<3;c++)morph[i*3+c]=positions[i*3+c];
  }
  const seamPairs:{head:number;body:number}[]=[];
  for(const id of body.ring){
    const h=positions.length/3,p=point(body.positions,id);
    positions.push(...p);colors.push(1,1,1,1);neckBlend.push(0);
    for(const morph of morphs)morph.push(...p);seamPairs.push({head:h,body:id});
  }
  // Both loops have the same perimeter direction and start at the front.
  // Zipper the two unequal sample counts without skipping either edge.
  const firstBridge=indices.length;
  let a=0,b=0;
  while(a<head.length||b<body.ring.length){
    const h=head[a%head.length],s=baseCount+b%body.ring.length;
    if(b===body.ring.length||(a<head.length&&hLength[a+1]<=bLength[b+1])){
      indices.push(h,head[(a+1)%head.length],s);a++;
    }else{indices.push(h,baseCount+(b+1)%body.ring.length,s);b++;}
  }
  // The head source uses conventional OBJ outward winding. Check bridge
  // orientation against the radial direction in the neck plane.
  let score=0;
  const cx=body.ring.reduce((v,i)=>v+body.positions[i*3]/body.ring.length,0),
    cz=body.ring.reduce((v,i)=>v+body.positions[i*3+2]/body.ring.length,0);
  for(let i=firstBridge;i<indices.length;i+=3){
    const u=point(positions,indices[i]),v=point(positions,indices[i+1]),w=point(positions,indices[i+2]);
    const x=v.map((n,k)=>n-u[k]),y=w.map((n,k)=>n-u[k]);
    score+=(x[1]*y[2]-x[2]*y[1])*((u[0]+v[0]+w[0])/3-cx)+(x[0]*y[1]-x[1]*y[0])*((u[2]+v[2]+w[2])/3-cz);
  }
  if(score<0)for(let i=firstBridge;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  let maxBridgeEdge=0,maxCollarShift=0;
  for(const s of shifts)maxCollarShift=Math.max(maxCollarShift,Math.hypot(...s));
  for(let i=firstBridge;i<indices.length;i+=3)for(let k=0;k<3;k++)
    maxBridgeEdge=Math.max(maxBridgeEdge,distance(point(positions,indices[i+k]),point(positions,indices[i+(k+1)%3])));
  return {...fit,positions,indices,colors,neckBlend,blink:morphs[0],smile:morphs[1],open:morphs[2],seamPairs,
    bridgeTriangles:(indices.length-firstBridge)/3,headRingVertices:head.length,maxBridgeEdge,maxCollarShift};
}


type StitchedHead=ReturnType<typeof stitchHqAnatomicalNeck>;
const smooth01=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const cross3=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub3=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot3=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const triangleNormal=(p:ArrayLike<number>,a:number,b:number,c:number)=>cross3(sub3(point(p,b),point(p,a)),sub3(point(p,c),point(p,a)));
/** Intersect the actual retained triangles with a horizontal plane, then
 * sample the nearest positive ray intersection. No bounds-box ellipse or
 * arbitrary neck radius. Separate disconnected arm surfaces cannot win
 * over the nearer continuous neck cross section. */
export function sampleHqNeckSection(p:ArrayLike<number>,indices:ArrayLike<number>,y:number,center:readonly [number,number],count=48){
  const segments:[number,number,number,number][]=[];
  for(let i=0;i<indices.length;i+=3){
    const tri=[point(p,indices[i]),point(p,indices[i+1]),point(p,indices[i+2])],hits:number[][]=[];
    for(let k=0;k<3;k++){
      const a=tri[k],b=tri[(k+1)%3];
      if((a[1]<y)===(b[1]<y))continue;
      const t=(y-a[1])/(b[1]-a[1]);
      hits.push([lerp(a[0],b[0],t)-center[0],lerp(a[2],b[2],t)-center[1]]);
    }
    if(hits.length===2)segments.push([hits[0][0],hits[0][1],hits[1][0],hits[1][1]]);
  }
  return Array.from({length:count},(_,i)=>{
    const angle=i*2*Math.PI/count,dx=Math.cos(angle),dz=Math.sin(angle);
    let radius=Infinity;
    for(const [x,z,bx,bz] of segments){
      const vx=bx-x,vz=bz-z,den=dx*vz-dz*vx;
      if(Math.abs(den)<1e-12)continue;
      const t=(x*vz-z*vx)/den,u=(x*dz-z*dx)/den;
      if(t>1e-5&&u>=-1e-7&&u<=1+1e-7)radius=Math.min(radius,t);
    }
    return radius;
  });
}
/** Monotone cubic transition: preserve endpoint contour and bounded
 * longitudinal slopes instead of introducing a new collar bulge. */
export function hqNeckProfile(a:number,b:number,da:number,db:number,t:number,span:number){
  const secant=(b-a)/span;
  const slope=(d:number)=>secant===0||d*secant<=0?0:Math.sign(secant)*Math.min(Math.abs(d),1.5*Math.abs(secant));
  const m0=slope(da)*span,m1=slope(db)*span,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*a+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b+(t3-t2)*m1;
}
function sectionRadius(section:readonly number[],angle:number){
  const f=((angle/(2*Math.PI)%1+1)%1)*section.length,i=Math.floor(f),a=section[i],b=section[(i+1)%section.length];
  return Number.isFinite(a)&&Number.isFinite(b)?lerp(a,b,f-i):NaN;
}
export interface HqNeckFairingReport{
  readonly validDirections:number;readonly bodyVertices:number;readonly headVertices:number;
  readonly maxDisplacement:number;readonly minAreaRatio:number;readonly minNormalDot:number;
  readonly strength:number;readonly profileBefore:number;readonly profileAfter:number;
  readonly method:string;readonly trials:readonly {method:string;strength:number;area:number;normal:number;profile:number|null}[];
  readonly outerBefore:number;readonly outerAfter:number;
  readonly upperRearBefore:number;readonly upperRearAfter:number;
  readonly lowerSideBefore:number;readonly lowerSideAfter:number;
}
/** Lab-only bilateral radial fairing of the already closed neck. Keep Y,
 * joints, facial/eye/dental geometry and outer shoulder positions intact.
 * Derive a continuous target from actual lower-body and upper-head slices;
 * taper at both ends, and reject triangle collapse or reversal. The welded
 * seam is explicitly copied to both surfaces after the same deformation. */
export function fairHqAnatomicalNeck(fit:StitchedHead,body:HqNeckBody,finish?:{body:number[];head:number[]}){
  const bp=body.positions.slice(),hp=fit.positions.slice(),cut=body.cut;
  const center:[number,number]=[fit.frame.neckCenter[0],fit.frame.neckCenter[2]];
  const lower=cut-(finish? .042:.028),upper=cut+(finish? .043:.027),span=upper-lower;
  const lowerOuter=sampleHqNeckSection(bp,body.indices,lower-.009,center),
    lo=sampleHqNeckSection(bp,body.indices,lower,center),
    hi=sampleHqNeckSection(hp,fit.indices,upper,center),
    upperOuter=sampleHqNeckSection(hp,fit.indices,upper+.009,center);
  const valid=lo.map((a,i)=>[a,hi[i],lowerOuter[i],upperOuter[i]].every(n=>Number.isFinite(n)&&n>.003&&n<.16));
  const validDirections=valid.filter(Boolean).length;
  const target=(angle:number,y:number)=>{
    const f=((angle/(2*Math.PI)%1+1)%1)*lo.length,i=Math.floor(f);
    if(!valid[i]||!valid[(i+1)%lo.length])return NaN;
    const a=sectionRadius(lo,angle),b=sectionRadius(hi,angle);
    const da=(a-sectionRadius(lowerOuter,angle))/.009,db=(sectionRadius(upperOuter,angle)-b)/.009;
    return hqNeckProfile(a,b,da,db,(y-lower)/span,span);
  };
  // A vertex-by-vertex attraction to a guessed target radius can fold
  // skinny triangles or pull different radial layers in opposite directions.
  // Instead sample one continuous radial displacement field on the actual
  // surface and apply the same local scale to neighbouring vertices.
  const coreLevels=[-.020,-.012,-.004,.0001,.004,.012,.020];
  const outerLevels=[-.036,-.028,-.020,-.012,-.004,.0001,.004,.012,.020,.027,.035];
  const levels=[lower,...(finish?outerLevels:coreLevels).map(d=>cut+d),upper];
  const sections=levels.map(y=>y<cut?sampleHqNeckSection(bp,body.indices,y,center):sampleHqNeckSection(hp,fit.indices,y,center));
  const fields=(method:"local"|"broad"|"seam"|"upper"|"base")=>{
    const deltas=sections.map((s,k)=>s.map((radius,i)=>{
      if(k===0||k===sections.length-1||!Number.isFinite(radius)||radius<.003||radius>.16)return 0;
      const a=sections[k-1][i],b=sections[k+1][i],angle=i*2*Math.PI/s.length;
      let wanted:number;
      if(method==="broad")wanted=target(angle,levels[k]);
      else{
        if(![a,b].every(Number.isFinite))return 0;
        wanted=lerp(a,b,(levels[k]-levels[k-1])/(levels[k+1]-levels[k-1]));
        if(method==="seam")wanted=radius+(wanted-radius)*Math.exp(-(((levels[k]-cut)/.012)**2));
        if(method==="upper")wanted=radius+(wanted-radius)*Math.exp(-(((levels[k]-cut-.018)/.021)**2))*(.35+.65*Math.max(0,-Math.sin(angle)));
        if(method==="base")wanted=radius+(wanted-radius)*Math.exp(-(((levels[k]-cut+.020)/.022)**2))*(.35+.65*Math.abs(Math.cos(angle)));
      }
      return Number.isFinite(wanted)?Math.max(-.010,Math.min(.010,wanted-radius)):0;
    }));
    // Smooth in angle; valid neighbouring samples must not create hard
    // wedges where a ray is missing. All directions share a periodic field.
    return deltas.map(s=>s.map((v,i)=>(s[(i+s.length-2)%s.length]+4*s[(i+s.length-1)%s.length]+6*v+4*s[(i+1)%s.length]+s[(i+2)%s.length])/16));
  };
  const makeOffsets=(p:number[],indices:number[],head:boolean,field:number[][])=>{
    const out=new Float64Array(p.length),active=new Set(indices);
    const maxRadius=Math.max(...fit.frame.neckRadius)*1.8;
    for(const i of active){
      const [x,y,z]=point(p,i);if(y<=lower||y>=upper)continue;
      const dx=x-center[0],dz=z-center[1],radius=Math.hypot(dx,dz);
      if(radius<1e-5||radius>=maxRadius)continue;
      const angle=Math.atan2(dz,dx);
      let k=0;while(k+1<levels.length-1&&levels[k+1]<y)k++;
      const t=(y-levels[k])/(levels[k+1]-levels[k]);
      const reference=lerp(sectionRadius(sections[k],angle),sectionRadius(sections[k+1],angle),t);
      if(!Number.isFinite(reference)||reference<.003)continue;
      const correction=lerp(sectionRadius(field[k],angle),sectionRadius(field[k+1],angle),t);
      const morphDistance=head?Math.max(...[fit.blink,fit.smile,fit.open].map(m=>distance(point(m,i),point(p,i)))):0;
      const facial=1-smooth01(morphDistance/.00005);
      const radialFade=1-smooth01((radius-maxRadius*.72)/(maxRadius*.28));
      const layerFade=1-smooth01((Math.abs(radius-reference)-.008)/.026);
      // Beyond the original upper collar, protect the anterior jaw even
      // where authored morph deltas happen to be zero. Rear neck may still
      // relax; the skull, ears, lips and outer shoulder remain out of scope.
      const jawProtection=finish&&head?1-smooth01((y-cut-.020)/.013)*smooth01((dz/radius+.08)/.60):1;
      const scale=correction/reference*facial*radialFade*layerFade*jawProtection;
      const cap=finish? .004:.012;
      const delta=Math.max(-cap,Math.min(cap,radius*scale));
      out[i*3]=dx/radius*delta;out[i*3+2]=dz/radius*delta;
    }
    return out;
  };
  const apply=(p:number[],o:Float64Array,strength:number)=>p.map((n,i)=>n+o[i]*strength);
  const quality=(before:number[],after:number[],indices:number[],offset:Float64Array)=>{
    let minAreaRatio=1,minNormalDot=1;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if(![a,b,c].some(v=>offset[v*3]||offset[v*3+2]))continue;
      const n=triangleNormal(before,a,b,c),m=triangleNormal(after,a,b,c),l=Math.hypot(...n),q=Math.hypot(...m);
      if(l<1e-11)continue;
      minAreaRatio=Math.min(minAreaRatio,q/l);
      minNormalDot=Math.min(minNormalDot,dot3(n,m)/Math.max(1e-20,l*q));
    }
    return {minAreaRatio,minNormalDot};
  };
  const roughness=(b:number[],h:number[],levels=coreLevels,region:"all"|"upperRear"|"lowerSide"="all")=>{
    // The outer profile extends above and below the former correction
    // band. Regional scores expose rather than average away residual kinks.
    const sections=levels.map(d=>d<0?sampleHqNeckSection(b,body.indices,cut+d,center):sampleHqNeckSection(h,fit.indices,cut+d,center));
    let total=0,n=0;
    for(let k=1;k+1<levels.length;k++)for(let i=0;i<sections[k].length;i++){
      const angle=i*2*Math.PI/sections[k].length;
      if(region==="upperRear"&&(levels[k]<.004||Math.sin(angle)>-.25))continue;
      if(region==="lowerSide"&&(levels[k]>-.004||Math.abs(Math.cos(angle))<.55))continue;
      const a=sections[k-1][i],c=sections[k][i],d=sections[k+1][i];
      if(![a,c,d].every(Number.isFinite))continue;
      total+=Math.abs((c-a)/(levels[k]-levels[k-1])-(d-c)/(levels[k+1]-levels[k]));n++;
    }
    return n?total/n:0;
  };
  const profileBefore=roughness(bp,hp),outerBefore=roughness(bp,hp,outerLevels),
    upperRearBefore=roughness(bp,hp,outerLevels,"upperRear"),lowerSideBefore=roughness(bp,hp,outerLevels,"lowerSide");
  let strength=0,bodyPositions=bp,positions=hp,minAreaRatio=1,minNormalDot=1,profileAfter=profileBefore,
    outerAfter=outerBefore,upperRearAfter=upperRearBefore,lowerSideAfter=lowerSideBefore;
  let bestScore=finish?outerBefore+.4*profileBefore+.15*(upperRearBefore+lowerSideBefore):profileBefore;
  // Search alternative smooth displacement fields and progressively
  // smaller steps. Retain the same geometric safety and improvement gates.
  let method="none";
  const trials:{method:string;strength:number;area:number;normal:number;profile:number|null}[]=[];
  const candidates:("local"|"seam"|"broad"|"upper"|"base")[]=finish?["local","seam","upper","base","broad"]:["local","seam","broad"];
  for(const candidate of candidates){
    const field=fields(candidate),bo=makeOffsets(bp,body.indices,false,field),ho=makeOffsets(hp,fit.indices,true,field);
    for(const pair of fit.seamPairs)for(let k=0;k<3;k++)ho[pair.head*3+k]=bo[pair.body*3+k];
    for(const factor of (finish?[.75,.5,.25,.125,.0625,.03125]:[1,.5,.25,.125,.0625,.03125,.015625])){
      const b=apply(bp,bo,factor),h=apply(hp,ho,factor),bq=quality(bp,b,body.indices,bo),hq=quality(hp,h,fit.indices,ho);
      let area=Math.min(bq.minAreaRatio,hq.minAreaRatio),dot=Math.min(bq.minNormalDot,hq.minNormalDot);
      if(finish){
        // Check the cumulative deformation against the original stitched
        // geometry, not only against the previous iteration.
        const total=(p:number[],q:number[])=>Float64Array.from(q,(n,i)=>n-p[i]);
        const originalB=quality(finish.body,b,body.indices,total(finish.body,b));
        const originalH=quality(finish.head,h,fit.indices,total(finish.head,h));
        area=Math.min(area,originalB.minAreaRatio,originalH.minAreaRatio);
        dot=Math.min(dot,originalB.minNormalDot,originalH.minNormalDot);
      }
      if(area<.15||dot<.15){trials.push({method:candidate,strength:factor,area,normal:dot,profile:null});continue;}
      const profile=roughness(b,h);
      trials.push({method:candidate,strength:factor,area,normal:dot,profile});
      if(!finish){
        if(profile>=profileAfter-1e-8)continue;
        strength=factor;method=candidate;bodyPositions=b;positions=h;minAreaRatio=area;minNormalDot=dot;profileAfter=profile;
        outerAfter=roughness(b,h,outerLevels);upperRearAfter=roughness(b,h,outerLevels,"upperRear");lowerSideAfter=roughness(b,h,outerLevels,"lowerSide");
        break;
      }
      const outer=roughness(b,h,outerLevels),upperRear=roughness(b,h,outerLevels,"upperRear"),lowerSide=roughness(b,h,outerLevels,"lowerSide");
      const score=outer+.4*profile+.15*(upperRear+lowerSide);
      // Do not trade away the accepted Pass 3 collar continuity for a
      // nicer outer score. Evaluate all safe steps for the finishing pass.
      if(profile>profileBefore+1e-8||outer>=outerBefore-1e-8||score>=bestScore-1e-8)continue;
      strength=factor;method=candidate;bodyPositions=b;positions=h;minAreaRatio=area;minNormalDot=dot;profileAfter=profile;
      outerAfter=outer;upperRearAfter=upperRear;lowerSideAfter=lowerSide;bestScore=score;
    }
  }
  let bodyVertices=0,headVertices=0,maxDisplacement=0;
  const countChanges=(before:number[],after:number[])=>{
    let n=0;
    for(let i=0;i<before.length/3;i++){const d=distance(point(before,i),point(after,i));if(d>1e-8)n++;maxDisplacement=Math.max(maxDisplacement,d);}
    return n;
  };
  bodyVertices=countChanges(bp,bodyPositions);headVertices=countChanges(hp,positions);
  const morph=(p:number[])=>p.map((n,i)=>n+positions[i]-hp[i]);
  const blink=morph(fit.blink),smile=morph(fit.smile),open=morph(fit.open);
  // One shared seam point, not two almost-equal evaluations.
  for(const pair of fit.seamPairs)for(let k=0;k<3;k++){
    const v=bodyPositions[pair.body*3+k];
    positions[pair.head*3+k]=v;blink[pair.head*3+k]=v;smile[pair.head*3+k]=v;open[pair.head*3+k]=v;
  }
  updateHqNeckNormals(body,fit,bp,hp,bodyPositions,positions);
  let maxBridgeEdge=0;
  for(let i=fit.indices.length-fit.bridgeTriangles*3;i<fit.indices.length;i+=3)for(let k=0;k<3;k++)
    maxBridgeEdge=Math.max(maxBridgeEdge,distance(point(positions,fit.indices[i+k]),point(positions,fit.indices[i+(k+1)%3])));
  const fairing:HqNeckFairingReport={validDirections,bodyVertices,headVertices,maxDisplacement,minAreaRatio,minNormalDot,strength,profileBefore,profileAfter,method,trials,outerBefore,outerAfter,upperRearBefore,upperRearAfter,lowerSideBefore,lowerSideAfter};
  return {...fit,positions,blink,smile,open,maxBridgeEdge,fairing};
}

/** Pass 4 starts from the same deterministic Pass 3 candidate and only
 * accepts a bounded, independently measured additional improvement. */
export function finishHqAnatomicalNeck(stitched:StitchedHead,body:HqNeckBody){
  const original={body:body.positions.slice(),head:stitched.positions.slice()};
  const baseline=fairHqAnatomicalNeck(stitched,body);
  const final=fairHqAnatomicalNeck(baseline,body,original);
  return {...final,fairing:baseline.fairing,finishing:final.fairing};
}

function updateHqNeckNormals(body:HqNeckBody,fit:StitchedHead,bp:number[],hp:number[],bodyPositions:number[],positions:number[]){
  // Update local body normals from retained triangles. Match the source
  // orientation; merge both incident surfaces at the shared boundary.
  const accum=new Float64Array(bp.length),headAccum=new Float64Array(hp.length),affected=new Set<number>();
  const accumulate=(p:number[],ind:number[],out:Float64Array,originalNormals?:number[])=>{
    for(let i=0;i<ind.length;i+=3){
      const a=ind[i],b=ind[i+1],c=ind[i+2];let n=triangleNormal(p,a,b,c);
      if(originalNormals){
        const reference:V3=[0,0,0];
        for(const v of [a,b,c])for(let k=0;k<3;k++)reference[k]+=originalNormals[v*3+k];
        if(dot3(n,reference)<0)n=n.map(v=>-v) as V3;
        if([a,b,c].some(v=>distance(point(bp,v),point(p,v))>1e-8))for(const v of [a,b,c])affected.add(v);
      }
      for(const v of [a,b,c])for(let k=0;k<3;k++)out[v*3+k]+=n[k];
    }
  };
  accumulate(bodyPositions,body.indices,accum,body.normals);accumulate(positions,fit.indices,headAccum);
  const normals=body.normals.slice();
  for(const i of affected){
    const n=point(accum,i);if(Math.hypot(...n)>1e-12)normals.splice(i*3,3,...unit(n));
  }
  for(const pair of fit.seamPairs){
    const a=unit(point(accum,pair.body)),b=unit(point(headAccum,pair.head));
    const n:V3=[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
    if(Math.hypot(...n)>1e-8)normals.splice(pair.body*3,3,...unit(n));
  }
  // The head attachment uses the corrected ring weights/positions/normals;
  // the source mesh and its unused original head vertices stay untouched.
  body.positions=bodyPositions;body.normals=normals;
}

type HqContourMeasurements={front:number;rear:number;side:number;frontSpike:number;frontRidge:number;frontProfileSamples:number;frontSamples:number;rearSamples:number;sideSamples:number};
export interface HqNeckContourReport{
  readonly before:HqContourMeasurements;readonly after:HqContourMeasurements;
  readonly strength:number;readonly bodyVertices:number;readonly headVertices:number;
  readonly maxDisplacement:number;readonly minAreaRatio:number;readonly minNormalDot:number;
  readonly stages:readonly {region:string;method:string;strength:number}[];
  readonly trials:readonly {region:string;method:string;strength:number;area:number;normal:number;measurements:HqContourMeasurements|null}[];
}
const neckWindow=(y:number,a:number,b:number,c:number,d:number)=>smooth01((y-a)/(b-a))*(1-smooth01((y-c)/(d-c)));
/** Directional shape correction in the existing anatomical coordinate frame
 * (+Z anterior, -Z posterior). Only the neck is affected, never the skull
 * or outer shoulders. The male side field is intentionally body-specific. */
export function hqNeckContourInset(body:HqHeroBody,y:number,angle:number){
  const front=Math.max(0,Math.sin(angle))**4,rear=Math.max(0,-Math.sin(angle))**4,side=Math.abs(Math.cos(angle))**4;
  return (body==="female"?.0055:.0032)*front*neckWindow(y,-.020,-.006,.027,.039)
    +.0044*rear*neckWindow(y,-.015,.002,.033,.047)
    +(body==="male"?.0038:0)*side*neckWindow(y,-.046,-.030,.006,.026);
}
/** Sample the actual forward silhouette at parallel sagittal planes.
 * Unlike a nearest radial hit this stays on the anterior envelope even
 * when the old collar center falls outside an upper cross section. */
export function sampleHqNeckFront(p:ArrayLike<number>,indices:ArrayLike<number>,y:number,xs:readonly number[],direction:1|-1=1){
  const result=xs.map(()=>-Infinity);
  for(let i=0;i<indices.length;i+=3){
    const tri=[point(p,indices[i]),point(p,indices[i+1]),point(p,indices[i+2])],hits:number[][]=[];
    for(let k=0;k<3;k++){
      const a=tri[k],b=tri[(k+1)%3];if((a[1]<y)===(b[1]<y))continue;
      const t=(y-a[1])/(b[1]-a[1]);hits.push([lerp(a[0],b[0],t),lerp(a[2],b[2],t)]);
    }
    if(hits.length!==2)continue;
    const [a,b]=hits;
    for(let j=0;j<xs.length;j++){
      const x=xs[j];if(x<Math.min(a[0],b[0])-1e-10||x>Math.max(a[0],b[0])+1e-10)continue;
      const z=Math.abs(b[0]-a[0])<1e-10?Math.max(direction*a[1],direction*b[1]):direction*lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));
      result[j]=Math.max(result[j],z);
    }
  }
  return result;
}
const frontLevels=[-.024,-.018,-.012,-.006,.0001,.006,.012,.018,.024,.030,.036,.042];
const frontXs=(fit:StitchedHead)=>[-.36,-.18,0,.18,.36].map(t=>fit.frame.neckCenter[0]+t*fit.frame.neckRadius[0]);
function frontProfiles(fit:StitchedHead,body:HqNeckBody,b:number[],h:number[]){
  const xs=frontXs(fit);
  return frontLevels.map(d=>d<0?sampleHqNeckFront(b,body.indices,body.cut+d,xs):sampleHqNeckFront(h,fit.indices,body.cut+d,xs));
}
function frontPeaks(profiles:number[][]){
  return profiles.map((row,k)=>row.map((z,i)=>{
    if(!k||k===profiles.length-1||!Number.isFinite(z))return 0;
    const a=profiles[k-1][i],b=profiles[k+1][i];
    if(!Number.isFinite(a)||!Number.isFinite(b))return 0;
    return Math.max(0,z-lerp(a,b,(frontLevels[k]-frontLevels[k-1])/(frontLevels[k+1]-frontLevels[k-1])));
  }));
}
function measureHqNeckContour(fit:StitchedHead,body:HqNeckBody,b:number[],h:number[]){
  const center:[number,number]=[fit.frame.neckCenter[0],fit.frame.neckCenter[2]],cut=body.cut;
  const levels=[-.036,-.030,-.024,-.018,-.012,-.006,.0001,.006,.012,.018,.024,.030,.036,.042];
  const sections=levels.map(d=>d<0?sampleHqNeckSection(b,body.indices,cut+d,center):sampleHqNeckSection(h,fit.indices,cut+d,center));
  let front=0,rear=0,side=0,frontSamples=0,rearSamples=0,sideSamples=0;
  for(let k=0;k<levels.length;k++)for(let i=0;i<sections[k].length;i++){
    const r=sections[k][i],d=levels[k],angle=i*2*Math.PI/sections[k].length;
    if(!Number.isFinite(r)||r<=.003||r>=.16)continue;
    if(Math.sin(angle)>.75&&d>=-.006&&d<=.030){front+=r;frontSamples++;}
    if(Math.sin(angle)<-.75&&d>=.0001&&d<=.036){rear+=r;rearSamples++;}
    if(Math.abs(Math.cos(angle))>.8&&d>=-.030&&d<=.006){side+=r;sideSamples++;}
  }
  const profiles=frontProfiles(fit,body,b,h),peaks=frontPeaks(profiles);
  let frontSpike=0,frontRidge=0,frontProfileSamples=0;
  for(let k=1;k+1<frontLevels.length;k++){
    if(frontLevels[k]<-.012||frontLevels[k]>.030)continue;
    for(let i=0;i<profiles[k].length;i++){
      if(![profiles[k-1][i],profiles[k][i],profiles[k+1][i]].every(Number.isFinite))continue;
      frontSpike=Math.max(frontSpike,peaks[k][i]);frontRidge+=peaks[k][i];frontProfileSamples++;
    }
  }
  return {front:front/Math.max(1,frontSamples),rear:rear/Math.max(1,rearSamples),side:side/Math.max(1,sideSamples),frontSpike,frontRidge:frontRidge/Math.max(1,frontProfileSamples),frontProfileSamples,frontSamples,rearSamples,sideSamples};
}
/** Final owner-directed silhouette polish on top of the exact Pass 4
 * baseline. Smooth directional insets address the visible throat ridge,
 * rear fullness and male lateral bulk directly, rather than optimizing an
 * undirected average curvature score for a third time. */
export function polishHqAnatomicalNeck(stitched:StitchedHead,body:HqNeckBody,kind:HqHeroBody){
  const originalB=body.positions.slice(),originalH=stitched.positions.slice();
  const fit=finishHqAnatomicalNeck(stitched,body),bp=body.positions.slice(),hp=fit.positions.slice(),cut=body.cut;
  const center:[number,number]=[fit.frame.neckCenter[0],fit.frame.neckCenter[2]];
  const levels=[-.046,-.036,-.030,-.024,-.018,-.012,-.006,.0001,.006,.012,.018,.024,.030,.036,.042,.047];
  type Region="front"|"rear"|"side";
  type Method="balanced"|"ridge"|"broad";
  const offsets=(p:number[],indices:number[],head:boolean,region:Region,method:Method,sections:number[][],profiles:number[][],peaks:number[][])=>{
    const out=new Float64Array(p.length),active=new Set(indices),limit=Math.max(...fit.frame.neckRadius)*1.8;
    const xs=frontXs(fit);
    for(const i of active){
      const [x,y,z]=point(p,i),d=y-cut;if(d<=levels[0]||d>=levels[levels.length-1])continue;
      const dx=x-center[0],dz=z-center[1],radius=Math.hypot(dx,dz);
      if(radius<1e-5||radius>=limit)continue;
      const angle=Math.atan2(dz,dx);let k=0;
      while(k+1<levels.length-1&&levels[k+1]<d)k++;
      const t=(d-levels[k])/(levels[k+1]-levels[k]);
      const reference=lerp(sectionRadius(sections[k],angle),sectionRadius(sections[k+1],angle),t);
      const expressive=head?Math.max(...[fit.blink,fit.smile,fit.open].map(m=>distance(point(m,i),point(fit.positions,i)))):0;
      const face=1-smooth01(expressive/.00005);
      const jaw=head?1-smooth01((d-.029)/.012)*smooth01((dz/radius+.08)/.60):1;
      const edge=1-smooth01((radius-limit*.72)/(limit*.28));
      if(region==="front"){
        if(d<=frontLevels[0]||d>=frontLevels[frontLevels.length-1]||dz<=0)continue;
        let j=0;while(j+1<frontLevels.length-1&&frontLevels[j+1]<d)j++;
        const u=(d-frontLevels[j])/(frontLevels[j+1]-frontLevels[j]);
        const column=Math.max(0,Math.min(xs.length-1,(x-xs[0])/(xs[1]-xs[0])));
        const c=Math.min(xs.length-2,Math.floor(column)),v=column-c;
        const sample=(rows:number[][])=>lerp(lerp(rows[j][c],rows[j][c+1],v),lerp(rows[j+1][c],rows[j+1][c+1],v),u);
        const surface=sample(profiles),peak=sample(peaks);
        if(!Number.isFinite(surface)||!Number.isFinite(peak))continue;
        const anterior=Math.max(0,dz/radius)**4;
        const layer=1-smooth01((Math.abs(z-surface)-.004)/.019);
        const broad=(kind==="female"?.0055:.0032)*neckWindow(d,-.020,-.006,.027,.039);
        const ridge=Math.min(.006,peak*(kind==="female"?1.5:1))*neckWindow(d,-.018,-.006,.027,.039);
        const wanted=method==="ridge"?ridge+.35*broad:method==="broad"?broad:.65*broad+ridge;
        // A sagittal displacement follows the actual anterior surface;
        // it does not artificially pull the lateral throat inward.
        out[i*3+2]=-Math.min(.006,wanted*anterior*face*jaw*edge*layer);
        continue;
      }
      if(!Number.isFinite(reference)||reference<.003)continue;
      const layer=1-smooth01((Math.abs(radius-reference)-.008)/.026);
      const amount=region==="rear"?.0044*Math.max(0,-Math.sin(angle))**4*neckWindow(d,-.015,.002,.033,.047)
        :.0038*Math.abs(Math.cos(angle))**4*neckWindow(d,-.046,-.030,.006,.026);
      const delta=-Math.min(.006,amount*radius/reference*face*jaw*edge*layer);
      out[i*3]=dx/radius*delta;out[i*3+2]=dz/radius*delta;
    }
    return out;
  };
  const before=measureHqNeckContour(fit,body,bp,hp);
  const quality=(base:number[],p:number[],ind:number[])=>{
    let area=1,normal=1;
    for(let i=0;i<ind.length;i+=3){
      const a=ind[i],b=ind[i+1],c=ind[i+2];
      if(![a,b,c].some(v=>p[v*3]!==base[v*3]||p[v*3+2]!==base[v*3+2]))continue;
      const n=triangleNormal(base,a,b,c),m=triangleNormal(p,a,b,c),l=Math.hypot(...n),q=Math.hypot(...m);
      if(l<1e-11)continue;
      area=Math.min(area,q/l);normal=Math.min(normal,dot3(n,m)/Math.max(1e-20,l*q));
    }
    return {area,normal};
  };
  let strength=0,bodyPositions=bp,positions=hp,after=before,minAreaRatio=1,minNormalDot=1;
  const trials:HqNeckContourReport["trials"][number][]=[],stages:HqNeckContourReport["stages"][number][]=[];
  const regions:Region[]=kind==="male"?["front","rear","side"]:["front","rear"];
  const sameSamples=(a:HqContourMeasurements,b:HqContourMeasurements)=>a.frontSamples===b.frontSamples&&a.rearSamples===b.rearSamples&&a.sideSamples===b.sideSamples&&a.frontProfileSamples===b.frontProfileSamples;
  for(const region of regions){
    const baseB=bodyPositions,baseH=positions,baseline=after;
    const sections=levels.map(d=>d<0?sampleHqNeckSection(baseB,body.indices,cut+d,center):sampleHqNeckSection(baseH,fit.indices,cut+d,center));
    const profiles=frontProfiles(fit,body,baseB,baseH),peaks=frontPeaks(profiles);
    let winner=0,winnerMethod="",best=Infinity;
    const methods:Method[]=region==="front"?["balanced","ridge","broad"]:["balanced"];
    for(const method of methods){
      const bo=offsets(baseB,body.indices,false,region,method,sections,profiles,peaks),ho=offsets(baseH,fit.indices,true,region,method,sections,profiles,peaks);
      for(const pair of fit.seamPairs)for(let k=0;k<3;k++)ho[pair.head*3+k]=bo[pair.body*3+k];
      for(const factor of [1,.75,.5,.375,.25,.125,.0625,.03125]){
        const b=baseB.map((n,i)=>n+bo[i]*factor),h=baseH.map((n,i)=>n+ho[i]*factor);
        const bounded=(a:number[],p:number[])=>{for(let i=0;i<a.length/3;i++)if(distance(point(a,i),point(p,i))>.0061)return false;return true;};
        if(!bounded(bp,b)||!bounded(hp,h))continue;
        const checks=[quality(baseB,b,body.indices),quality(baseH,h,fit.indices),quality(originalB,b,body.indices),quality(originalH,h,fit.indices)];
        const area=Math.min(...checks.map(q=>q.area)),normal=Math.min(...checks.map(q=>q.normal));
        if(area<.15||normal<.15){trials.push({region,method,strength:factor,area,normal,measurements:null});continue;}
        const m=measureHqNeckContour(fit,body,b,h);trials.push({region,method,strength:factor,area,normal,measurements:m});
        if(!sameSamples(baseline,m))continue;
        if(m.frontSpike>baseline.frontSpike+.0001||m.frontRidge>baseline.frontRidge+.00002)continue;
        if(region==="front"&&(m.front>=baseline.front-1e-6||m.frontRidge>=baseline.frontRidge-1e-7))continue;
        if(region==="rear"&&(m.rear>=baseline.rear-1e-6||m.front>baseline.front+.00005))continue;
        if(region==="side"&&(m.side>=baseline.side-1e-6||m.front>baseline.front+.00005||m.rear>baseline.rear+.00005))continue;
        const score=region==="front"?m.front+4*m.frontRidge+m.frontSpike:region==="rear"?m.rear:m.side;
        if(score>=best)continue;
        winner=factor;winnerMethod=method;best=score;bodyPositions=b;positions=h;after=m;minAreaRatio=area;minNormalDot=normal;
      }
    }
    stages.push({region,method:winnerMethod,strength:winner});strength=Math.max(strength,winner);
  }
  let bodyVertices=0,headVertices=0,maxDisplacement=0;
  const count=(a:number[],b:number[])=>{
    let n=0;
    for(let i=0;i<a.length/3;i++){const d=distance(point(a,i),point(b,i));if(d>1e-8)n++;maxDisplacement=Math.max(maxDisplacement,d);}
    return n;
  };
  bodyVertices=count(bp,bodyPositions);headVertices=count(hp,positions);
  const morph=(p:number[])=>p.map((n,i)=>n+(positions[i]-hp[i]));
  const blink=morph(fit.blink),smile=morph(fit.smile),open=morph(fit.open);
  for(const pair of fit.seamPairs)for(let k=0;k<3;k++){
    const v=bodyPositions[pair.body*3+k];
    positions[pair.head*3+k]=v;blink[pair.head*3+k]=v;smile[pair.head*3+k]=v;open[pair.head*3+k]=v;
  }
  if(strength)updateHqNeckNormals(body,fit,bp,hp,bodyPositions,positions);
  let maxBridgeEdge=0;
  for(let i=fit.indices.length-fit.bridgeTriangles*3;i<fit.indices.length;i+=3)for(let k=0;k<3;k++)
    maxBridgeEdge=Math.max(maxBridgeEdge,distance(point(positions,fit.indices[i+k]),point(positions,fit.indices[i+(k+1)%3])));
  const contour:HqNeckContourReport={before,after,strength,bodyVertices,headVertices,maxDisplacement,minAreaRatio,minNormalDot,stages,trials};
  return {...fit,positions,blink,smile,open,maxBridgeEdge,contour};
}

type HqSagittalMetrics={depth:number;rearBend:number;rearNotch:number;frontRidge:number;depthSamples:number;bendSamples:number};
export interface HqSagittalReport{
  readonly before:HqSagittalMetrics;readonly after:HqSagittalMetrics;
  readonly method:string;readonly strength:number;readonly maxDisplacement:number;
  readonly maxFrontShift:number;readonly maxLateralShift:number;
  readonly minAreaRatio:number;readonly minNormalDot:number;readonly bodyVertices:number;readonly headVertices:number;
  readonly trials:readonly {method:string;strength:number;area:number;normal:number;metrics:HqSagittalMetrics|null;frontShift:number|null}[];
}
const sagittalLevels=[-.024,-.018,-.012,-.006,.0001,.006,.012,.018,.024,.030,.036,.042,.048,.054,.060];
type SagittalSections={front:number[][];rear:number[][]};
function sagittalSections(fit:StitchedHead,body:HqNeckBody,b:number[],h:number[]):SagittalSections{
  const xs=frontXs(fit);
  const sample=(direction:1|-1)=>sagittalLevels.map(d=>sampleHqNeckFront(d<0?b:h,d<0?body.indices:fit.indices,body.cut+d,xs,direction));
  return {front:sample(1),rear:sample(-1)};
}
/** Outward posterior extent is -Z. Positive chord deficit describes
 * an inward notch, not an outward bulge. Use a spacing-aware chord. */
export function hqSagittalChordDeficit(a:number,r:number,b:number,t:number){
  return lerp(a,b,t)-r;
}
function sagittalMetrics(s:SagittalSections):HqSagittalMetrics{
  let depth=0,rearBend=0,rearNotch=0,frontRidge=0,depthSamples=0,bendSamples=0;
  for(let k=1;k+1<sagittalLevels.length;k++){
    const y=sagittalLevels[k],t=(y-sagittalLevels[k-1])/(sagittalLevels[k+1]-sagittalLevels[k-1]);
    for(let i=0;i<s.front[k].length;i++){
      const f=s.front[k][i],r=s.rear[k][i];
      if(y>=.0001&&y<=.030&&Number.isFinite(f)&&Number.isFinite(r)&&f+r>.005){depth+=f+r;depthSamples++;}
      if(y<-.006||y>.048)continue;
      const a=s.rear[k-1][i],b=s.rear[k+1][i];
      if(![a,r,b].every(Number.isFinite))continue;
      const deficit=hqSagittalChordDeficit(a,r,b,t);
      rearBend+=Math.abs(deficit);rearNotch+=Math.max(0,deficit);bendSamples++;
      const fa=s.front[k-1][i],fb=s.front[k+1][i];
      if([fa,f,fb].every(Number.isFinite))frontRidge=Math.max(frontRidge,-hqSagittalChordDeficit(fa,f,fb,t));
    }
  }
  return {depth:depth/Math.max(1,depthSamples),rearBend:rearBend/Math.max(1,bendSamples),rearNotch:rearNotch/Math.max(1,bendSamples),frontRidge,depthSamples,bendSamples};
}
/** Preserve #536 and correct depth in the sagittal plane, not X width.
 * Fair the actual rear envelope, preferentially filling the concave nape
 * instead of further thinning it. Male front/side bulk correction stays. */
export function finishHqSagittalNeck(stitched:StitchedHead,body:HqNeckBody,kind:HqHeroBody){
  const originalB=body.positions.slice(),originalH=stitched.positions.slice();
  const fit=polishHqAnatomicalNeck(stitched,body,kind),bp=body.positions.slice(),hp=fit.positions.slice(),cut=body.cut;
  const center=fit.frame.neckCenter,xs=frontXs(fit),sections=sagittalSections(fit,body,bp,hp),before=sagittalMetrics(sections);
  type Method="local"|"wide"|"notch"|"depth";
  const makeField=(method:Method)=>sections.rear.map((row,k)=>row.map((r,i)=>{
    const y=sagittalLevels[k];
    if(k===0||k===sagittalLevels.length-1||!Number.isFinite(r))return 0;
    const a=sections.rear[k-1][i],b=sections.rear[k+1][i];
    if(!Number.isFinite(a)||!Number.isFinite(b))return 0;
    const t=(y-sagittalLevels[k-1])/(sagittalLevels[k+1]-sagittalLevels[k-1]);
    let delta=hqSagittalChordDeficit(a,r,b,t);
    if(method==="wide"||method==="depth"){
      const lo=Math.max(0,k-2),hi=Math.min(sagittalLevels.length-1,k+2),l=sections.rear[lo][i],h=sections.rear[hi][i];
      if(Number.isFinite(l)&&Number.isFinite(h))delta=hqSagittalChordDeficit(l,r,h,(y-sagittalLevels[lo])/(sagittalLevels[hi]-sagittalLevels[lo]));
    }
    if(method==="notch"||method==="depth")delta=Math.max(0,delta);
    const fill=kind==="female"?(method==="depth"?.0035:.0018)*neckWindow(y,-.018,.0001,.028,.052):0;
    return Math.max(-.004,Math.min(.004,delta*.9+fill))*neckWindow(y,-.024,-.006,.042,.060);
  })).map(row=>row.map((v,i)=>(row[Math.max(0,i-1)]+2*v+row[Math.min(row.length-1,i+1)])/4));
  const offsets=(p:number[],indices:number[],head:boolean,field:number[][])=>{
    const out=new Float64Array(p.length),active=new Set(indices),limit=Math.max(...fit.frame.neckRadius)*1.8;
    for(const i of active){
      const [x,y,z]=point(p,i),d=y-cut;if(d<=sagittalLevels[0]||d>=sagittalLevels[sagittalLevels.length-1])continue;
      const dx=x-center[0],dz=z-center[2],radius=Math.hypot(dx,dz);
      if(radius<1e-5||radius>=limit||dz>=0)continue;
      const expressive=head?Math.max(...[fit.blink,fit.smile,fit.open].map(m=>distance(point(m,i),point(fit.positions,i)))):0;
      const face=1-smooth01(expressive/.00005);
      const edge=1-smooth01((radius-limit*.72)/(limit*.28));
      let k=0;while(k+1<sagittalLevels.length-1&&sagittalLevels[k+1]<d)k++;
      const t=(d-sagittalLevels[k])/(sagittalLevels[k+1]-sagittalLevels[k]);
      const column=Math.max(0,Math.min(xs.length-1,(x-xs[0])/(xs[1]-xs[0])));
      const c=Math.min(xs.length-2,Math.floor(column)),v=column-c;
      const sample=(rows:number[][])=>lerp(lerp(rows[k][c],rows[k][c+1],v),lerp(rows[k+1][c],rows[k+1][c+1],v),t);
      const rear=sample(sections.rear),amount=sample(field);
      if(!Number.isFinite(rear)||!Number.isFinite(amount))continue;
      const layer=1-smooth01((Math.abs(-z-rear)-.004)/.020);
      const posterior=Math.max(0,-dz/radius)**2;
      out[i*3+2]=-Math.max(-.004,Math.min(.004,amount*posterior*layer*face*edge));
    }
    return out;
  };
  const quality=(base:number[],p:number[],ind:number[])=>{
    let area=1,normal=1;
    for(let i=0;i<ind.length;i+=3){
      const a=ind[i],b=ind[i+1],c=ind[i+2];
      if(![a,b,c].some(v=>p[v*3]!==base[v*3]||p[v*3+2]!==base[v*3+2]))continue;
      const n=triangleNormal(base,a,b,c),m=triangleNormal(p,a,b,c),l=Math.hypot(...n),q=Math.hypot(...m);
      if(l<1e-11)continue;
      area=Math.min(area,q/l);normal=Math.min(normal,dot3(n,m)/Math.max(1e-20,l*q));
    }
    return {area,normal};
  };
  const trials:HqSagittalReport["trials"][number][]=[];
  let positions=hp,bodyPositions=bp,after=before,strength=0,method="none",minAreaRatio=1,minNormalDot=1,maxFrontShift=0,best=Infinity;
  for(const candidate of (kind==="female"?["local","wide","notch","depth"]:["local","wide","notch"]) as Method[]){
    const field=makeField(candidate),bo=offsets(bp,body.indices,false,field),ho=offsets(hp,fit.indices,true,field);
    for(const pair of fit.seamPairs)for(let k=0;k<3;k++)ho[pair.head*3+k]=bo[pair.body*3+k];
    for(const factor of [1,.75,.5,.375,.25,.125,.0625]){
      const b=bp.map((n,i)=>n+bo[i]*factor),h=hp.map((n,i)=>n+ho[i]*factor);
      const checks=[quality(bp,b,body.indices),quality(hp,h,fit.indices),quality(originalB,b,body.indices),quality(originalH,h,fit.indices)];
      const area=Math.min(...checks.map(q=>q.area)),normal=Math.min(...checks.map(q=>q.normal));
      if(area<.15||normal<.15){trials.push({method:candidate,strength:factor,area,normal,metrics:null,frontShift:null});continue;}
      const s=sagittalSections(fit,body,b,h),m=sagittalMetrics(s);
      let frontShift=0,matched=true;
      for(let k=0;k<s.front.length;k++)for(let i=0;i<s.front[k].length;i++){
        const a=sections.front[k][i],v=s.front[k][i];
        if(Number.isFinite(a)!==Number.isFinite(v)){matched=false;continue;}
        if(Number.isFinite(a))frontShift=Math.max(frontShift,Math.abs(a-v));
      }
      trials.push({method:candidate,strength:factor,area,normal,metrics:m,frontShift});
      if(!matched||m.depthSamples!==before.depthSamples||m.bendSamples!==before.bendSamples||frontShift>.00015||m.frontRidge>before.frontRidge+.0001)continue;
      if(m.rearBend>=before.rearBend-1e-7||m.rearNotch>before.rearNotch+1e-7)continue;
      if(kind==="female"?m.depth<=before.depth+.00015:Math.abs(m.depth-before.depth)>.002)continue;
      const score=m.rearBend+m.rearNotch*.5-(kind==="female"?.15*(m.depth-before.depth):0);
      if(score>=best)continue;
      best=score;strength=factor;method=candidate;positions=h;bodyPositions=b;after=m;minAreaRatio=area;minNormalDot=normal;maxFrontShift=frontShift;
    }
  }
  let bodyVertices=0,headVertices=0,maxDisplacement=0,maxLateralShift=0;
  const count=(a:number[],b:number[])=>{
    let n=0;for(let i=0;i<a.length/3;i++){
      const d=distance(point(a,i),point(b,i));if(d>1e-8)n++;
      maxDisplacement=Math.max(maxDisplacement,d);maxLateralShift=Math.max(maxLateralShift,Math.abs(a[i*3]-b[i*3]));
    }return n;
  };
  bodyVertices=count(bp,bodyPositions);headVertices=count(hp,positions);
  const morph=(p:number[])=>p.map((n,i)=>n+(positions[i]-hp[i]));
  const blink=morph(fit.blink),smile=morph(fit.smile),open=morph(fit.open);
  for(const pair of fit.seamPairs)for(let k=0;k<3;k++){
    const v=bodyPositions[pair.body*3+k];
    positions[pair.head*3+k]=v;blink[pair.head*3+k]=v;smile[pair.head*3+k]=v;open[pair.head*3+k]=v;
  }
  if(strength)updateHqNeckNormals(body,fit,bp,hp,bodyPositions,positions);
  let maxBridgeEdge=0;
  for(let i=fit.indices.length-fit.bridgeTriangles*3;i<fit.indices.length;i+=3)for(let k=0;k<3;k++)
    maxBridgeEdge=Math.max(maxBridgeEdge,distance(point(positions,fit.indices[i+k]),point(positions,fit.indices[i+(k+1)%3])));
  const sagittal:HqSagittalReport={before,after,method,strength,maxDisplacement,maxFrontShift,maxLateralShift,minAreaRatio,minNormalDot,bodyVertices,headVertices,trials};
  return {...fit,positions,blink,smile,open,maxBridgeEdge,sagittal};
}

/** Female Lab collar shading recovery. The retained Tripo body has split
 * vertices and inconsistent local normals around the low-poly neckline.
 * Accumulate incident face normals at coincident positions across both
 * surfaces, then gently filter nearby, similarly oriented samples.
 * No positions, topology, skin weights, UVs or expression deltas change. */
export function smoothHqFemaleNeckNormals(body:HqNeckBody,headPositions:number[],headIndices:number[],headNormals:number[],seamPairs:readonly {head:number;body:number}[],center:readonly number[]){
  type Group={p:V3;weight:number;sum:V3;ref:V3;members:{head:boolean;i:number}[];normal:V3};
  const groups=new Map<string,Group>(),bodyMap=new Map<number,Group>(),headMap=new Map<number,Group>();
  const factor=(p:V3)=>{
    const y=p[1]-body.cut,r=Math.hypot(p[0]-center[0],p[2]-center[2]);
    return smooth01((y+.095)/.036)*(1-smooth01((y-.016)/.018))*(1-smooth01((r-.078)/.065));
  };
  const collect=(positions:number[],indices:number[],normals:number[],head:boolean,map:Map<number,Group>)=>{
    for(const i of new Set(indices)){
      const p=point(positions,i),weight=factor(p);
      if(weight<=0)continue;
      const key=p.map(v=>Math.round(v*100000)).join(":");
      let group=groups.get(key);
      if(!group){group={p,weight,sum:[0,0,0],ref:[0,0,0],members:[],normal:[0,0,0]};groups.set(key,group);}
      group.members.push({head,i});map.set(i,group);
      const n=point(normals,i);for(let k=0;k<3;k++)group.ref[k]+=n[k];
    }
    for(let t=0;t<indices.length;t+=3){
      const ids=[indices[t],indices[t+1],indices[t+2]];
      if(!ids.some(i=>map.has(i)))continue;
      const [a,b,c]=ids,raw=triangleNormal(positions,a,b,c);
      if(Math.hypot(...raw)<1e-12)continue;
      let n=unit(raw);const reference:V3=[0,0,0];
      for(const i of ids){const q=point(normals,i);for(let k=0;k<3;k++)reference[k]+=q[k];}
      if(dot3(n,reference)<0)n=n.map(v=>-v) as V3;
      for(let k=0;k<3;k++){
        const group=map.get(ids[k]);if(!group)continue;
        const p=point(positions,ids[k]),q=point(positions,ids[(k+1)%3]),r=point(positions,ids[(k+2)%3]);
        const u=unit(q.map((v,j)=>v-p[j]) as V3),v=unit(r.map((w,j)=>w-p[j]) as V3);
        const angle=Math.acos(Math.max(-1,Math.min(1,dot3(u,v))));
        for(let j=0;j<3;j++)group.sum[j]+=n[j]*angle;
      }
    }
  };
  collect(body.positions,body.indices,body.normals,false,bodyMap);
  collect(headPositions,headIndices,headNormals,true,headMap);
  const samples=[...groups.values()];
  for(const g of samples)g.normal=unit(Math.hypot(...g.sum)>1e-8?g.sum:g.ref);
  const filtered=samples.map(g=>{
    const sum=g.normal.map(v=>v*2) as V3;
    for(const q of samples){
      if(q===g)continue;
      const d=distance(g.p,q.p),alignment=dot3(g.normal,q.normal);
      if(d>=.018||alignment<=.35)continue;
      const w=(1-smooth01(d/.018))*smooth01((alignment-.35)/.65);
      for(let k=0;k<3;k++)sum[k]+=q.normal[k]*w;
    }
    return unit(sum);
  });
  const bodyNormals=body.normals.slice(),outHead=headNormals.slice();
  let bodyVertices=0,headVertices=0,weldedGroups=0,maxNormalChange=0,maxSeamGap=0;
  for(let i=0;i<samples.length;i++){
    const g=samples[i],target=filtered[i];
    if(g.members.length>1)weldedGroups++;
    if(Math.hypot(...target)<.9)continue;
    for(const m of g.members){
      const input=m.head?headNormals:body.normals,output=m.head?outHead:bodyNormals,old=point(input,m.i);
      const next=unit(old.map((v,k)=>lerp(v,target[k],g.weight)) as V3);
      if(Math.hypot(...next)<.9)continue;
      const delta=distance(old,next);if(delta<=1e-8)continue;
      output.splice(m.i*3,3,...next);
      maxNormalChange=Math.max(maxNormalChange,delta);
      if(m.head)headVertices++;else bodyVertices++;
    }
  }
  for(const pair of seamPairs){
    const n=point(bodyNormals,pair.body);
    outHead.splice(pair.head*3,3,...n);
    maxSeamGap=Math.max(maxSeamGap,distance(n,point(outHead,pair.head)));
  }
  return {bodyNormals,headNormals:outHead,report:{bodyVertices,headVertices,weldedGroups,maxNormalChange,maxSeamGap}};
}
