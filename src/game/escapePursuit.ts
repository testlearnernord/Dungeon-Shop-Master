import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {rotateWorldAxis} from "./tettelArmPose.ts";
import {createDungeonGhoulVisual} from "./dungeonGhoulVisual.ts";
import type {EscapeStage,EscapeContext,EscapeBeat} from "./escapeStage.ts";
import {ease} from "./escapeJourney.ts";
import type {GameSfxCue,SoundPosition} from "../gameSfx.ts";

/** Two dream actors share the dungeon's rig and attack clips. The room
 * supplies the route. Only a claw within reach starts the return to the
 * till, without adding enemies, hits or deaths to a campaign. */
export function pursuit({scene,lens}:EscapeStage,{sfx}:EscapeContext){
  const pair=[0,1].map(i=>createDungeonGhoulVisual(scene,"pursuer-"+i,"vision"));
  const heading=lens.rotation.clone();
  let ready:boolean|"unavailable"=false,attacker=-1,hit=false;
  sfx.prepareCombatSamples();
  void Promise.all(pair.map(actor=>actor.ready)).then(results=>{
    if(scene.isDisposed||!results.every(Boolean)){ready="unavailable";return;}
    // Lift the gaze on these two private actors only. The dungeon attack
    // leans over its target. At eye level that can hide the entire face.
    for(const actor of pair){
      const bones=actor.root.getChildTransformNodes();
      const joint=(name:string)=>bones.find(n=>n.name==="mixamorig:"+name);
      const neck=joint("Neck"),head=joint("Head"),crown=joint("HeadTop_End");
      if(!neck||!head||!crown)continue;
      const sample=actor.animate;
      actor.animate=(phase,time)=>{
        sample(phase,time);
        const up=crown.computeWorldMatrix(true).getTranslation()
          .subtract(head.computeWorldMatrix(true).getTranslation()).normalize();
        const forward=actor.root.getDirection(Vector3.Forward());
        const right=actor.root.getDirection(Vector3.Right());
        const lift=Math.max(0,Math.min(1.05,Math.atan2(Vector3.Dot(up,forward),up.y)+.11));
        rotateWorldAxis(neck,right,-lift*.46);
        rotateWorldAxis(head,right,-lift*.54);
      };
    }
    ready=true;
  });
  const play=(cue:GameSfxCue,where:SoundPosition)=>{
    const {x,y,z}=lens.position;
    sfx.play(cue,where,{x,y,z,yaw:lens.rotation.y});
  };
  return {
    pair,play,
    get hit(){return hit;},
    ready(expired=false){
      return !ready&&expired?"unavailable":ready;
    },
    reach(i:number){
      const {x,y,z}=pair[i].root.position,p=lens.position;
      if(Math.abs(y+1.7-p.y)>.75||Math.hypot(x-p.x,z-p.z)>1.21)return false;
      attacker=i;heading.copyFrom(lens.rotation);
      play("ghoul-attack",pair[i].root.position);
      return true;
    },
    strike(t:number,reduced:boolean):EscapeBeat{
      const actor=pair[attacker],point=actor.root.position;
      const yaw=Math.atan2(point.x-lens.position.x,point.z-lens.position.z);
      const turn=ease(t,0,.49);
      if(!reduced){
        lens.rotation.set(heading.x*(1-turn)+.49*turn,heading.y+
          Math.atan2(Math.sin(yaw-heading.y),Math.cos(yaw-heading.y))*turn,
          .08*ease(t,.67,.86));
      }
      actor.animate(t<.62?"windup":"strike",t<.62?t:t-.62);
      if(t>=.74&&!hit){hit=true;play("ghoul-claw-hit",point);}
      return {phase:"claw",caption:"",blackout:ease(t,.74,.91),done:t>=1.31};
    },
    dispose(){for(const actor of pair)actor.dispose();},
  };
}
