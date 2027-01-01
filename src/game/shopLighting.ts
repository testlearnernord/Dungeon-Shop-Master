import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type {Scene} from "@babylonjs/core/scene";

/** glTF imports can raise every material's light count, including after
 * Skip or Load. WebGL2 guarantees twelve fragment blocks. Scene and
 * Material need two. The clock also sees its own face light. */
export function installShopLightBudget(scene:Scene,inFilm:()=>boolean){
  const reduced=new Map<StandardMaterial|PBRMaterial,number>();
  scene.onBeforeRenderObservable.add(()=>{
    const limit=inFilm()?8:10;
    if(limit===10&&reduced.size){
      for(const [m,count] of reduced)if(m.maxSimultaneousLights===8)m.maxSimultaneousLights=count;
      reduced.clear();
    }
    for(const material of scene.materials){
      if(!(material instanceof StandardMaterial||material instanceof PBRMaterial))continue;
      if(material.maxSimultaneousLights>limit){
        if(limit===8)reduced.set(material,Math.min(10,material.maxSimultaneousLights));
        material.maxSimultaneousLights=limit;
      }
    }
  });
}
