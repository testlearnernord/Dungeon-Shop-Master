import {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {Scene} from "@babylonjs/core/scene";
import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {GameSfx} from "../gameSfx.ts";
import type {GameStore} from "./gameStore.ts";
import {createFloatingRewardFeedback} from "./floatingRewardFeedback.ts";
import {projectShopRewards} from "./shopRewardProjection.ts";

export function setupShopRewardFeedback(scene:Scene,camera:UniversalCamera,store:GameStore,
  sfx:Pick<GameSfx,"play">,canPresent:()=>boolean){
  const feedback=createFloatingRewardFeedback(scene);
  const unsubscribe=store.subscribeCommitted((before,after,source)=>{
    if(source==="restore"){feedback.clear();return;}
    if(before.shopLayout!==after.shopLayout||before.cellarForge!==after.cellarForge||before.cellarPond!==after.cellarPond)feedback.clear();
    if(!canPresent()||document.hidden)return;
    for(const reward of projectShopRewards(before,after,source)){
      if(reward.registerCash)sfx.play("register-cash",{x:reward.x,z:reward.z,y:1.05},
        {x:camera.position.x,z:camera.position.z,y:camera.position.y,yaw:camera.rotation.y});
      feedback.show(new Vector3(reward.x,reward.y,reward.z),reward.label,reward.tokens);
    }
  });
  scene.onDisposeObservable.add(unsubscribe);
  return feedback;
}
