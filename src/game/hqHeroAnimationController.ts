import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { HqHeroActor } from "./hqHeroSceneAssets.ts";
import { HqHeroActionCatalog, type HqHeroAction, type HqHeroSelection } from "./hqHeroActions.ts";

interface Track { readonly group:AnimationGroup; readonly clip:string; }

/** Presentation-only normalized sampling. The caller supplies committed pose
 * progress (or its display interpolation), including reverse replay seeks.
 * No animation event controls time, damage, movement, or inventory. */
export class HqHeroAnimationController {
  private active:Track|null=null;
  private outgoing:Track|null=null;
  private closed=false;
  constructor(private readonly actor:HqHeroActor,private readonly catalog:HqHeroActionCatalog) {}

  private stop(track:Track|null):void {
    if(track?.group.isStarted)track.group.stop();
  }

  /** blend is absolute transition progress, not an internally running clock.
   * At 1 the outgoing group is disposed from playback, not from the actor.
   * A missing cue clears playback and reports the need for a legacy adapter. */
  pose(action:HqHeroAction,progress:number,variant=0,blend=1):HqHeroSelection {
    if(this.closed)throw Error("HQ animation controller disposed");
    if(!Number.isFinite(progress)||!Number.isFinite(blend))throw RangeError("Invalid HQ pose progress");
    const selection=this.catalog.select(action,variant);
    if(selection.status==="missing"){this.clear();return selection;}
    const group=this.actor.groups.get(selection.clip);
    if(!group||group.to<=group.from)throw Error("Missing HQ actor clip: "+selection.clip);
    const fraction=Math.max(0,Math.min(1,progress));
    const weight=Math.max(0,Math.min(1,blend));
    if(this.active?.clip!==selection.clip){
      this.stop(this.outgoing);
      this.outgoing=this.active;
      this.active={group,clip:selection.clip};
      if(group.isStarted)group.stop();
      group.start(true,1,group.from,group.to);
      group.pause();
    }
    if(this.outgoing&&weight<1){
      this.outgoing.group.setWeightForAllAnimatables(1-weight);
      group.setWeightForAllAnimatables(weight);
    }else{
      this.stop(this.outgoing);
      this.outgoing=null;
      group.setWeightForAllAnimatables(1);
    }
    group.goToFrame(group.from+(group.to-group.from)*fraction,true);
    return selection;
  }

  clear():void {
    this.stop(this.active);
    this.stop(this.outgoing);
    this.active=null;
    this.outgoing=null;
  }
  dispose():void {
    if(this.closed)return;
    this.clear();
    this.closed=true;
  }
}
