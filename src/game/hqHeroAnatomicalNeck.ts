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
