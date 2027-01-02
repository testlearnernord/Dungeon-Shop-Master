import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {rotateWorldAxis} from "./tettelArmPose.ts";
import {createDungeonGhoulVisual,type GhoulVisual} from "./dungeonGhoulVisual.ts";
import type {EscapeStage,EscapeContext,EscapeBeat} from "./escapeStage.ts";
import {ease} from "./escapeJourney.ts";
import type {GameSfxCue,SoundPosition} from "../gameSfx.ts";

/** Only this instance looks up from the authored crouch. Restore the
 * sampled quaternions before sampling again, even on a repeated frame. */
function visitor(scene:EscapeStage["scene"],i:number):GhoulVisual{
  const actor=createDungeonGhoulVisual(scene,"pursuer-"+i,"vision");
  let sample:GhoulVisual["animate"]=actor.animate;
  const ready=actor.ready.then(ok=>{
    if(!ok||scene.isDisposed)return false;
    const bones=actor.root.getChildTransformNodes();
    const joint=(name:string)=>bones.find(n=>n.name==="mixamorig:"+name);
    const neck=joint("Neck"),head=joint("Head"),crown=joint("HeadTop_End");
    if(!neck?.rotationQuaternion||!head?.rotationQuaternion||!crown)return true;
    const neckPose=neck.rotationQuaternion.clone(),headPose=head.rotationQuaternion.clone();
    sample=(phase,time)=>{
      neck.rotationQuaternion!.copyFrom(neckPose);
      head.rotationQuaternion!.copyFrom(headPose);
      actor.animate(phase,time);
      neckPose.copyFrom(neck.rotationQuaternion!);
      headPose.copyFrom(head.rotationQuaternion!);
      const up=crown.computeWorldMatrix(true).getTranslation()
        .subtract(head.computeWorldMatrix(true).getTranslation()).normalize();
      const forward=actor.root.getDirection(Vector3.Forward());
      const right=actor.root.getDirection(Vector3.Right());
      const lift=Math.max(0,Math.min(1.05,Math.atan2(Vector3.Dot(up,forward),up.y)+.11));
      rotateWorldAxis(neck,right,-lift*.46);
      rotateWorldAxis(head,right,-lift*.54);
    };
    return true;
  });
  return {root:actor.root,ready,animate:(phase,time)=>sample(phase,time),
    dispose:actor.dispose};
}

/** Two dream actors share the dungeon's rig and attack clips. The room
 * supplies the route. Only a claw within reach starts the return to the
 * till, without adding enemies, hits or deaths to a campaign. */
export function pursuit({scene,lens}:EscapeStage,{sfx}:EscapeContext){
  const pair=[0,1].map(i=>visitor(scene,i));
  const heading=lens.rotation.clone();
  let ready:boolean|"unavailable"=false,attacker=-1,hit=false;
  sfx.prepareCombatSamples();
  void Promise.all(pair.map(actor=>actor.ready)).then(results=>{
    ready=results.every(Boolean)?true:"unavailable";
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
