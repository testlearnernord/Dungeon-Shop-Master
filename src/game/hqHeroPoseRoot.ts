import {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {hqHeroRestCalibration} from "./hqHeroSockets.ts";

/** All translations are local to the caller's authoritative anchor. Only
 * horizontal root displacement is compensated; authored vertical motion
 * (including crouches, roll and death) remains intact. No key data is edited. */
export class HqHeroPoseRoot{
  private readonly hips;
  private readonly rest:Vector3;
  private readonly calibration;
  private groundLift=0;
  constructor(private readonly actor:HqHeroActor){
    const hips=actor.skeleton.bones.find(b=>b.name==="mixamorig:Hips")?.getTransformNode();
    if(!hips)throw Error("Missing HQ hips landmark");
    this.hips=hips;
    this.calibration=hqHeroRestCalibration(actor.body);
    actor.visualRoot.scaling.setAll(this.calibration.scale);
    this.resetOffset();
    this.rest=this.localHip();
  }
  private resetOffset():void{
    this.actor.visualRoot.position.set(0,this.calibration.groundOffset+this.groundLift,0);
    this.actor.visualRoot.computeWorldMatrix(true);
  }
  private localHip():Vector3{
    const anchor=this.actor.placementRoot;
    anchor.computeWorldMatrix(true);
    this.hips.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(this.hips.getAbsolutePosition(),anchor.getWorldMatrix().clone().invert());
  }
  setGroundLift(lift:number):void{
    if(!Number.isFinite(lift)||lift<0||lift>.025)throw RangeError("Invalid HQ ground lift");
    this.groundLift=lift;
  }
  /** Run after the sampled animation is applied. Idempotent on a paused pose. */
  update():void{
    this.resetOffset();
    const raw=this.localHip();
    this.actor.visualRoot.position.x=this.rest.x-raw.x;
    this.actor.visualRoot.position.z=this.rest.z-raw.z;
    this.actor.visualRoot.computeWorldMatrix(true);
  }
  snapshot(){
    const hip=this.localHip();
    return {rest:this.rest.asArray(),hip:hip.asArray(),offset:this.actor.visualRoot.position.asArray(),
      groundLift:this.groundLift,horizontalError:Math.hypot(hip.x-this.rest.x,hip.z-this.rest.z)};
  }
}
