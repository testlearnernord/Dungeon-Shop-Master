import type {Scene} from "@babylonjs/core/scene";
import type {Observer} from "@babylonjs/core/Misc/observable";
import type {AdventurerRole} from "./adventurers.ts";
import type {TraitId} from "./traitCatalog.ts";
import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
import {hqAppearanceForIdentity,hqAppearanceForPreview} from "./hqHeroAppearance.ts";
import {HqHeroSceneAssets,type HqHeroActor} from "./hqHeroSceneAssets.ts";
import {HqHeroAnimationController,type HqPoseSample} from "./hqHeroAnimationController.ts";
import type {HqHeroAction,HqHeroSelection} from "./hqHeroActions.ts";
import {HqHeroPoseRoot} from "./hqHeroPoseRoot.ts";
import {hqHeroGroundLift} from "./hqHeroGroundLift.ts";
import {HqHeroGarmentAssets,type HqHeroGarments} from "./hqHeroGarments.ts";
import {HqWeaponAssets,type HqHeroWearableWeapons,type HqWeaponUrls} from "./hqHeroWearableWeapons.ts";
import type {HqHeroPreviewLibrary} from "./hqHeroPreviewLibrary.ts";
import {createHqRuntimeAnatomicalPreview,readHqAnatomicalSource,type HqAnatomicalPreview} from "./hqHeroAnatomicalPreview.ts";
import {prepareHqRuntimeHead} from "./hqHeroPreparedCache.ts";
import {hqActorLoadStage} from "./hqHeroLoadScheduling.ts";
import {HqRuntimeHeadAssets,hqRuntimeFaceSample,type HqRuntimeFaceContext} from "./hqHeroRuntimeFace.ts";

// Animated actors inside a scaled parent keep full anatomy, but their
// weapons use the same local grip space as the static tabletop figures.
type PresentationMode="world"|"scaled"|"miniature";

export interface HqPresentationIdentity {
  readonly id:string;
  readonly name:string|null;
  /** Named story actors can have a fixed portrait without entering the campaign roster. */
  readonly portraitOverride?:{portrait:number;body:HqHeroBody};
  readonly traits?:readonly TraitId[];
  readonly role:AdventurerRole;
  readonly equipment:{readonly weapon:string|null;readonly armor:string|null};
}
export type HqPresentationState =
  | {readonly status:"loading"}
  | {readonly status:"unresolved"}
  | {readonly status:"failed";readonly error:unknown}
  | {readonly status:"disposed"}
  | {readonly status:"ready";readonly actor:HqHeroActor};

/** One opt-in visual instance. Callers retain the authoritative world anchor,
 * action and progress. Unsupported cues hide the HQ body and explicitly ask
 * the caller to use its existing presentation; no invented fallback action. */
export class HqHeroPresentation {
  private current:HqPresentationState={status:"loading"};
  private readonly cancellation=new AbortController();
  private animation:HqHeroAnimationController|null=null;
  private root:HqHeroPoseRoot|null=null;
  private weapons:HqHeroWearableWeapons|null=null;
  private garments:HqHeroGarments|null=null;
  private shown=false;
  private anatomy:HqAnatomicalPreview|null=null;
  private faceStatus:"disabled"|"ready"|"unsupported"|"failed"="disabled";
  private faceSample:ReturnType<typeof hqRuntimeFaceSample>|null=null;
  private faceDirty=false;
  private facePose:{action:HqHeroAction;progress:number;variant:number}|null=null;
  private faceAbsolute=true;
  get actingSample(){return this.faceSample?{...this.faceSample,headSteering:this.anatomy?.headSteering??null}:null;}
  get anatomicalStatus(){return this.faceStatus;}
  private activeSeconds=1;
  get clipSeconds(){return this.activeSeconds;}
  private faceTiming:Readonly<{cache:string;source:"baked"|"worker";decodeMs:number;bakeError?:string;workerMs:number;waitMs:number;queueMs:number;uploadMs:number;maxStepMs:number;steps:number;bodyMs:number;headAssetMs:number;totalMs:number}>|null=null;
  get anatomicalPerformance(){return this.faceTiming;}
  private bodyTiming:Readonly<{bodyTemplateMs:number;weaponTemplateMs:number;templateWaitMs:number;cloneMs:number;gearMs:number;garmentMs:number;queueMs:number;totalMs:number}>|null=null;
  get bodyPerformance(){return this.bodyTiming;}
  private afterSync:(()=>void)|null=null;
  readonly ready:Promise<HqPresentationState>;
  readonly miniature:boolean;
  readonly appearance:ReturnType<typeof hqAppearanceForIdentity>;
  get state():HqPresentationState{return this.current;}
  constructor(identity:HqPresentationIdentity,name:string,
    assets:HqHeroSceneAssets,weaponAssets:HqWeaponAssets,garmentAssets:HqHeroGarmentAssets,library:HqHeroPreviewLibrary,
    private readonly release:()=>void,preview?:NonNullable<ReturnType<typeof hqAppearanceForIdentity>>,headAssets?:HqRuntimeHeadAssets,mode:PresentationMode="world"){
    const miniature=this.miniature=mode==="miniature";
    const fixed=identity.portraitOverride;
    const appearance=preview??(fixed?hqAppearanceForPreview(fixed.portrait,fixed.body):hqAppearanceForIdentity(identity.id,identity.name));
    this.appearance=appearance;
    const body=appearance?.body;
    if(!body){
      this.current={status:"unresolved"};
      this.ready=Promise.resolve(this.current);
      return;
    }
    const role=identity.role,equipment={...identity.equipment};
    this.ready=(async()=>{
      let actor:HqHeroActor|null=null;
      const requested=performance.now();
      try{
        // Overlap template IO, but serialize expensive actor-local construction
        // in opt-in runtime. The Lab remains synchronous after template load.
        const signal=this.cancellation.signal,staged=(!!headAssets&&!preview)||miniature;
        let bodyTemplateMs=0,weaponTemplateMs=0,queueMs=0,cloneMs=0,gearMs=0,garmentMs=0;
        const stage=async<T>(work:()=>T|Promise<T>)=>{
          const queued=performance.now();
          const run=()=>{queueMs+=performance.now()-queued;return work();};
          return staged?hqActorLoadStage(signal,run):run();
        };
        await Promise.all([
          assets.prepare(library.assets[body]).then(()=>{bodyTemplateMs=performance.now()-requested;}),
          weaponAssets.prepare().then(()=>{weaponTemplateMs=performance.now()-requested;}),
        ]);
        const templateWaitMs=performance.now()-requested;
        if(signal.aborted)return this.current;
        const created=await stage(async()=>{
          const start=performance.now();
          const model=await assets.createActor(library.assets[body],name,signal);
          model.anchor.setEnabled(false);cloneMs=performance.now()-start;return model;
        });
        actor=created;
        if(signal.aborted){actor.dispose();return this.current;}
        await stage(()=>{
          const start=performance.now();
          this.animation=new HqHeroAnimationController(created,library.catalog);
          this.root=new HqHeroPoseRoot(created);
          this.weapons=weaponAssets.create(created,mode!=="world");
          this.weapons.setEquipment(role,equipment);gearMs=performance.now()-start;
        });
        if(signal.aborted){actor.dispose();return this.current;}
        await stage(()=>{
          const start=performance.now();
          this.garments=garmentAssets.create(created,appearance?.reference?.accent??null);
          this.garments.setEquipment(role,equipment.armor);garmentMs=performance.now()-start;
        });
        if(signal.aborted){actor.dispose();return this.current;}
        this.bodyTiming={bodyTemplateMs,weaponTemplateMs,templateWaitMs,cloneMs,gearMs,garmentMs,queueMs,totalMs:performance.now()-requested};
        // Keep garment templates derived from the unmodified source mesh.
        // An anatomy-enabled full-size actor must not become a faceless HQ body.
        if(headAssets&&appearance&&!preview&&!miniature){
          try{
            const bodyMs=performance.now()-requested;
            const pair=await headAssets.load(appearance.portrait,body);
            const headAssetMs=performance.now()-requested-bodyMs;
            if(this.cancellation.signal.aborted){actor.dispose();return this.current;}
            if(pair){
              const prepared=await prepareHqRuntimeHead(library.assets[body].url,readHqAnatomicalSource(actor),pair.asset,pair.oral);
              if(this.cancellation.signal.aborted){actor.dispose();return this.current;}
              const upload=await createHqRuntimeAnatomicalPreview(actor,pair.asset,pair.oral,prepared.prepared,this.cancellation.signal);
              if(this.cancellation.signal.aborted){upload.preview.dispose();actor.dispose();return this.current;}
              this.anatomy=upload.preview;
              this.faceTiming={cache:prepared.cache,source:prepared.source,decodeMs:prepared.decodeMs,bakeError:prepared.bakeError,workerMs:prepared.workerMs,waitMs:prepared.waitMs,queueMs:upload.queueMs,uploadMs:upload.uploadMs,maxStepMs:upload.maxStepMs,steps:upload.steps,bodyMs,headAssetMs,totalMs:performance.now()-requested};
              this.faceStatus="ready";
            }else{this.faceStatus="unsupported";throw Error("No anatomical source for this full-size hero");}
          }catch(error){
            if(this.cancellation.signal.aborted){actor.dispose();return this.current;}
            if(this.faceStatus!=="unsupported")this.faceStatus="failed";
            console.warn("HQ anatomical fallback",error);throw error;
          }
        }
        this.current={status:"ready",actor};
      }catch(error){
        this.anatomy?.dispose();this.anatomy=null;
        this.garments?.dispose();this.weapons?.dispose();this.animation?.dispose();actor?.dispose();
        this.garments=null;
        this.weapons=null;this.animation=null;this.root=null;
        if(!this.cancellation.signal.aborted)this.current={status:"failed",error};
      }
      return this.current;
    })();
  }
  pose(action:HqHeroAction,progress:number,variant=0,blend=1,source?:HqPoseSample,face?:HqRuntimeFaceContext):HqHeroSelection{
    if(this.current.status!=="ready"||!this.animation)throw Error("HQ presentation is not ready");
    if(this.faceStatus==="failed"||this.faceStatus==="unsupported"){this.hide();return {status:"missing",action};}
    this.weapons?.clearSpearGrip();this.anatomy?.clearHeadSteering();
    const result=source?this.animation.poseFrom({action,progress,variant},source,blend):this.animation.pose(action,progress,variant,blend);
    if(result.status==="selected"){
      const target=hqHeroGroundLift(this.current.actor.body,result.clip);
      const outgoing=this.animation.outgoingClip;
      const weight=Math.max(0,Math.min(1,blend));
      const lift=outgoing===null?target:hqHeroGroundLift(this.current.actor.body,outgoing)*(1-weight)+target*weight;
      this.root?.setGroundLift(lift);
    }else{
      this.root?.setGroundLift(0);
    }
    this.shown=result.status==="selected";
    this.weapons?.setTwoHandSpear(action==="combat.attack.spear"&&this.shown);
    if(result.status==="selected"){
      const g=this.animation.groupForClip(result.clip),fps=g?.targetedAnimations[0]?.animation.framePerSecond??30;
      this.activeSeconds=g&&fps>0?(g.to-g.from)/fps:1;
    }
    if(this.anatomy&&this.shown&&result.status==="selected"){
      const seconds=this.activeSeconds*Math.max(0,Math.min(1,progress));
      this.facePose={action,progress,variant};
      this.sampleFace(face??{time:seconds});
    }else{this.faceSample=null;this.faceDirty=false;this.facePose=null;}
    this.current.actor.anchor.setEnabled(this.shown);
    this.sync();
    if(this.anatomicalStatus==="failed")return {status:"missing",action};
    return result;
  }
  private sampleFace(context:HqRuntimeFaceContext):void{
    const pose=this.facePose;if(!pose)return;
    const previous=this.faceSample,next=hqRuntimeFaceSample(pose.action,pose.progress,pose.variant,context);
    // Live blends; replay, seeks, hidden actors and discontinuities reset.
    this.faceAbsolute=!next.live||!previous?.live||next.time<previous.time||next.time-previous.time>.35;
    this.faceSample=next;this.faceDirty=true;
  }
  /** Face only: no clip/root/gear/cargo or world writes. */
  refreshFace(context:HqRuntimeFaceContext):void{
    if(!this.shown||!this.anatomy||this.current.status!=="ready"||!this.facePose)return;
    this.sampleFace(context);this.syncFace();
  }
  /** Explicit visual fallback without discarding the loaded actor. */
  hide():void{
    this.shown=false;this.faceSample=null;this.faceDirty=false;this.facePose=null;
    if(this.current.status!=="ready")return;
    this.weapons?.setTwoHandSpear(false);this.anatomy?.clearHeadSteering();this.animation?.clear();this.root?.setGroundLift(0);
    this.current.actor.anchor.setEnabled(false);this.weapons?.update();
  }
  setEquipment(role:AdventurerRole,equipment:HqPresentationIdentity["equipment"]):void{
    if(this.current.status!=="ready"||!this.weapons)throw Error("HQ presentation is not ready");
    this.weapons.setEquipment(role,equipment);
    this.garments?.setEquipment(role,equipment.armor);
  }
  setOccupiedHands(hands:readonly ("Left"|"Right")[]):void{
    this.weapons?.setOccupiedHands(hands);
  }
  /** Optional borrowed-prop synchronization after root and weapon updates. */
  setAfterSync(callback:(()=>void)|null):void{this.afterSync=callback;}
  sync():void{
    if(this.current.status!=="ready")return;
    if(this.shown)this.root?.update();
    this.syncFace();
    this.weapons?.update();
    if(this.shown)this.afterSync?.();
  }
  private syncFace():void{
    if(!this.shown||!this.anatomy||!this.faceSample||(!this.faceDirty&&!this.anatomy.needsHeadSteeringRefresh()))return;
    const s=this.faceSample;this.faceDirty=false;
    try{this.anatomy.setExpression(s.time,s.smile,s.mouth,s.track,s.blink,"auto",s.inspect,s.emotion,s.intensity,[],s.attention?{...s.attention,headGain:s.headGain}:undefined,this.faceAbsolute);}
    catch(error){this.anatomy.dispose();this.anatomy=null;this.faceStatus="failed";this.hide();console.warn("HQ facial pose fallback",error);}
  }
  diagnostics(){
    if(this.current.status!=="ready")throw Error("HQ presentation is not ready");
    return {appearance:this.appearance,root:this.root!.snapshot(),weapons:this.weapons!.snapshot(),garments:this.garments!.snapshot()};
  }
  dispose():void{
    if(this.current.status==="disposed")return;
    const previous=this.current;
    this.current={status:"disposed"};this.cancellation.abort();this.shown=false;
    this.anatomy?.dispose();this.anatomy=null;this.faceSample=null;this.faceDirty=false;this.facePose=null;
    this.garments?.dispose();this.garments=null;
    this.weapons?.dispose();this.animation?.dispose();
    if(previous.status==="ready")previous.actor.dispose();
    this.afterSync=null;this.weapons=null;this.animation=null;this.root=null;this.release();
  }
}

/** Explicit scene owner, with one post-animation sync and independent
 * actor resources. The ordinary runtime enables anatomical staging by default. */
export class HqHeroPresentationScene{
  private readonly assets:HqHeroSceneAssets;
  private readonly weapons:HqWeaponAssets;
  private readonly garments:HqHeroGarmentAssets;
  private readonly requests=new Map<string,HqHeroPresentation>();
  private readonly heads?:HqRuntimeHeadAssets;
  private readonly observer:Observer<Scene>;
  private closed=false;
  constructor(private readonly scene:Scene,private readonly library:HqHeroPreviewLibrary,urls:HqWeaponUrls,anatomicalBase?:string){
    this.heads=anatomicalBase===undefined?undefined:new HqRuntimeHeadAssets(anatomicalBase);
    this.assets=new HqHeroSceneAssets(scene,!!this.heads);
    this.weapons=new HqWeaponAssets(scene,urls,!!this.heads);
    this.garments=new HqHeroGarmentAssets(scene);
    this.observer=scene.onAfterAnimationsObservable.add(()=>{
      for(const actor of this.requests.values())if(!actor.miniature)actor.sync();
    });
    scene.onDisposeObservable.addOnce(()=>this.dispose());
  }
  get runtimeAnatomyEnabled(){return !!this.heads;}
  create(identity:HqPresentationIdentity,name:string,mode:"world"|"scaled"="world"):HqHeroPresentation{
    return this.createRequest(identity,name,undefined,mode);
  }
  /** Static/sparsely sampled tabletop LOD: share templates, no anatomical
   * morph upload and no per-frame synchronization. Caller owns parent/pose. */
  createMiniature(identity:HqPresentationIdentity,name:string):HqHeroPresentation{
    return this.createRequest(identity,name,undefined,"miniature");
  }
  /** Explicit review only. Never resolve a campaign hero through this path. */
  createPreview(portrait:number,body:HqHeroBody,role:AdventurerRole,equipment:HqPresentationIdentity["equipment"],name:string):HqHeroPresentation{
    return this.createRequest({id:name,name:null,role,equipment},name,hqAppearanceForPreview(portrait,body));
  }
  private createRequest(identity:HqPresentationIdentity,name:string,preview?:NonNullable<ReturnType<typeof hqAppearanceForIdentity>>,mode:PresentationMode="world"):HqHeroPresentation{
    if(this.closed||!name||this.requests.has(name))throw Error("Duplicate or closed HQ presentation: "+name);
    const request=new HqHeroPresentation(identity,name,this.assets,this.weapons,this.garments,this.library,()=>this.requests.delete(name),preview,this.heads,mode);
    this.requests.set(name,request);return request;
  }
  dispose():void{
    if(this.closed)return;this.closed=true;
    this.scene.onAfterAnimationsObservable.remove(this.observer);
    for(const request of this.requests.values())request.dispose();
    this.requests.clear();this.heads?.dispose();this.garments.dispose();this.weapons.dispose();this.assets.dispose();
  }
}
