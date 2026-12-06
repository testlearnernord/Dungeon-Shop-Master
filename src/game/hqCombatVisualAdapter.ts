import type {HeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation,HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";
import type {GroupReplayFrame,CombatantSpec,GroupCombatCue} from "./groupCombat.ts";
import {hqCombatCue} from "./hqCombatCue.ts";

/** One presentation bridge per existing actor. The procedural root retains
 * camera/HUD/grapple ownership; only its body meshes are hidden. The HQ
 * anchor uses committed position/heading, not legacy roll/squash transforms. */
export class HqCombatVisualAdapter{
  private readonly request:HqHeroPresentation;
  private readonly legacy;
  private closed=false;
  private current="loading";
  constructor(owner:HqHeroPresentationScene,model:HeroVisual,identity:HqPresentationIdentity){
    this.legacy=model.root.getChildMeshes().map(mesh=>({mesh,visible:mesh.isVisible}));
    this.request=owner.create(identity,"combat-hq-"+identity.id);
  }
  get ready(){return this.request.ready;}
  private visibility(hq:boolean):void{
    for(const entry of this.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  hide(reason="absent"):void{
    this.request.hide();this.visibility(false);this.current=reason;
  }
  update(spec:CombatantSpec,actor:GroupReplayFrame["actors"][number],time:number,age:number,
    frames:readonly GroupReplayFrame[],cues:readonly GroupCombatCue[]):void{
    if(this.closed)return;
    const selection=hqCombatCue(spec,actor,time,age,frames,cues);
    if(this.request.state.status!=="ready"){this.hide(this.request.state.status);return;}
    if(selection.status==="legacy"){this.hide(selection.reason);return;}
    try{
      const body=this.request.state.actor;
      body.anchor.position.set(actor.x,.10,actor.z);
      body.anchor.rotationQuaternion=null;
      body.anchor.rotation.set(0,actor.heading,0);
      body.mesh.isPickable=false;body.mesh.checkCollisions=false;
      this.request.setOccupiedHands(selection.action==="combat.heal.item"?["Right"]:[]);
      // Only the child visual turns into an actual lateral roll. The
      // authoritative anchor and its heading remain untouched.
      body.visualRoot.rotationQuaternion=null;
      body.visualRoot.rotation.set(0,selection.visualYaw??0,0);
      const result=this.request.pose(selection.action,selection.progress,selection.variant??0);
      if(result.status!=="selected"){this.hide("missing-clip");return;}
      this.current=selection.action;this.visibility(true);
    }catch(error){console.warn("HQ combat visual fallback",error);this.dispose();}
  }
  snapshot(){
    const state=this.request.state;
    return {status:state.status,cue:this.current,body:state.status==="ready"?state.actor.body:null,
      visible:state.status==="ready"&&state.actor.anchor.isEnabled(),
      position:state.status==="ready"?state.actor.anchor.position.asArray():null,
      heading:state.status==="ready"?state.actor.anchor.rotation.y:null,
      legacyVisible:this.legacy.some(e=>!e.mesh.isDisposed()&&e.mesh.isVisible&&e.mesh.isEnabled())};
  }
  dispose():void{
    if(this.closed)return;this.closed=true;this.visibility(false);this.request.dispose();this.current="disposed";
  }
}
