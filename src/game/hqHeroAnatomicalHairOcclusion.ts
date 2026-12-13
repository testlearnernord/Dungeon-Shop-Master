/** Build-time/head-bound portrait hair clearance. No scene or gameplay state. */
type V3=readonly [number,number,number];
type Triangle=readonly [V3,V3,V3];
type Mesh={positions:number[];indices:number[];colors:number[]};
type Bounds={lo:number[];hi:number[]};
type Frame=Readonly<{eyeY:number;top:number;bottom:number;center:V3;radii:V3;hiZ:number}>;
type Allowance=Readonly<{fringeTop:number;fringeWidth:number;fringeDepth:number;sideTop:number;sideDepth:number;sideWidth:number;hat?:boolean;signature:string}>;
/** Source-space artist envelopes, not generic shaved heads. Top is relative
 * to eyes, width relative to skull radius; positive Z faces forward. */
export const HQ_COVERED_HAIR={
  50:{fringeTop:.72,fringeWidth:.87,fringeDepth:.52,sideTop:.03,sideDepth:.35,sideWidth:1.10,signature:"ivory-short-temples"},
  59:{fringeTop:.66,fringeWidth:.73,fringeDepth:.43,sideTop:-.04,sideDepth:.34,sideWidth:1.06,signature:"elder-recessed"},
  68:{fringeTop:.66,fringeWidth:.92,fringeDepth:.54,sideTop:.19,sideDepth:1.35,sideWidth:1.72,signature:"scarf-gray-braids"},
  71:{fringeTop:.74,fringeWidth:.90,fringeDepth:.55,sideTop:.04,sideDepth:.44,sideWidth:1.13,signature:"ranger-short-temples"},
  76:{fringeTop:.67,fringeWidth:.92,fringeDepth:.58,sideTop:.18,sideDepth:.82,sideWidth:1.32,signature:"purple-side-locks"},
  77:{fringeTop:.72,fringeWidth:.80,fringeDepth:.48,sideTop:.03,sideDepth:.38,sideWidth:1.12,signature:"wizard-recessed"},
  80:{fringeTop:.25,fringeWidth:1.10,fringeDepth:2.5,sideTop:.25,sideDepth:3,sideWidth:1.8,hat:true,signature:"hat-below-brim"},
  82:{fringeTop:.72,fringeWidth:1.03,fringeDepth:.65,sideTop:.22,sideDepth:1.15,sideWidth:1.50,signature:"red-visible-curls"},
  86:{fringeTop:.79,fringeWidth:.94,fringeDepth:.63,sideTop:.04,sideDepth:.43,sideWidth:1.12,signature:"youth-dark-fringe"},
  88:{fringeTop:.71,fringeWidth:.94,fringeDepth:.55,sideTop:.17,sideDepth:.76,sideWidth:1.40,signature:"elder-white-side-waves"},
} as const satisfies Readonly<Record<number,Allowance>>;
export type HqCoveredHairReport=Readonly<{signature:string;inputVertices:number;inputTriangles:number;retainedVertices:number;retainedTriangles:number;removedZoneTriangles:number;removedContactTriangles:number;removedFragments:number;retainedContactTriangles:number;clearance:number;fringeTriangles:number;sideTriangles:number}>;
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const at=(p:ArrayLike<number>,i:number):V3=>[p[i*3],p[i*3+1],p[i*3+2]];
const tri=(p:ArrayLike<number>,ix:ArrayLike<number>,i:number):Triangle=>[at(p,ix[i]),at(p,ix[i+1]),at(p,ix[i+2])];
const bounds=(t:Triangle):Bounds=>({lo:[0,1,2].map(k=>Math.min(t[0][k],t[1][k],t[2][k])),hi:[0,1,2].map(k=>Math.max(t[0][k],t[1][k],t[2][k]))});
const overlaps=(a:Bounds,b:Bounds,pad:number)=>a.lo.every((x,k)=>x<=b.hi[k]+pad&&a.hi[k]+pad>=b.lo[k]);
const edges=(t:Triangle)=>[sub(t[1],t[0]),sub(t[2],t[1]),sub(t[0],t[2])];
/** Separating-axis contact test, including coplanar edge normals. A small
 * positive margin makes it conservative around near contacts. Unlike an
 * endpoint-only test, crossings with all six vertices outside are detected. */
export function hqHairClothContact(a:Triangle,b:Triangle,margin=0):boolean{
  if(!overlaps(bounds(a),bounds(b),margin))return false;
  const ea=edges(a),eb=edges(b),na=cross(ea[0],ea[1]),nb=cross(eb[0],eb[1]);
  const axes=[na,nb,...ea.flatMap(x=>eb.map(y=>cross(x,y))),...ea.map(x=>cross(na,x)),...eb.map(x=>cross(nb,x))];
  for(const axis of axes){
    const len=Math.hypot(...axis);if(len<1e-14)continue;
    const x=a.map(p=>dot(p,axis)),y=b.map(p=>dot(p,axis)),pad=margin*len;
    if(Math.max(...x)+pad<Math.min(...y)||Math.max(...y)+pad<Math.min(...x))return false;
  }
  return true;
}
type IndexedTriangle={t:Triangle;b:Bounds};
function clothIndex(positions:ArrayLike<number>,indices:ArrayLike<number>,margin:number){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i++){lo[i%3]=Math.min(lo[i%3],positions[i]);hi[i%3]=Math.max(hi[i%3],positions[i]);}
  const cell=Math.max(margin*4,Math.max(...hi.map((x,k)=>x-lo[k]))/16,1e-6);
  const cells=new Map<string,IndexedTriangle[]>();
  const visit=(b:Bounds,pad:number,fn:(key:string)=>boolean)=>{
    const l=b.lo.map((v,k)=>Math.floor((v-lo[k]-pad)/cell)),h=b.hi.map((v,k)=>Math.floor((v-lo[k]+pad)/cell));
    // Clamp the query to occupied cells; extremely distant triangles are safe.
    for(let x=Math.max(-1,l[0]);x<=Math.min(17,h[0]);x++)
      for(let y=Math.max(-1,l[1]);y<=Math.min(17,h[1]);y++)
        for(let z=Math.max(-1,l[2]);z<=Math.min(17,h[2]);z++)if(fn(x+","+y+","+z))return true;
    return false;
  };
  for(let i=0;i<indices.length;i+=3){
    const t=tri(positions,indices,i),b=bounds(t),row={t,b};
    // Ignore truly degenerate pole triangles; surrounding surface remains.
    if(Math.hypot(...cross(sub(t[1],t[0]),sub(t[2],t[0])))<1e-14)continue;
    visit(b,0,key=>{const list=cells.get(key);if(list)list.push(row);else cells.set(key,[row]);return false;});
  }
  return (t:Triangle)=>{
    const b=bounds(t),seen=new Set<IndexedTriangle>();
    return visit(b,margin,key=>{
      for(const row of cells.get(key)??[]){
        if(seen.has(row))continue;seen.add(row);
        if(overlaps(b,row.b,margin)&&hqHairClothContact(t,row.t,margin))return true;
      }
      return false;
    });
  };
}
export function hqCoveredHairZone(portrait:number,p:V3,frame:Frame):"fringe"|"side"|null{
  const a=(HQ_COVERED_HAIR as Readonly<Partial<Record<number,Allowance>>>)[portrait];
  if(!a)throw Error("Missing covered hair profile "+portrait);
  const dy=p[1]-frame.eyeY,x=Math.abs(p[0]),r=frame.radii[0],depth=frame.hiZ-p[2];
  if(a.hat)return dy<=a.sideTop&&x<=a.sideWidth*r?"side":null;
  if(dy>=.085&&dy<=a.fringeTop&&x<=r*a.fringeWidth&&depth<=a.fringeDepth)return "fringe";
  if(dy<=a.sideTop&&x>=r*.50&&x<=r*a.sideWidth&&depth<=a.sideDepth)return "side";
  return null;
}
function compact(mesh:Mesh,kept:number[]){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],map=new Map<number,number>();
  for(const i of kept){
    let j=map.get(i);if(j===undefined){j=positions.length/3;map.set(i,j);positions.push(...mesh.positions.slice(i*3,i*3+3));colors.push(...mesh.colors.slice(i*4,i*4+4));}
    indices.push(j);
  }
  mesh.positions=positions;mesh.colors=colors;mesh.indices=indices;
}
/** Remove crown/back geometry even when it misses the cloth shell, then
 * reject whole contacting triangles. Strip tiny disconnected remnants so
 * clipped locks do not become floating specks. This is intentionally a
 * conservative geometric cut, not alpha masking or per-frame collision. */
export function trimHqCoveredHair(portrait:number,hair:Mesh,source:readonly V3[],cloth:Mesh,frame:Frame,clearance:number):HqCoveredHairReport{
  if(source.length!==hair.positions.length/3||!Number.isFinite(clearance)||clearance<=0)throw Error("Invalid covered hair source");
  const profile=(HQ_COVERED_HAIR as Readonly<Partial<Record<number,Allowance>>>)[portrait];
  if(!profile)throw Error("Missing hair cover profile");
  const inputVertices=source.length,inputTriangles=hair.indices.length/3;
  const contact=clothIndex(cloth.positions,cloth.indices,clearance);
  const zones=source.map(p=>hqCoveredHairZone(portrait,p,frame));
  const kept:number[][]=[],kinds:("fringe"|"side")[]=[];
  let removedZoneTriangles=0,removedContactTriangles=0,removedFragments=0;
  for(let i=0;i<hair.indices.length;i+=3){
    const ids=hair.indices.slice(i,i+3),z=ids.map(n=>zones[n]);
    const q=tri(hair.positions,hair.indices,i);
    if(z.some(v=>!v)){removedZoneTriangles++;continue;}
    const sourceCenter:V3=[0,1,2].map(k=>ids.reduce((sum,n)=>sum+source[n][k],0)/3) as unknown as V3;
    if(!hqCoveredHairZone(portrait,sourceCenter,frame)){removedZoneTriangles++;continue;}
    if(contact(q)){removedContactTriangles++;continue;}
    kept.push(ids);kinds.push(z.every(v=>v==="fringe")?"fringe":"side");
  }
  const adjacent=new Map<number,number[]>();
  kept.forEach((ids,i)=>ids.forEach(id=>{const rows=adjacent.get(id);if(rows)rows.push(i);else adjacent.set(id,[i]);}));
  const seen=new Set<number>(),final:number[]=[],remaining:number[]=[];
  for(let i=0;i<kept.length;i++){
    if(seen.has(i))continue;
    const group=[i];seen.add(i);
    for(let j=0;j<group.length;j++)for(const id of kept[group[j]])for(const n of adjacent.get(id)??[])if(!seen.has(n)){seen.add(n);group.push(n);}
    if(group.length<4){removedFragments+=group.length;continue;}
    for(const n of group){final.push(...kept[n]);remaining.push(n);}
  }
  compact(hair,final);
  let retainedContactTriangles=0;
  for(let i=0;i<hair.indices.length;i+=3)if(contact(tri(hair.positions,hair.indices,i)))retainedContactTriangles++;
  const report:HqCoveredHairReport={signature:profile.signature,inputVertices,inputTriangles,retainedVertices:hair.positions.length/3,retainedTriangles:hair.indices.length/3,
    removedZoneTriangles,removedContactTriangles,removedFragments,retainedContactTriangles,clearance,
    fringeTriangles:remaining.filter(n=>kinds[n]==="fringe").length,sideTriangles:remaining.filter(n=>kinds[n]==="side").length};
  if(!report.retainedTriangles||retainedContactTriangles||report.retainedTriangles+removedZoneTriangles+removedContactTriangles+removedFragments!==inputTriangles)throw Error("Covered hair trim invalid "+portrait+" "+JSON.stringify(report));
  return report;
}
/** Actual independent mesh-pair audit, also used by the build/unit gates. */
export function countHqHairClothContacts(hair:{positions:ArrayLike<number>;indices:ArrayLike<number>},cloth:{positions:ArrayLike<number>;indices:ArrayLike<number>},margin:number){
  const contact=clothIndex(cloth.positions,cloth.indices,margin);let count=0;
  for(let i=0;i<hair.indices.length;i+=3)if(contact(tri(hair.positions,hair.indices,i)))count++;
  return count;
}
