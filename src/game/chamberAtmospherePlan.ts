import type {DungeonLayout,DungeonPoint} from "./dungeonLayout.ts";
import {DUNGEON_WORLD_TILE_SIZE as TILE,dungeonTileWorldCenter} from "./dungeonObservationOrientation.ts";
import {chamberNoise,type DungeonRoomArtPlan,type DungeonRoomTheme} from "./dungeonRoomArtPlan.ts";

export const EFFECT={halo:0,dust:1,ember:2,mist:3} as const;
type Kind=typeof EFFECT[keyof typeof EFFECT];
interface Quad extends DungeonPoint {
  y:number;size:number;kind:Kind;phase:number;
}
export interface ChamberEffectGroup {
  roomCell:number;cell:number;theme:DungeonRoomTheme;quads:Quad[];
}

/** One group per source or mist tile. Coordinates match the local cores of
 * the piers and arcades in ghoulCryptArt. Never put light on an unlit shield. */
export function chamberAtmospherePlan(layout:DungeonLayout,plans:readonly DungeonRoomArtPlan[]){
  const groups:ChamberEffectGroup[]=[];
  const index=(p:DungeonPoint)=>p.z*layout.width+p.x;
  for(const plan of plans){
    const {room,theme,wearSeed}=plan,roomCell=index(room);
    const origin=dungeonTileWorldCenter(layout,room);
    function fixture(point:DungeonPoint,cell:DungeonPoint,y:number){
      const noise=chamberNoise(wearSeed,index(cell));
      const x=origin.x+point.x,z=origin.z+point.z;
      const quads:Quad[]=[{x,z,y,size:1.55,kind:EFFECT.halo,phase:noise()}];
      const hot=theme==="workshop",centre=dungeonTileWorldCenter(layout,cell);
      for(let i=0;i<(hot?13:9);i++){
        const spread=hot?.38:.86;
        const u=(noise()-.5)*spread*2,v=(noise()-.5)*spread*2;
        quads.push({
          x:hot?x*.64+centre.x*.36+u:centre.x+u,
          z:hot?z*.64+centre.z*.36+v:centre.z+v,
          y:hot?y-.06:.28+noise()*1.7,
          size:.054+noise()*.058,kind:hot?EFFECT.ember:EFFECT.dust,phase:noise(),
        });
      }
      groups.push({roomCell,cell:index(cell),theme,quads});
    }
    for(const p of plan.anchors){
      const n=p.corner;
      if(theme==="guardroom"&&n%2===0)continue;
      const height=theme==="hall"?(n<2?2.96:3.84):
        theme==="crypt"?(n%2?2.39:1.02):
        theme==="vault"?1.82:theme==="guardroom"?1.62:.86;
      fixture(p,p.cell,height);
    }
    for(const p of plan.wallDetails){
      fixture({x:p.x-p.dx*.22,z:p.z-p.dz*.22},p.cell,
        theme==="crypt"?1.62:theme==="workshop"?1.41:2.87);
    }
    if(theme!=="crypt")continue;
    const floor=plan.tiles.filter(t=>!t.reserved&&
      (t.x!==plan.floorAccent?.x||t.z!==plan.floorAccent?.z));
    const cells=new Set(floor.map(t=>t.index));
    for(const tile of floor){
      // A continuous field in world space with real holes for entrances,
      // features and the seal. Fade the edges next to these holes in the shader.
      const edges=[1,-1,layout.width,-layout.width].reduce((mask,step,i)=>
        cells.has(tile.index+step)?mask:mask|(1<<i),0);
      groups.push({roomCell,cell:tile.index,theme,quads:[{
        x:origin.x+tile.x,z:origin.z+tile.z,y:.22,size:TILE/2,
        kind:EFFECT.mist,phase:edges,
      }]});
    }
  }
  return groups;
}

/** Preserve the index buffer until the display mask actually changes. */
export function chamberVisibility(groups:readonly ChamberEffectGroup[]){
  const shown=groups.map(()=>true);
  return (visible?:ReadonlySet<number>)=>{
    let changed=false;
    for(let i=0;i<groups.length;i++){
      const g=groups[i],draw=!visible||visible.has(g.roomCell)&&visible.has(g.cell);
      if(shown[i]!==draw){shown[i]=draw;changed=true;}
    }
    if(!changed)return;
    return shown;
  };
}

export function chamberTime(worldSeconds:number,recordedSeconds:number|null,still:boolean){
  return still?0:recordedSeconds??worldSeconds;
}

export function chamberIntensity(seconds:number,phase:number){
  const t=seconds+phase*47;
  return 2.15+.19*Math.sin(t*5.7)+.11*Math.sin(t*10.4)+.065*Math.sin(t*16.1);
}
