import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import type {Skeleton} from "@babylonjs/core/Bones/skeleton";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {AdventurerRole} from "./adventurers.ts";
import {gearFromName} from "./gearCatalog.ts";
import type {HqHeroBody} from "./hqHeroSceneAssets.ts";

export type HqHand="Left"|"Right";
export type HqGearPart="sword"|"shield"|"spear"|"staff"|"vest";
export interface HqGearAttachment {
  readonly part:HqGearPart;
  readonly tier:1|2;
  readonly socket:HqHand|"torso";
}
export interface HqGripFrame {
  readonly center:Vector3;
  readonly axis:Vector3;
  readonly across:Vector3;
  readonly rotation:Quaternion;
}

/** The saved equipment, not a role's default weapon, decides visible parts.
 * Off-class and invalid equipment never materialize as phantom gear. */
export function hqGearAttachments(role:AdventurerRole,equipment:{readonly weapon:string|null;readonly armor:string|null}):HqGearAttachment[]{
  const parts:HqGearAttachment[]=[];
  const weapon=gearFromName(equipment.weapon),armor=gearFromName(equipment.armor);
  if(weapon?.slot==="weapon"&&weapon.role===role){
    const tier=weapon.tier;
    if(role==="tank")parts.push({part:"sword",tier,socket:"Right"},{part:"shield",tier,socket:"Left"});
    if(role==="DPS")parts.push({part:"spear",tier,socket:"Right"});
    if(role==="healer")parts.push({part:"staff",tier,socket:"Right"});
  }
  if(armor?.slot==="armor")parts.push({part:"vest",tier:armor.tier,socket:"torso"});
  return parts;
}

/** Audited source-space rest bounds, not posed/skinned contact bounds.
 * Preserve the authored relative body proportions; nominal female rest
 * height 1.80 world units establishes a common scale for both bodies. */
export const HQ_HERO_SOURCE_BOUNDS={
  female:{minY:5.960464477539063e-8,maxY:.9790716171264648},
  male:{minY:8.731149137020111e-9,maxY:.9365843534469604},
} as const;
export const HQ_HERO_WORLD_SCALE=1.80/(HQ_HERO_SOURCE_BOUNDS.female.maxY-HQ_HERO_SOURCE_BOUNDS.female.minY);
export function hqHeroRestCalibration(body:HqHeroBody){
  const bounds=HQ_HERO_SOURCE_BOUNDS[body];
  return {scale:HQ_HERO_WORLD_SCALE,groundOffset:-bounds.minY*HQ_HERO_WORLD_SCALE,
    height:(bounds.maxY-bounds.minY)*HQ_HERO_WORLD_SCALE};
}

function linked(skeleton:Skeleton,name:string):TransformNode{
  const node=skeleton.bones.find(b=>b.name==="mixamorig:"+name)?.getTransformNode();
  if(!node)throw Error("Missing HQ socket landmark "+name);
  return node;
}
function point(node:TransformNode):Vector3{
  node.computeWorldMatrix(true);
  return node.getAbsolutePosition().clone();
}

/** Common world-space palm geometry, extracted from the review proxy.
 * The frame follows the animated body; it never edits fingers or gameplay. */
export function hqGripFrame(palm:Vector3,index:Vector3,middle:Vector3,pinky:Vector3,thumb:Vector3):HqGripFrame|null{
  const y=index.subtract(pinky),x=middle.subtract(palm);
  if(y.lengthSquared()<1e-10)return null;
  y.normalize();x.subtractInPlace(y.scale(Vector3.Dot(x,y)));
  if(x.lengthSquared()<1e-10)return null;
  x.normalize();
  const z=Vector3.Cross(x,y).normalize();
  const center=Vector3.Lerp(Vector3.Lerp(index,pinky,.5),thumb,.2);
  return {center,axis:y,across:x,rotation:Quaternion.RotationQuaternionFromAxis(x,y,z)};
}

/** Full-size actors can move onto a uniformly scaled combat proxy. Their
 * existing world-space weapons must scale with them. Table miniatures already
 * inherit the anchor scale through their parent. */
export function hqWeaponDisplayScale(anchorScale:number,miniature:boolean):number {
  return miniature?1:anchorScale;
}

export function hqTwoHandSpearFrame(right:HqGripFrame,left:HqGripFrame):HqGripFrame|null{
  const y=left.center.subtract(right.center);
  if(y.lengthSquared()<1e-8)return null;
  y.normalize();
  const x=right.across.subtract(y.scale(Vector3.Dot(right.across,y)));
  if(x.lengthSquared()<1e-8)return null;
  x.normalize();
  return {center:right.center.clone(),axis:y,across:x,rotation:Quaternion.RotationQuaternionFromAxis(x,y,Vector3.Cross(x,y).normalize())};
}

/** Resolve per-actor linked nodes once. Read their world transforms after
 * sampling the pose. Back/torso landmarks are not approved armor fit. */
export class HqHeroSockets{
  private readonly hands:Record<HqHand,TransformNode[]>;
  private readonly spine:TransformNode;
  constructor(skeleton:Skeleton){
    const hand=(side:HqHand)=>["","Index1","Middle1","Pinky1","Thumb1"].map(s=>linked(skeleton,side+"Hand"+s));
    this.hands={Left:hand("Left"),Right:hand("Right")};
    this.spine=linked(skeleton,"Spine2");
  }
  hand(side:HqHand,space?:TransformNode):HqGripFrame|null{
    let p=this.hands[side].map(point);
    // Miniature weapons live under the scaled anchor. Compute the grip in
    // its local coordinates rather than placing a world-sized sword on a table.
    if(space){
      space.computeWorldMatrix(true);
      const inverse=space.getWorldMatrix().clone().invert();
      p=p.map(v=>Vector3.TransformCoordinates(v,inverse));
    }
    return hqGripFrame(p[0],p[1],p[2],p[3],p[4]);
  }
  torso():{center:Vector3;rotation:Quaternion}{
    this.spine.computeWorldMatrix(true);
    const rotation=Quaternion.Identity();
    this.spine.getWorldMatrix().decompose(undefined,rotation);
    return {center:point(this.spine),rotation};
  }
}
