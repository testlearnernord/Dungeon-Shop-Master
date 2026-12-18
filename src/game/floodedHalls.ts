import type {DungeonLayout,DungeonPoint,DungeonRoom,DungeonFeature,DungeonTile} from "./dungeonLayout.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "./dungeonPacing.ts";

/** Local room coordinates. Templates decorate the seeded footprint and
 * never carve through walls or change the positions of persistent sites. */
type Depth=0|1|2;
type Basin=(dx:number,dz:number,rx:number,rz:number)=>Depth;
const basins:Record<string,Basin>={
  cistern:(x,z,w,h)=>Math.abs(x)<w&&Math.abs(z)<h?2:0,
  ford:(x,z)=>Math.abs(x)>1?0:z===0?1:2,
  causeway:(x,z)=>x===0||z===0?0:Math.abs(z)===1?1:2,
  spillway:(x,z)=>z===0?2:Math.abs(z)===1&&x>=0?1:0,
  "pump-house":(x,z)=>Math.abs(x)===2?2:Math.abs(z)===1?1:0,
  "sunken-vault":(x,z)=>Math.abs(x)+Math.abs(z)>2?2:Math.abs(x)+Math.abs(z)>1?1:0,
};
export const floodedHalls={
  floor:2,title:"The Flooded Halls",templates:["cistern","ford","causeway","spillway","pump-house","sunken-vault"],
} as const;

export interface FloodMap {
  readonly depth:readonly Depth[];
  readonly lowered:boolean;
  readonly descent:DungeonPoint;
}

/** The first floor kit uses four basins around a short drowned sluice.
 * Either bank reaches the stair. Mirror the sheltered bank by campaign. */
export function generateFloodedHalls(seed:number,lowered:boolean):DungeonLayout{
  const width=19,height=19;
  const tiles:DungeonTile[]=Array(width*height).fill("wall");
  const depth:Depth[]=tiles.map(()=>0);
  const rooms:DungeonRoom[]=[],features:DungeonFeature[]=[];
  const point=(x:number,z:number)=>({x:seed%2?18-x:x,z});
  const index=(x:number,z:number)=>z*width+point(x,z).x;
  const carve=(x:number,z:number,tile:DungeonTile,d:Depth)=>{
    const i=index(x,z);
    tiles[i]=tile;
    depth[i]=d;
  };
  // Two parallel banks and a faster central channel once lowered.
  for(let i=3;i<=15;i++){
    for(const z of [3,15])carve(i,z,"corridor",0);
    for(const x of [3,15])carve(x,i,"corridor",0);
    carve(9,i,"corridor",2);
    carve(7,i,"corridor",0);
  }
  const patterns=floodedHalls.templates;
  for(const [i,[x,z]] of [[9,3],[3,9],[15,9],[9,15]].entries()){
    const id=patterns[(i+(seed>>>1))%patterns.length];
    rooms.push({id,...point(x,z),width:7,height:7});
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)
      carve(x+dx,z+dz,"room",basins[id](dx,dz,2,2));
    // Each template has a different physical silhouette in addition to
    // its hydraulic footprint. Keep all original site/doorway coordinates.
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==3)continue;
      const xx=x+dx,zz=z+dz;
      if(xx<1||xx>17||zz<1||zz>17||tiles[index(xx,zz)]!=="wall")continue;
      const a=Math.abs(dx),b=Math.abs(dz);
      const wing=id==="cistern"?a===3&&b<=1:id==="ford"?b===3&&a===0:
        id==="causeway"?Math.min(a,b)===0:id==="spillway"?a===3&&b===2:
        id==="pump-house"?b===3&&a<=1:a===3&&b===0;
      if(wing)carve(xx,zz,"room",id==="cistern"||id==="sunken-vault"?2:1);
    }
  }
  // One uninterrupted causeway through the rooms, never a hidden AI hint.
  for(let i=3;i<=15;i++){
    for(const n of [index(i,3),index(3,i),index(7,i),index(i,15)])if(depth[n])depth[n]=1;
  }
  const entrance=point(9,1);
  depth[index(9,1)]=0;
  depth[index(9,2)]=1;
  depth[index(9,15)]=0;
  const place=(kind:DungeonFeature["kind"],subtype:string,points:number[][])=>{
    points.forEach(([x,z],i)=>{
      features.push({id:kind+"-"+i,kind,subtype,...point(x,z)});
      if(kind==="treasure")depth[index(x,z)]=1;
      if(kind==="monster"&&depth[index(x,z)]===2)depth[index(x,z)]=1;
    });
  };
  place("treasure","sealed-chest",[[11,5],[1,10],[16,8],[7,16]]);
  place("monster","ghoul",[[5,3],[3,7],[2,11],[9,9],[15,7],[17,10],[9,13],[11,16]]);
  place("trap","floor-spikes",[[15,5],[9,8],[3,12],[13,15]]);
  // Side-room sites have a shallow service lane to the perimeter banks.
  for(const [x,z] of [[11,5],[1,10],[16,8],[7,16],[5,3],[3,7],[2,11],[15,7],[17,10],[11,16]]){
    const i=index(x,z);if(depth[i]===2)depth[i]=1;
    const tx=x<6?3:x>12?15:7;
    for(let a=x;;a+=Math.sign(tx-a)){
      const n=index(a,z);if(tiles[n]!=="wall"&&depth[n]===2)depth[n]=1;
      if(a===tx||tiles[n]==="wall")break;
    }
  }
  // Every authored site has at least one route without divine intervention.
  // Search from an obstructed site back to the currently connected bank and
  // open only the necessary shallow ford, without draining the whole basin.
  const neighbors=(i:number)=>[i-1,i+1,i-width,i+width].filter(q=>q>=0&&q<tiles.length&&tiles[q]!=="wall");
  const reachable=()=>{
    const start=entrance.z*width+entrance.x,seen=new Set([start]),queue=[start];
    for(let i=0;i<queue.length;i++)for(const q of neighbors(queue[i]))
      if(depth[q]!==2&&!seen.has(q)){seen.add(q);queue.push(q);}
    return seen;
  };
  for(const f of features){
    const connected=reachable(),start=f.z*width+f.x;
    if(connected.has(start))continue;
    const queue=[start],came=new Map([[start,start]]);let end:number|undefined;
    for(let i=0;i<queue.length;i++){
      const n=queue[i];if(connected.has(n)){end=n;break;}
      for(const q of neighbors(n))if(!came.has(q)){came.set(q,n);queue.push(q);}
    }
    if(end!==undefined)for(let n=end;;n=came.get(n)!){
      if(depth[n]===2)depth[n]=1;
      if(n===start)break;
    }
  }
  return {version:1,floor:floodedHalls.floor,seed,width,height,tiles,entrance,rooms,features,
    flood:{descent:point(9,15),lowered,depth:lowered?depth.map(d=>d===2?1:0):depth}};
}

export function waterDepth(layout:DungeonLayout,p:DungeonPoint):Depth{
  return layout.flood?.depth[p.z*layout.width+p.x]??0;
}

/** One extra beat in shallow water. The group shares one clock. Never delay
 * a combat response, and never rely on a render timer or a new saved job. */
export function wadingPause(layout:DungeonLayout,p:DungeonPoint,tick:number):boolean{
  return waterDepth(layout,p)===1&&Math.floor(tick/DUNGEON_STEP_INTERVAL_TICKS)%2===1;
}

export function waterTint(layout:DungeonLayout,index:number):string|undefined{
  const d=layout.flood?.depth[index];
  return d===2?"#21649a":d===1?"#54b5bc":undefined;
}
