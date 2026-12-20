import {gallerySourceCoverage,tileAt,type DungeonLayout} from "./dungeonLayout.ts";

/** Babylon instances share their source mesh's light list. Group tiles by
 * their real nearest emitters rather than giving one giant instance batch
 * individual light lists it cannot render. This is presentation only. */
export const GALLERY_LOCAL_LIGHT_LIMIT=3;
export const GALLERY_OBSERVER_AMBIENT=.32;
export function galleryLightingPlan(layout:DungeonLayout):ReadonlyMap<number,readonly number[]>{
  const footprints=(layout.gallery?.sources??[]).map(source=>
    [source,gallerySourceCoverage(layout,source)] as const);
  const assignments=new Map<number,readonly number[]>();
  if(!footprints.length)return assignments;
  for(let cell=0;cell<layout.tiles.length;cell++){
    const x=cell%layout.width,z=Math.floor(cell/layout.width),wall=tileAt(layout,x,z)==="wall";
    // Only the wall face bordering a lit passage may receive the warm spill.
    // Bounds are explicit to prevent row-wrap light leaks at the map edge.
    const neighbors=wall?[[x-1,z],[x+1,z],[x,z-1],[x,z+1]]
      .filter(([a,b])=>a>=0&&a<layout.width&&b>=0&&b<layout.height)
      .map(([a,b])=>b*layout.width+a):[cell];
    const lights=footprints.flatMap(([source,coverage])=>{
      const distance=Math.min(...neighbors.map(i=>coverage.get(i)??Infinity));
      return Number.isFinite(distance)?[{source,distance}]:[];
    }).sort((a,b)=>a.distance-b.distance||a.source-b.source)
      .slice(0,GALLERY_LOCAL_LIGHT_LIMIT).map(a=>a.source).sort((a,b)=>a-b);
    if(lights.length)assignments.set(cell,lights);
  }
  return assignments;
}
