/** Review-only bounded wrist alignment for the retained spear thrust.
 * This adjusts only linked hand rotations, not the arm chain, finger curl,
 * root motion, gameplay or the immutable source animation.
 * The caller restores the previous authored pose BEFORE sampling any clip. */
import {Quaternion,Vector3} from "@babylonjs/core";
import {HqHeroSockets,hqTwoHandSpearFrame} from "../../src/game/hqHeroSockets.ts";

export const MAX_WRIST_CORRECTION=Math.PI/3;
const sides=["Right","Left"];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const alignment=(shaft,hand)=>Math.abs(Vector3.Dot(shaft.axis,hand.axis));

/** Shortest local-space rotation toward an unoriented shaft axis.
 * Transforming through the parent's inverse includes mirrored GLTF roots.
 * Never rotate a wrist by more than the remaining budget. */
export function wristDelta(from,to,budget){
  if(!Number.isFinite(budget)||budget<0||from.lengthSquared()<1e-10||to.lengthSquared()<1e-10)
    throw Error("Invalid wrist correction input");
  const a=from.normalizeToNew(),b=to.normalizeToNew();
  if(Vector3.Dot(a,b)<0)b.negateInPlace();
  const dot=clamp(Vector3.Dot(a,b),-1,1);
  const angle=Math.min(Math.acos(dot),budget);
  const cross=Vector3.Cross(a,b);
  if(angle<1e-7||cross.lengthSquared()<1e-12)return {rotation:Quaternion.Identity(),angle:0};
  return {rotation:Quaternion.RotationAxis(cross.normalize(),angle),angle};
}
export function createSpearWristRepair(skeleton){
  const sockets=new HqHeroSockets(skeleton);
  const nodes=Object.fromEntries(sides.map(side=>{
    const node=skeleton.bones.find(b=>b.name==="mixamorig:"+side+"Hand")?.getTransformNode();
    if(!node||!node.parent||!node.rotationQuaternion)throw Error("Missing linked wrist "+side);
    return [side,node];
  }));
  let original=null,evidence=null;
  function sample(){
    const right=sockets.hand("Right"),left=sockets.hand("Left");
    if(!right||!left)return null;
    const shaft=hqTwoHandSpearFrame(right,left);
    return shaft?{right,left,shaft}:null;
  }
  function restore(){
    if(original){
      for(const side of sides){nodes[side].rotationQuaternion.copyFrom(original[side]);nodes[side].computeWorldMatrix(true);}
      original=null;
    }
    evidence=null;
  }
  function apply(profileCorrections=null){
    if(original)throw Error("Restore authored wrists before sampling");
    const start=sample();if(!start)return null;
    original=Object.fromEntries(sides.map(side=>[side,nodes[side].rotationQuaternion.clone()]));
    const positions=Object.fromEntries(sides.map(side=>[side,nodes[side].getAbsolutePosition().clone()]));
    const spent={Right:0,Left:0};
    try{
      // Recompute the grip centers after each correction; rotating a
      // palm shifts its center even though the wrist pivot stays fixed.
      if(profileCorrections){
        for(const [i,side] of sides.entries()){
          const q=profileCorrections[i];
          if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>1e-5)throw Error("Invalid profile correction");
          const angle=2*Math.acos(clamp(Math.abs(q[3]),0,1));
          if(angle>MAX_WRIST_CORRECTION+1e-6)throw Error("Profile exceeded wrist budget");
          nodes[side].rotationQuaternion.copyFrom(Quaternion.FromArray(q).multiply(original[side]).normalize());
          nodes[side].computeWorldMatrix(true);spent[side]=angle;
        }
      }else for(let iteration=0;iteration<4;iteration++)for(const side of sides){
        const current=sample();if(!current)throw Error("Degenerate shaft during wrist fit");
        const hand=side==="Right"?current.right:current.left;
        const node=nodes[side];node.parent.computeWorldMatrix(true);
        const inverse=node.parent.getWorldMatrix().clone().invert();
        const from=Vector3.TransformNormal(hand.axis,inverse),to=Vector3.TransformNormal(current.shaft.axis,inverse);
        const {rotation,angle}=wristDelta(from,to,Math.max(0,Math.min(MAX_WRIST_CORRECTION-spent[side],MAX_WRIST_CORRECTION/2)));
        if(!angle)continue;
        node.rotationQuaternion.copyFrom(rotation.multiply(node.rotationQuaternion).normalize());
        node.computeWorldMatrix(true);spent[side]+=angle;
      }
      const end=sample();if(!end)throw Error("Degenerate corrected shaft");
      evidence={
        before:[alignment(start.shaft,start.right),alignment(start.shaft,start.left)],
        after:[alignment(end.shaft,end.right),alignment(end.shaft,end.left)],
        separationBefore:Vector3.Distance(start.right.center,start.left.center),
        separationAfter:Vector3.Distance(end.right.center,end.left.center),
        shaftDirection:end.shaft.axis.asArray(),
        wrists:sides.map(side=>{
          const node=nodes[side],q=node.rotationQuaternion;
          const originalQ=original[side];
          const dot=Math.abs(q.x*originalQ.x+q.y*originalQ.y+q.z*originalQ.z+q.w*originalQ.w);
          return {side,spent:spent[side],angle:2*Math.acos(clamp(dot,0,1)),
            drift:Vector3.Distance(node.getAbsolutePosition(),positions[side]),
            correction:q.multiply(originalQ.conjugate()).normalize().asArray()};
        }),
      };
      return evidence;
    }catch(error){restore();throw error;}
  }
  return {apply,restore,snapshot:()=>evidence,
    rotations:()=>sides.map(side=>nodes[side].rotationQuaternion.asArray())};
}
