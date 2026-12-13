import {createHqDerivedGroup} from "./hqHeroDerivedGroups.ts";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { HqHeroActor } from "./hqHeroSceneAssets.ts";
import { HqHeroActionCatalog, type HqHeroAction, type HqHeroSelection } from "./hqHeroActions.ts";

interface Track { readonly group:AnimationGroup; readonly clip:string; }
export interface HqPoseSample {readonly action:HqHeroAction;readonly progress:number;readonly variant?:number}

/** Presentation-only normalized sampling. The caller supplies committed pose
 * progress (or its display interpolation), including reverse replay seeks.
 * No animation event controls time, damage, movement, or inventory. */
export class HqHeroAnimationController {
  private active:Track|null=null;
  private outgoing:Track|null=null;
  private closed=false;
  private readonly derived=new Map<string,AnimationGroup>();
  groupForClip(id:string):AnimationGroup|undefined{
    const source=this.actor.groups.get(id);if(source)return source;
    const cached=this.derived.get(id);if(cached)return cached;
    const group=createHqDerivedGroup(this.actor,id);if(!group)return undefined;
    this.derived.set(id,group);return group;
  }
  constructor(private readonly actor:HqHeroActor,private readonly catalog:HqHeroActionCatalog) {}

  get outgoingClip():string|null{return this.outgoing?.clip??null;}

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
    const group=this.groupForClip(selection.clip);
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

  /** Explicit two-pose transition. Reconstruct the outgoing sample even on
   * direct seek, rather than relying on whichever clip last rendered. */
  poseFrom(target:HqPoseSample,source:HqPoseSample,blend:number):HqHeroSelection{
    if(!Number.isFinite(blend)||!Number.isFinite(source.progress))throw RangeError("Invalid HQ transition");
    const from=this.catalog.select(source.action,source.variant??0);
    const to=this.catalog.select(target.action,target.variant??0);
    if(blend>=1||from.status!=="selected"||to.status!=="selected"||from.clip===to.clip)
      return this.pose(target.action,target.progress,target.variant??0);
    if(this.active?.clip!==to.clip||this.outgoing?.clip!==from.clip){
      this.pose(source.action,source.progress,source.variant??0);
    }else{
      const group=this.outgoing.group;
      const progress=Math.max(0,Math.min(1,source.progress));
      group.goToFrame(group.from+(group.to-group.from)*progress,true);
    }
    return this.pose(target.action,target.progress,target.variant??0,blend);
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
    for(const group of this.derived.values())group.dispose();this.derived.clear();
    this.closed=true;
  }
}
