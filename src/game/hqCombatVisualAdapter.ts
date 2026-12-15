import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector";
import {HqHeroSockets} from "./hqHeroSockets.ts";
import type {HeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation,HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";
import type {GroupReplayFrame,CombatantSpec,GroupCombatCue,GroupOutcome} from "./groupCombat.ts";
import {hqCombatCue,hqCombatTransition} from "./hqCombatCue.ts";
import {hqCombatFaceContext} from "./hqHeroRuntimeFace.ts";
import {hqIdentityFacePhase,hqDisplayedSpeech,type HqSpeechTurn} from "./hqHeroLivingActing.ts";

/** One presentation bridge per existing actor. The procedural root retains
 * camera/HUD/grapple ownership; only its body meshes are hidden. The HQ
 * anchor uses committed position/heading, not legacy roll/squash transforms. */
export class HqCombatVisualAdapter{
  private readonly request:HqHeroPresentation;
  private readonly traits:HqPresentationIdentity["traits"];
  private readonly legacy;
  private closed=false;
  private current="loading";
  private physical:"held"|"flight"|null=null;
  private sockets:HqHeroSockets|null=null;
  private gripError:number|null=null;
  private blendWeight=1;
  constructor(owner:HqHeroPresentationScene,model:HeroVisual,identity:HqPresentationIdentity){
    this.legacy=model.root.getChildMeshes().map(mesh=>({mesh,visible:mesh.isVisible}));
    this.traits=identity.traits;
    this.request=owner.create(identity,"combat-hq-"+identity.id);
  }
  get ready(){return this.request.ready;}
  private visibility(hq:boolean):void{
    for(const entry of this.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  hide(reason="absent"):void{
    this.request.hide();this.visibility(false);this.current=reason;this.physical=null;this.gripError=null;this.blendWeight=1;
  }
  update(spec:CombatantSpec,actor:GroupReplayFrame["actors"][number],time:number,age:number,
    frames:readonly GroupReplayFrame[],cues:readonly GroupCombatCue[],participants:readonly CombatantSpec[]=[],encounterId="face-view",outcome?:GroupOutcome,turn?:HqSpeechTurn|null):void{
    if(this.closed)return;
    const selection=hqCombatCue(spec,actor,time,age,frames,cues);
    if(this.request.state.status!=="ready"){this.hide(this.request.state.status);return;}
    if(selection.status==="legacy"){this.hide(selection.reason);return;}
    try{
      const body=this.request.state.actor;
      body.anchor.position.set(actor.x,.10,actor.z);
      body.anchor.rotationQuaternion=null;
      body.anchor.rotation.set(0,actor.heading,0);
      body.placementRoot.position.setAll(0);
      body.placementRoot.rotationQuaternion=Quaternion.Identity();
      this.physical=selection.physical??null;this.gripError=null;
      body.mesh.isPickable=false;body.mesh.checkCollisions=false;
      this.request.setOccupiedHands(selection.physical?["Left","Right"]:selection.action==="combat.heal.item"?["Right"]:[]);
      // Only the child visual turns into an actual lateral roll. The
      // authoritative anchor and its heading remain untouched.
      body.visualRoot.rotationQuaternion=null;
      body.visualRoot.rotation.set(0,selection.visualYaw??0,0);
      const transition=hqCombatTransition(spec,actor,time,age,frames,cues,selection);
      this.blendWeight=transition?.weight??1;
      const result=this.request.pose(selection.action,selection.progress,selection.variant??0,this.blendWeight,transition?.source,this.request.anatomicalStatus==="ready"?{...hqCombatFaceContext(actor.id,time,frames,cues,participants,encounterId,outcome),...hqDisplayedSpeech(actor.id,turn??null,false),traits:this.traits,phase:hqIdentityFacePhase(actor.id)}:undefined);
      if(result.status!=="selected"){this.hide("missing-clip");return;}
      this.current=selection.action;this.visibility(true);
    }catch(error){console.warn("HQ combat visual fallback",error);this.dispose();}
  }
  /** Apply the existing Troll presentation after its animated socket has
   * been evaluated. Only the placement child moves. Root compensation and
   * world-space wearable sockets remain in the regular shared sync path. */
  applyGrapple(position:Vector3,orientation:Quaternion|null,torsoTarget:Vector3|null):void{
    if(!this.physical||this.request.state.status!=="ready"||!this.request.state.actor.anchor.isEnabled())return;
    try{
      const body=this.request.state.actor,placement=body.placementRoot;
      const inverse=body.anchor.computeWorldMatrix(true).clone().invert();
      const heading=Quaternion.RotationYawPitchRoll(body.anchor.rotation.y,0,0);
      placement.rotationQuaternion=orientation?Quaternion.Inverse(heading).multiply(orientation):Quaternion.Identity();
      placement.position.copyFrom(Vector3.TransformCoordinates(position,inverse));
      placement.computeWorldMatrix(true);
      this.request.sync();
      if(this.physical==="held"&&torsoTarget){
        this.sockets??=new HqHeroSockets(body.skeleton);
        const delta=torsoTarget.subtract(this.sockets.torso().center);
        placement.position.addInPlace(Vector3.TransformNormal(delta,inverse));
        placement.computeWorldMatrix(true);
        this.request.sync();
        this.gripError=Vector3.Distance(torsoTarget,this.sockets.torso().center);
      }
    }catch(error){console.warn("HQ grapple visual fallback",error);this.dispose();}
  }
  snapshot(){
    const state=this.request.state;
    return {status:state.status,acting:this.request.actingSample,anatomy:this.request.anatomicalStatus,anatomyPerformance:this.request.anatomicalPerformance,bodyPerformance:this.request.bodyPerformance,cue:this.current,body:state.status==="ready"?state.actor.body:null,
      visible:state.status==="ready"&&state.actor.anchor.isEnabled(),
      position:state.status==="ready"?state.actor.anchor.position.asArray():null,
      heading:state.status==="ready"?state.actor.anchor.rotation.y:null,
      physical:this.physical,gripError:this.gripError,blendWeight:this.blendWeight,
      placement:state.status==="ready"?state.actor.placementRoot.position.asArray():null,
      legacyVisible:this.legacy.some(e=>!e.mesh.isDisposed()&&e.mesh.isVisible&&e.mesh.isEnabled())};
  }
  dispose():void{
    if(this.closed)return;this.closed=true;this.visibility(false);this.request.dispose();this.current="disposed";
  }
}
