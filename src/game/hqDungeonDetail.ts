import {hqDisplayedSpeech,type HqSpeechTurn} from "./hqHeroLivingActing.ts";
import type {Scene} from "@babylonjs/core/scene";
import {Quaternion} from "@babylonjs/core/Maths/math.vector.js";
import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import type {HeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation,HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";
import {hqDetailIdentityKey} from "./hqHeroLoadScheduling.ts";
import type {HqEmotionReading} from "./hqHeroEmotionProjection.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import {gearFromName} from "./gearCatalog.ts";
import type {TraitId} from "./traitCatalog.ts";
import {hqHeadingAttention,hqIdentityFacePhase} from "./hqHeroLivingActing.ts";

export interface HqDungeonDetailTarget {
  readonly model:HeroVisual;
  readonly identity:HqPresentationIdentity;
  readonly walking:boolean;
  readonly gait:number;
  readonly floorPick:boolean;
  readonly attention?:readonly [number,number,number];
  readonly lootProgress?:number;
  /** Absolute recorded presentation time, never the live acting clock. */
  readonly replayTime?:number;
  readonly replayDead?:boolean;
  /** Static HQ actor mounted to the existing corpse/transport anchor. */
  readonly corpseMounted?:boolean;
  /** A cosmetic local pose source, never an arena actor/phase or simulation. */
  readonly diorama?:{readonly fightId:string;readonly sample:()=>{phase:number;dead:boolean;heading:number}};
}
type OwnerLoader=(scene:Scene)=>Promise<HqHeroPresentationScene|undefined>;
interface ActiveDetail {
  target:HqDungeonDetailTarget;
  request:HqHeroPresentation;
  legacy:readonly {mesh:AbstractMesh;visible:boolean}[];
  equipmentKey:string;
  recordedPoseKey?:string;
  dioramaPoseKey?:string;
  dioramaAction?:HqHeroAction;
}
export const HQ_LIVE_DETAIL_LIMIT=8;
export const HQ_LIVE_DETAIL_PENDING=2;
const keyOf=(target:HqDungeonDetailTarget)=>hqDetailIdentityKey(target.identity);

/** Stable admission: selected eligible hero first, visible combat cast,
 * then already resident visible heroes and other visible heroes. */
export function hqDungeonAdmission<T extends {identity:{id:string;name:string|null};diorama?:unknown}>(
  targets:readonly T[],selected:string|null,resident:ReadonlySet<string>,limit:number,
):T[]{
  const unique=new Map<string,T>();
  for(const t of targets)if(t.identity.name&&!unique.has(hqDetailIdentityKey(t.identity)))unique.set(hqDetailIdentityKey(t.identity),t);
  const rows=[...unique.values()];
  return rows.sort((a,b)=>Number(b.identity.id===selected)-Number(a.identity.id===selected)||
    Number(!!b.diorama)-Number(!!a.diorama)||
    Number(resident.has(hqDetailIdentityKey(b.identity)))-Number(resident.has(hqDetailIdentityKey(a.identity)))).slice(0,Math.max(0,limit));
}

/** LIVE detail is a bounded scene-owned roster, not the camera selection.
 * Hidden residents are only retained within the same budget; the original
 * inexpensive actors remain authoritative for positions, fog and fallback.
 * Unopted runtime retains the old selected-only behavior. */
export class HqDungeonDetail{
  speech:(HqSpeechTurn&{peer?:string})|null=null;
  private owner:HqHeroPresentationScene|null=null;
  private actingClock=0;
  private observations=new Map<string,{readonly traits?:readonly TraitId[];readonly acting?:HqEmotionReading}>();
  setObservations(heroes:readonly {id:string;traits?:readonly TraitId[];acting?:HqEmotionReading}[]):void{
    this.observations=new Map(heroes.map(h=>[h.id,h]));
  }
  private actingLast=0;
  private loading:Promise<void>|null=null;
  private desired:readonly HqDungeonDetailTarget[]=[];
  private selected:string|null=null;
  private readonly actors=new Map<string,ActiveDetail>();
  private readonly failed=new Set<string>();
  private unavailable=false;
  private closed=false;
  private serial=0;
  private reused=0;
  private readonly scene:Scene;
  private readonly load:OwnerLoader;
  constructor(scene:Scene,load:OwnerLoader){this.scene=scene;this.load=load;}
  setTarget(target:HqDungeonDetailTarget|null):void{
    this.setTargets(target?[target]:[],target?.identity.id??null);
  }
  setTargets(targets:readonly HqDungeonDetailTarget[],selected:string|null):void{
    if(this.closed)return;
    this.selected=selected;
    this.desired=targets.filter(t=>t.identity.name&&!t.model.root.isDisposed()&&t.model.root.isEnabled());
    if(!this.desired.length){
      // A genuinely empty view/suspension releases resources, not just poses.
      for(const key of [...this.actors.keys()])this.release(key);
      this.failed.clear();return;
    }
    if(this.unavailable)return;
    if(!this.owner){
      if(!this.loading){
        this.loading=this.load(this.scene).then(owner=>{
          if(this.closed){owner?.dispose();return;}
          if(!owner){this.unavailable=true;return;}
          this.owner=owner;this.reconcile();
        }).catch(error=>{this.unavailable=true;console.warn("HQ dungeon detail unavailable",error);});
      }
      return;
    }
    this.reconcile();
  }
  private legacyMeshes(target:HqDungeonDetailTarget){
    const prefix=target.model.root.name+"-";
    return target.model.root.getChildMeshes().filter(m=>
      m.name.startsWith(prefix)&&!m.name.startsWith(prefix+"search-bar"))
      .map(mesh=>({mesh,visible:mesh.isVisible}));
  }
  private reconcile():void{
    if(this.closed||!this.owner||this.unavailable)return;
    const multi=this.owner.runtimeAnatomyEnabled,limit=multi?HQ_LIVE_DETAIL_LIMIT:1;
    const eligible=this.desired.filter(t=>!t.model.root.isDisposed()&&t.model.root.isEnabled()&&(multi||t.identity.id===this.selected));
    const visible=new Map(eligible.map(t=>[keyOf(t),t]));
    for(const key of this.failed)if(!visible.has(key))this.failed.delete(key);
    const admitted=hqDungeonAdmission(eligible.filter(t=>!this.failed.has(keyOf(t))),this.selected,new Set(this.actors.keys()),limit);
    const wanted=new Map(admitted.map(t=>[keyOf(t),t]));
    for(const [key,entry] of this.actors){
      const target=wanted.get(key);
      // The factory model may be rebuilt after a party changes. Never keep
      // references to disposed legacy geometry, or resurrect an old floor.
      const rebind=!!target&&target.model!==entry.target.model&&!!(target.diorama||entry.target.diorama);
      if((!rebind&&(entry.target.model.root.isDisposed()||(target&&target.model!==entry.target.model)))||entry.request.state.status==="failed"||entry.request.state.status==="unresolved"||entry.request.state.status==="disposed"){
        if(target&&(entry.request.state.status==="failed"||entry.request.state.status==="unresolved"))this.failed.add(key);
        this.release(key);continue;
      }
      if(!target){
        if(!multi||entry.request.state.status!=="ready"){this.release(key);continue;}
        if(entry.request.state.status==="ready"&&entry.request.state.actor.anchor.isEnabled()){
          this.visibility(entry,false);entry.request.hide();entry.request.state.actor.mesh.isPickable=false;
        }
      }else{
        if(rebind){
          // Same hero, same scene, same independently loaded body and gear.
          // Switching map proxies must not allocate another HQ actor.
          this.visibility(entry,false);entry.legacy=this.legacyMeshes(target);
          entry.recordedPoseKey=undefined;entry.dioramaPoseKey=undefined;
          entry.dioramaAction=undefined;
          if(entry.request.state.status==="ready")entry.request.state.actor.anchor.scaling.setAll(1);
          this.reused++;
        }
        if(entry.target!==target&&entry.request.state.status==="ready"&&!entry.request.state.actor.anchor.isEnabled())this.reused++;
        entry.target=target;this.paint(entry);
      }
    }
    // Hidden residents are expendable before a visible admission.
    const missing=admitted.filter(t=>!this.actors.has(keyOf(t))&&!this.failed.has(keyOf(t)));
    let pending=[...this.actors.values()].filter(e=>e.request.state.status==="loading").length;
    for(const target of missing){
      if(pending>=HQ_LIVE_DETAIL_PENDING)break;
      while(this.actors.size>=limit){
        const victim=[...this.actors.keys()].find(key=>!wanted.has(key));
        if(victim===undefined)break;
        this.release(victim);
      }
      if(this.actors.size>=limit)break;
      const key=keyOf(target),legacy=this.legacyMeshes(target);
      try{
        const request=this.owner.create(target.identity,"dungeon-hq-"+(++this.serial));
        const active:ActiveDetail={target,request,legacy,equipmentKey:""};
        this.actors.set(key,active);pending++;
        void request.ready.then(()=>{
          if(this.closed||this.actors.get(key)!==active)return;
          if(request.state.status!=="ready"){this.failed.add(key);this.release(key);}
          this.reconcile();
        });
      }catch(error){this.failed.add(key);console.warn("HQ dungeon actor unavailable",error);}
    }
  }
  private visibility(active:ActiveDetail,hq:boolean):void{
    for(const entry of active.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  private faceContext(target:HqDungeonDetailTarget){
    const root=target.model.root;
    const recorded=target.replayTime!==undefined;
    const observation=recorded?undefined:this.observations.get(target.identity.id);
    return {...hqDisplayedSpeech(target.identity.id,recorded?null:this.speech,
      !recorded&&target.identity.id===this.speech?.peer),time:target.replayTime??this.actingClock,phase:hqIdentityFacePhase(target.identity.id),live:!recorded,traits:recorded?target.identity.traits:observation?.traits,emotion:observation?.acting,
      worldTarget:target.attention??(target.walking?hqHeadingAttention(root.position.x,root.position.y+1.2,root.position.z,root.rotation.y):undefined)};
  }
  /** Only admitted, visible ready actors; idle face clock is not gait time. */
  advanceFaces(dt:number):void{
    if(this.closed||!this.owner)return;
    this.actingClock+=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0));
    if(this.actingClock-this.actingLast<1/12)return;this.actingLast=this.actingClock;
    for(const entry of this.actors.values()){
      const state=entry.request.state;
      if(entry.target.replayTime!==undefined||state.status!=="ready"||!state.actor.anchor.isEnabled()||entry.target.model.root.isDisposed()||!entry.target.model.root.isEnabled())continue;
      if(entry.target.diorama)this.paint(entry);
      else if(this.owner.runtimeAnatomyEnabled&&entry.request.anatomicalStatus==="ready")entry.request.refreshFace(this.faceContext(entry.target));
    }
  }
  private paint(active:ActiveDetail):void{
    const {target,request}=active,root=target.model.root;
    if(request.state.status!=="ready")return;
    if(root.isDisposed()||!root.isEnabled()){request.hide();this.visibility(active,false);return;}
    try{
      const actor=request.state.actor;
      if(target.diorama){
        const {phase,dead,heading}=target.diorama.sample();
        const rotation=actor.anchor.rotationQuaternion??Quaternion.Identity();
        root.computeWorldMatrix(true).decompose(actor.anchor.scaling,rotation,actor.anchor.position);
        if(dead){rotation.copyFrom(Quaternion.FromEulerAngles(0,heading,0));actor.anchor.position.y-=.11;}
        actor.anchor.rotationQuaternion=rotation;
        const {floorHeroId:_oldHero,...metadata}=actor.mesh.metadata??{};
        actor.mesh.metadata={...metadata,abstractBattle:true,fightId:target.diorama.fightId,dioramaActorId:target.identity.id};
        actor.mesh.isPickable=true;actor.mesh.checkCollisions=false;
        const key=JSON.stringify([target.identity.role,target.identity.equipment]);
        if(active.equipmentKey!==key){request.setEquipment(target.identity.role,target.identity.equipment);active.equipmentKey=key;}
        // Fixed cosmetic sampling, independent of arena time, attacks or
        // damage events. Keep the final death pose and paused pose stable.
        const progress=dead?1:Math.floor(phase*10)/10;
        const weapon=gearFromName(target.identity.equipment.weapon);
        const action:HqHeroAction=dead?"combat.death":weapon?.role===target.identity.role?
          target.identity.role==="tank"?"combat.attack.sword_shield":
          target.identity.role==="DPS"?"combat.attack.spear":"combat.cast.offensive":
          target.identity.equipment.weapon===null?"combat.attack.unarmed":"combat.idle";
        const poseKey=JSON.stringify([action,progress,key]);
        if(active.dioramaPoseKey===poseKey&&actor.anchor.isEnabled()){
          if(dead&&active.dioramaAction==="hero.idle")root.computeWorldMatrix(true).decompose(actor.anchor.scaling,rotation,actor.anchor.position);
          return;
        }
        request.setOccupiedHands([]);
        let result=request.pose(action,progress,0,1,undefined,{time:0});
        if(result.status!=="selected"){
          if(dead)root.computeWorldMatrix(true).decompose(actor.anchor.scaling,rotation,actor.anchor.position);
          result=request.pose("hero.idle",.25,0,1,undefined,{time:0});
        }
        active.dioramaAction=result.action;active.dioramaPoseKey=poseKey;
        this.visibility(active,result.status==="selected");
        return;
      }
      // Paused archive frames do not repeat expensive skin/morph/gear work.
      const recordedKey=target.replayTime===undefined?undefined:JSON.stringify([target.replayTime,target.replayDead,target.walking,root.position.asArray(),root.rotation.y]);
      if(recordedKey!==undefined&&active.recordedPoseKey===recordedKey&&actor.anchor.isEnabled())return;
      if(target.corpseMounted){
        // Copy the same horizontal world transform (including Tettel's
        // parent), without parenting shared HQ assets to a disposable proxy.
        const rotation=actor.anchor.rotationQuaternion??Quaternion.Identity();
        root.computeWorldMatrix(true).decompose(actor.anchor.scaling,rotation,actor.anchor.position);
        actor.anchor.rotationQuaternion=rotation;
        actor.mesh.isPickable=false;actor.mesh.checkCollisions=false;
        if(active.recordedPoseKey!=="corpse"||!actor.anchor.isEnabled()){
          request.setOccupiedHands(["Left","Right"]);
          const result=request.pose("hero.idle",.25,0,1,undefined,{time:0});
          active.recordedPoseKey="corpse";this.visibility(active,result.status==="selected");
        }
        return;
      }
      actor.anchor.position.copyFrom(root.position);
      // Legacy remains pose lowers its root by .17; HQ has its own crouch.
      if(target.lootProgress!==undefined)actor.anchor.position.y+=.17;
      actor.anchor.rotationQuaternion=null;
      actor.anchor.rotation.set(0,root.rotation.y,0);
      actor.mesh.isPickable=target.floorPick;actor.mesh.checkCollisions=false;
      const {abstractBattle:_battle,fightId:_fight,dioramaActorId:_diorama,...metadata}=actor.mesh.metadata??{};
      actor.mesh.metadata={...metadata,...(target.floorPick?{floorHeroId:target.identity.id}:{})};
      const key=JSON.stringify([target.identity.role,target.identity.equipment]);
      if(active.equipmentKey!==key){
        request.setEquipment(target.identity.role,target.identity.equipment);
        active.equipmentKey=key;
      }
      request.setOccupiedHands(target.lootProgress!==undefined?["Left","Right"]:[]);
      const result=request.pose(target.replayDead?"combat.death":target.lootProgress!==undefined?"dungeon.loot.search":target.walking?"hero.walk":"hero.idle",
        target.replayDead?1:target.lootProgress!==undefined?Math.max(0,Math.min(1,target.lootProgress)):target.walking?((Math.max(0,target.gait)*13/(2*Math.PI))%1):.25,0,1,undefined,this.faceContext(target));
      active.recordedPoseKey=recordedKey;
      this.visibility(active,result.status==="selected");
    }catch(error){console.warn("HQ dungeon pose fallback",error);const key=keyOf(target);this.failed.add(key);this.release(key);}
  }

  private release(key:string):void{
    const active=this.actors.get(key);if(!active)return;
    this.actors.delete(key);this.visibility(active,false);active.request.dispose();
  }
  snapshot(){
    const entries=[...this.actors.values()].map(({target,request,legacy,dioramaAction})=>{
      const state=request.state,ready=state.status==="ready";
      return {id:target.identity.id,status:state.status,body:ready?state.actor.body:null,
        acting:request.actingSample,anatomy:request.anatomicalStatus,anatomyPerformance:request.anatomicalPerformance,bodyPerformance:request.bodyPerformance,
        action:target.diorama?dioramaAction??null:target.replayDead?"combat.death":target.lootProgress!==undefined?"dungeon.loot.search":target.walking?"hero.walk":"hero.idle",
        ...(target.diorama?{dioramaFightId:target.diorama.fightId}:{}),
        replayTime:target.replayTime??null,
        ...(target.replayTime!==undefined?{recordedEquipment:target.identity.equipment,portrait:request.appearance?.portrait??null}:{}),
        position:ready?state.actor.anchor.position.asArray():null,
        visible:ready&&state.actor.anchor.isEnabled(),
        legacyVisible:legacy.some(e=>!e.mesh.isDisposed()&&e.mesh.isVisible&&e.mesh.isEnabled())};
    });
    const active=entries.find(e=>e.id===this.selected);
    return {selected:this.selected,status:active?.status??(this.unavailable?"unavailable":this.loading&&!this.owner?"loading":"none"),
      count:entries.filter(e=>e.visible||e.status==="loading").length,
      resident:entries.length,retained:entries.filter(e=>e.status==="ready"&&!e.visible).length,reused:this.reused,
      limit:this.owner?.runtimeAnatomyEnabled?HQ_LIVE_DETAIL_LIMIT:1,
      pending:entries.filter(e=>e.status==="loading").length,visibleCount:entries.filter(e=>e.visible).length,actors:entries,
      body:active?.body??null,anatomy:active?.anatomy??null,anatomyPerformance:active?.anatomyPerformance??null,
      bodyPerformance:active?.bodyPerformance??null,action:active?.action??null,position:active?.position??null,
      visible:active?.visible??false,legacyVisible:active?.legacyVisible??false};
  }
  dispose():void{
    if(this.closed)return;this.closed=true;this.desired=[];this.observations.clear();
    for(const key of [...this.actors.keys()])this.release(key);
    this.failed.clear();this.owner?.dispose();this.owner=null;
  }
}
