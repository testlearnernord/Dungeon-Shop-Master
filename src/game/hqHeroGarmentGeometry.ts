import type {HqHeroBody} from "./hqHeroSceneAssets.ts";

export type HqGarmentRegion="tunic"|"trousers"|"boots"|"vest-t1"|"vest-t2";
export const HQ_GARMENT_REGIONS:readonly HqGarmentRegion[]=["tunic","trousers","boots","vest-t1","vest-t2"];
/** Body-specific rest-space envelopes, based on the audited joint landmarks.
 * Source coordinates are retained; offsets are in source units. */
const FIT={
  female:{waist:.585,shirtHem:.535,neck:.821,shoulder:.153,ankle:.090,legWidth:.153,vestLow:.607,vestHigh:.793,vestWidth:.123},
  male:{waist:.555,shirtHem:.506,neck:.790,shoulder:.166,ankle:.080,legWidth:.166,vestLow:.568,vestHigh:.757,vestWidth:.139},
} as const;
export function hqGarmentContains(body:HqHeroBody,region:HqGarmentRegion,x:number,y:number):boolean{
  const f=FIT[body],side=Math.abs(x-.0019);
  switch(region){
    case "boots":return y<=f.ankle+.048&&side<=.20;
    case "trousers":return y>=f.ankle&&y<=f.waist&&side<=f.legWidth;
    case "tunic":return y>=f.shirtHem&&y<=f.neck&&side<=f.shoulder;
    case "vest-t1":return y>=f.vestLow&&y<=f.vestHigh&&side<=f.vestWidth;
    case "vest-t2":return y>=f.vestLow-.012&&y<=f.vestHigh+.014&&side<=f.vestWidth+.008;
  }
}
export function hqGarmentOffset(region:HqGarmentRegion):number{
  return region==="boots"?.0045:region==="vest-t2"?.009:region==="vest-t1"?.007:region==="tunic"?.0035:.0025;
}
export interface HqGarmentGeometry{
  positions:number[];normals:number[];indices:number[];
  matricesIndices:number[];matricesWeights:number[];
}
/** Extract actual body triangles with original joint influences. Compact
 * referenced vertices; no skin-weight guessing or source mutation. The
 * surface offset is provisional and not an artistic clipping verdict. */
export function buildHqGarment(body:HqHeroBody,region:HqGarmentRegion,positions:ArrayLike<number>,
  normals:ArrayLike<number>,indices:ArrayLike<number>,joints:ArrayLike<number>,weights:ArrayLike<number>):HqGarmentGeometry{
  const count=positions.length/3;
  if(!Number.isInteger(count)||!count||normals.length!==positions.length||joints.length!==count*4||
    weights.length!==count*4||indices.length%3!==0)throw Error("Unsupported HQ garment source geometry");
  const out:HqGarmentGeometry={positions:[],normals:[],indices:[],matricesIndices:[],matricesWeights:[]};
  const mapping=new Map<number,number>(),offset=hqGarmentOffset(region);
  function vertex(id:number):number{
    const previous=mapping.get(id);if(previous!==undefined)return previous;
    const index=mapping.size;mapping.set(id,index);
    const p=id*3,n=Math.hypot(normals[p],normals[p+1],normals[p+2]);
    if(!Number.isFinite(n)||n<1e-8)throw Error("Invalid HQ garment normal");
    for(let k=0;k<3;k++){
      const value=positions[p+k]+normals[p+k]/n*offset;
      if(!Number.isFinite(value))throw Error("Nonfinite HQ garment position");
      out.positions.push(value);out.normals.push(normals[p+k]/n);
    }
    for(let k=0;k<4;k++){
      const j=joints[id*4+k],w=weights[id*4+k];
      if(!Number.isInteger(j)||j<0||!Number.isFinite(w)||w<0)throw Error("Invalid HQ garment skin influence");
      out.matricesIndices.push(j);out.matricesWeights.push(w);
    }
    return index;
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if([a,b,c].some(id=>!Number.isInteger(id)||id<0||id>=count))throw Error("Invalid HQ garment triangle");
    const x=(positions[a*3]+positions[b*3]+positions[c*3])/3;
    const y=(positions[a*3+1]+positions[b*3+1]+positions[c*3+1])/3;
    if(hqGarmentContains(body,region,x,y))out.indices.push(vertex(a),vertex(b),vertex(c));
  }
  if(!out.indices.length)throw Error("Empty HQ garment region "+body+"/"+region);
  return out;
}
