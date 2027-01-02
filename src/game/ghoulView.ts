import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {createDungeonGhoulVisual} from "./dungeonGhoulVisual.ts";
import type {GroupActor} from "./groupCombat.ts";
import {ease} from "./escapeJourney.ts";

/** Keep real skinned triangles, UVs and weights. Trim at the shoulders on
 * this private instance only. No head inside the lens or floating props. */
function forearms(mesh:Mesh){
  const skin=mesh.skeleton!;
  const keep=new Set(skin.bones.filter(b=>/(?:Left|Right)(?:Hand|ForeArm|Arm)/.test(b.name)).map(b=>b.getIndex()));
  const joints=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind)!;
  const weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind)!;
  const visible=new Uint8Array(mesh.getTotalVertices());
  for(let i=0;i<visible.length;i++){
    let total=0;
    for(let k=i*4;k<i*4+4;k++){
      if(!keep.has(joints[k]))weights[k]=0;
      total+=weights[k];
    }
    if(total<.55)continue;
    visible[i]=1;
    for(let k=i*4;k<i*4+4;k++)weights[k]/=total;
  }
  const indices=mesh.getIndices()!,arms:number[]=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(visible[a]&&visible[b]&&visible[c])arms.push(a,b,c);
  }
  if(!arms.length||arms.length===indices.length)throw Error("Missing Ghoul forearm weights");
  mesh.setVerticesData(VertexBuffer.MatricesWeightsKind,weights,false,4);
  mesh.setIndices(arms);
  mesh.name="ghoul-first-person-skin";
  mesh.alwaysSelectAsActiveMesh=true;
}

/** The strike clips have static knuckles. Frame each wrist in
 * lens space using that hand's own index-to-pinky axis (asymmetric bind).
 * Strike travel spans the motor's lift, contact and recovery. */
export function ghoulView(lens:UniversalCamera,id:string){
  type Pose=(actor:GroupActor,t:number,fall:number,moving:boolean,reduced:boolean)=>void;
  const poses:Pose[]=[];
  const model=createDungeonGhoulVisual(lens.getScene(),id,"first-person",(asset,mesh)=>{
    forearms(mesh);
    const bones=asset.skeletons[0].bones;
    const finger=(name:string)=>/Hand.+[1-4]$/.test(name);
    for(const clip of asset.animationGroups){
      for(const entry of [...clip.targetedAnimations])
        if(!finger(entry.target.name))clip.removeTargetedAnimation(entry.animation);
    }
    for(const bone of bones){
      if(finger(bone.name)||bone.name.endsWith("Hand")||bone.name.endsWith("ForeArm"))continue;
      const node=bone.getTransformNode()!;
      node.position.setAll(0);node.rotationQuaternion=Quaternion.Identity();
    }
    for(const side of ["Left","Right"]){
      const node=(key:string)=>bones.find(b=>b.name.endsWith(side+key))!.getTransformNode()!;
      const arm=node("ForeArm"),hand=node("Hand"),sign=side==="Left"?1:-1;
      const across=node("HandIndex1").position.subtract(node("HandPinky1").position);
      const thumb=Math.atan2(-across.z,across.x);
      const upper=node("Arm");
      const bind=Quaternion.Inverse(hand.rotationQuaternion!);
      const elbow=Quaternion.Inverse(arm.rotationQuaternion!);
      upper.scaling.setAll(1.24);
      hand.scaling.setAll(1/1.24);
      // Bend around each finger's local knuckle axis. Mirror across
      // the palm rather than copying the differently oriented right rig.
      const curlAxis=new Vector3(across.x,0,across.z).normalize().scale(-sign);
      const fingers=["Index","Middle","Ring","Pinky","Thumb"].flatMap((key,i)=>{
        let basis=Quaternion.Identity();
        return [1,2,3].map(segment=>{
          const joint=node("Hand"+key+segment),rest=joint.rotationQuaternion!.clone();
          basis=basis.multiply(rest);
          const axis=curlAxis.applyRotationQuaternion(Quaternion.Inverse(basis));
          const weight=(key==="Thumb"?.32:1+i*.09)*(segment===1?.58:segment===2?1:.6);
          return {joint,rest,axis,weight,i};
        });
      });
      poses.push((a,t,fall,moving,reduced)=>{
        const age=a.phaseAge;
        const swipe=sign===(a.attacksStarted%2? -1:1);
        const lift=a.phase==="windup"?ease(age,0,.57):a.phase==="strike"?1-ease(age,0,.16):0;
        const hit=a.phase==="strike"?ease(age,0,.16)*(1-ease(age,.16,.34)):0;
        const back=a.phase==="recover"?1-ease(age,0,.56):a.phase==="strike"?ease(age,.16,.34):0;
        const guard=a.phase==="parry"?ease(age,0,.1):0;
        const flinch=a.phase==="hurt"?1-ease(age,0,.42):0;
        const dip=a.phase==="roll"?Math.sin(Math.PI*age/.54):0;
        const sway=reduced?0:moving?.019*Math.sin(a.distanceTraveled*4+sign):.008*Math.sin(t*3+sign);
        const grip=.13-.095*guard+.14*flinch+(swipe?.24*lift+.37*hit+.12*back:0);
        for(const {joint,rest,axis,weight,i} of fingers){
          const flex=grip+(reduced?0:.057*Math.sin(t*3.1+i*.75+sign));
          joint.rotationQuaternion=rest.multiply(Quaternion.RotationAxis(axis,weight*flex));
        }
        // glTF's conversion root mirrors local X in Babylon's left-handed scene.
        const aspect=lens.getEngine().getAspectRatio(lens);
        const spread=Math.min(.26,.17*aspect);
        const x=sign*(spread-.10*guard+(swipe?.075*lift-.176*hit-.20*back:0));
        const y=-.203+sway+.132*guard+.062*flinch-.12*dip-.51*fall+
          (swipe?.19*lift+.124*hit-.042*back:-.05*lift);
        const z=.417+.025*guard-.049*flinch+(swipe?.085*hit+.054*back:0);
        const yaw=sign*(-.38-.36*guard+(swipe?.26*lift-.61*hit-.84*back:0));
        const pitch=1.30-.83*guard-.37*flinch+(swipe?-.47*lift+.23*hit+.32*back:0);
        const roll=sign*(.55+.58*guard+(swipe?.44*lift-.56*hit:0));
        const palm=Quaternion.RotationYawPitchRoll(yaw,pitch,0)
          .multiply(Quaternion.RotationAxis(Vector3.Up(),(sign===1?Math.PI:0)-thumb+roll));
        // Bend the wrist independently. Keep the elbow below the frustum
        // through the swipe instead of driving it through the camera.
        const q=palm.multiply(bind);
        const dir=new Vector3(x-sign*.48,y+.52,z-.07).normalize();
        const align=Quaternion.Identity();
        Quaternion.FromUnitVectorsToRef(Vector3.Up().applyRotationQuaternion(q),dir,align);
        const fore=align.multiply(q),shoulder=fore.multiply(elbow);
        upper.rotationQuaternion=shoulder;
        hand.rotationQuaternion=Quaternion.Inverse(fore).multiply(palm);
        const offset=hand.position.applyRotationQuaternion(fore)
          .addInPlace(arm.position.applyRotationQuaternion(shoulder)).scaleInPlace(1.24);
        upper.position.set(x-offset.x,y-offset.y,z-offset.z);
      });
    }
  });
  model.root.parent=lens;
  return {ready:model.ready,dispose:model.dispose,
    pose(actor:GroupActor,t:number,fall:number,moving:boolean,reduced:boolean){
      if(!poses.length)return;
      model.root.setEnabled(true);
      const phase=actor.phase==="move"&&!moving?"idle":actor.phase;
      model.animate(phase,phase==="idle"?t:actor.phaseAge,actor.attacksStarted);
      for(const apply of poses)apply(actor,t,fall,moving,reduced);
    }};
}
