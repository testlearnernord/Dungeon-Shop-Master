import type {HqHeroBody} from "./hqHeroSceneAssets.ts";

/** Source-space neck landmarks from the immutable rig audit. The cut is
 * an exploratory head region, not a production seam or anatomical mask. */
export const HQ_HEAD_NECK_Y={female:.83565,male:.80347} as const;
const GRID=128;
export interface HqHeadAudit {
  headVertices:number;headTriangles:number;bodyTriangles:number;mixedTriangles:number;
  degenerateHeadUv:number;outsideUnitUv:number;
  headBounds:{min:number[];max:number[]};headUvBounds:{min:number[];max:number[]};
  headWeightRange:[number,number];coverage:{grid:number;head:number;body:number;mixed:number;headBodyOverlap:number};
  /** Raster diagnostic only. Pixel-center coverage can miss narrow overlaps. */
  mask:Uint8Array;
}
/** Inspect actual rest positions, skin influences and primary UVs without
 * editing the mesh. Compare coarse head/body triangle footprints; never
 * infer a ready-to-paint face mask from a UV bounding rectangle. */
export function auditHqHeadGeometry(body:HqHeroBody,positions:ArrayLike<number>,uv:ArrayLike<number>,
  indices:ArrayLike<number>,joints:ArrayLike<number>,weights:ArrayLike<number>,
  headJointIndices:readonly number[]):HqHeadAudit{
  const count=positions.length/3,cut=HQ_HEAD_NECK_Y[body];
  if(!Number.isInteger(count)||!count||uv.length!==count*2||joints.length!==count*4||
    weights.length!==count*4||indices.length%3!==0||!headJointIndices.length)throw Error("Invalid HQ head audit input");
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const uvMin=[Infinity,Infinity],uvMax=[-Infinity,-Infinity];
  let headVertices=0,headTriangles=0,bodyTriangles=0,mixedTriangles=0,degenerateHeadUv=0,outsideUnitUv=0;
  let minWeight=Infinity,maxWeight=-Infinity;
  const mask=new Uint8Array(GRID*GRID),head=new Uint8Array(count),headIds=new Set(headJointIndices);
  for(let i=0;i<count;i++){
    const p=[positions[i*3],positions[i*3+1],positions[i*3+2]],q=[uv[i*2],uv[i*2+1]];
    if(![...p,...q].every(Number.isFinite))throw Error("Nonfinite HQ head geometry");
    if(q.some(n=>n<0||n>1))outsideUnitUv++;
    if(p[1]<cut)continue;
    head[i]=1;headVertices++;
    for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
    for(let k=0;k<2;k++){uvMin[k]=Math.min(uvMin[k],q[k]);uvMax[k]=Math.max(uvMax[k],q[k]);}
    let sum=0;
    for(let k=0;k<4;k++){
      const n=i*4+k,w=weights[n];
      if(!Number.isFinite(w)||w<0||!Number.isInteger(joints[n]))throw Error("Invalid HQ head weights");
      if(headIds.has(joints[n]))sum+=w;
    }
    minWeight=Math.min(minWeight,sum);maxWeight=Math.max(maxWeight,sum);
  }
  for(let i=0;i<indices.length;i+=3){
    const ids=[indices[i],indices[i+1],indices[i+2]];
    if(ids.some(id=>!Number.isInteger(id)||id<0||id>=count))throw Error("Invalid HQ head triangle");
    const n=ids.reduce((sum,id)=>sum+head[id],0),flag=n===3?1:n===0?2:4;
    if(flag===1)headTriangles++;else if(flag===2)bodyTriangles++;else mixedTriangles++;
    const [a,b,c]=ids.map(id=>[uv[id*2]*GRID,uv[id*2+1]*GRID]);
    const edge=(p:number[],q:number[],x:number,y:number)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);
    const area=edge(a,b,c[0],c[1]);
    if(Math.abs(area)<1e-8){if(flag===1)degenerateHeadUv++;continue;}
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),right=Math.min(GRID-1,Math.floor(Math.max(a[0],b[0],c[0])));
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),bottom=Math.min(GRID-1,Math.floor(Math.max(a[1],b[1],c[1])));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const sign=Math.sign(area);
      if([edge(a,b,x+.5,y+.5),edge(b,c,x+.5,y+.5),edge(c,a,x+.5,y+.5)].every(e=>e*sign>=-1e-8))
        mask[y*GRID+x]|=flag;
    }
  }
  if(!headVertices||!headTriangles||!bodyTriangles)throw Error("Head audit did not isolate both regions");
  const coverage={grid:GRID,head:0,body:0,mixed:0,headBodyOverlap:0};
  for(const n of mask){
    if(n&1)coverage.head++;if(n&2)coverage.body++;if(n&4)coverage.mixed++;if((n&3)===3)coverage.headBodyOverlap++;
  }
  return {headVertices,headTriangles,bodyTriangles,mixedTriangles,degenerateHeadUv,outsideUnitUv,
    headBounds:{min,max},headUvBounds:{min:uvMin,max:uvMax},headWeightRange:[minWeight,maxWeight],coverage,mask};
}
