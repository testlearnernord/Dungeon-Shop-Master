// Diagnostic only. Both treatments execute the identical shop strategy.
// Use the actual command, mana and current layout, never mutate hero stats or
// give an item to a hero that has not bought one.
import {dungeonDownStair,dungeonShortestPath,gallerySourceCoverage,liveExpeditionLayout} from "../../src/game/dungeonLayout.ts";
import {manaAvailable} from "../../src/game/galvikPowers.ts";
import {terrainIntervention} from "../../src/game/terrainIntervention.ts";

export function applyGalleryTreatment(store,treatment){
  if(treatment!=="passive"&&treatment!=="kindle-shortcut")throw Error("Unknown gallery treatment: "+treatment);
  const before=liveExpeditionLayout(store.state,3);
  const route=dungeonShortestPath(before,before.entrance,dungeonDownStair(before));
  const index=(layout,p)=>p.z*layout.width+p.x;
  const darkOnRoute=layout=>route.filter(p=>layout.gallery.dark[index(layout,p)]).length;
  const darkTotal=layout=>layout.gallery.dark.filter(Boolean).length;
  const manaBefore=manaAvailable(store.state),casts=[];
  if(treatment==="kindle-shortcut"){
    // At most three local sources along the geometric central shortcut.
    // Select the tile with greatest marginal dark route coverage.
    for(let i=0;i<3;i++){
      const layout=liveExpeditionLayout(store.state,3);
      const candidates=route.filter(p=>!layout.gallery.sources.includes(index(layout,p)))
        .map(p=>({p,coverage:gallerySourceCoverage(layout,index(layout,p))}))
        .map(c=>({...c,gain:route.filter(p=>layout.gallery.dark[index(layout,p)]&&c.coverage.has(index(layout,p))).length}))
        .filter(c=>c.gain>0&&terrainIntervention(store.state,3,"light",c.p,false).action==="light-kindled")
        .sort((a,b)=>b.gain-a.gain||index(layout,a.p)-index(layout,b.p));
      if(!candidates.length)break;
      const {p,gain}=candidates[0],startMana=manaAvailable(store.state);
      const result=store.castTerrain(3,"light",p,false);
      if(result.action!=="light-kindled"||startMana-manaAvailable(store.state)!==result.cost)throw Error("Gallery cast did not commit");
      casts.push({point:p,tick:store.state.worldClock.tick,cost:result.cost,darkRouteCellsCovered:gain});
    }
    if(!casts.length)throw Error("No validated local gallery casts");
  }
  const after=liveExpeditionLayout(store.state,3);
  if(before.tiles.some((tile,i)=>tile!==after.tiles[i]))throw Error("Light must not change physical terrain");
  return {treatment,casts,manaBefore,manaAfter:manaAvailable(store.state),
    routeLength:route.length,darkRouteCellsBefore:darkOnRoute(before),darkRouteCellsAfter:darkOnRoute(after),
    darkFloorCellsBefore:darkTotal(before),darkFloorCellsAfter:darkTotal(after)};
}
