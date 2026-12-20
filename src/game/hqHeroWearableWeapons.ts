import {HqSpearSteering,type HqSpearGripReport} from "./hqHeroSpearSteering.ts";
import type {Scene} from "@babylonjs/core/scene";
import type {AssetContainer,InstantiatedEntries} from "@babylonjs/core/assetContainer";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Quaternion} from "@babylonjs/core/Maths/math.vector";
import {loadHqRuntimeGlb} from "./hqHeroRuntimeGlb.ts";
import "@babylonjs/loaders/glTF/2.0";
import type {AdventurerRole} from "./adventurers.ts";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {HqHeroSockets,hqGearAttachments,hqTwoHandSpearFrame,hqWeaponDisplayScale} from "./hqHeroSockets.ts";

const PARTS=["sword","shield","spear","staff"] as const;
type WeaponPart=typeof PARTS[number];
type WeaponId=`${WeaponPart}-t${1|2}`;
const IDS=PARTS.flatMap(p=>[p+"-t1",p+"-t2"]) as WeaponId[];
export const HQ_WEARABLE_MANIFEST="hq-gear-preview.json";
export type HqWeaponUrls=ReadonlyMap<WeaponId,string>;

export function parseHqWeaponManifest(raw:unknown,base:string):HqWeaponUrls{
  if(!base.endsWith("/"))throw Error("Invalid HQ wearable base");
  if(!raw||typeof raw!=="object")throw Error("Invalid HQ wearable manifest");
  const m=raw as Record<string,unknown>;
  if(m.schema!==1||m.status!=="DRAFT_WEARABLE_WEAPONS"||!Array.isArray(m.weapons)||m.weapons.length!==IDS.length)
    throw Error("Unexpected HQ wearable manifest");
  const urls=new Map<WeaponId,string>();
  for(const entry of m.weapons){
    if(!entry||typeof entry!=="object")throw Error("Invalid HQ wearable entry");
    const {id,file,sha256,bytes}=entry;
    if(!IDS.includes(id)||urls.has(id)||typeof sha256!=="string"||!(/^[a-f0-9]{64}$/).test(sha256)||
      file!==id+"-"+sha256.slice(0,16)+".glb"||!Number.isSafeInteger(bytes)||bytes<=0)
      throw Error("Invalid HQ wearable asset");
    urls.set(id,base+file);
  }
  return urls;
}

interface WeaponInstance {root:TransformNode;entries:InstantiatedEntries}
export interface HqWeaponAttachmentSnapshot {
  id:WeaponId;part:WeaponPart;enabled:boolean;position:number[];rotation:number[];spearGrip?:HqSpearGripReport|null;
}

/** Shared per-scene template owner. Only the opted-in preview loads these
 * unapproved meshes. Templates never own a hero's pose or gameplay gear. */
export class HqWeaponAssets {
  private readonly templates=new Map<WeaponId,AssetContainer>();
  private readonly pending=new Map<WeaponId,Promise<AssetContainer>>();
  private readonly instances=new Set<HqHeroWearableWeapons>();
  private closed=false;
  constructor(private readonly scene:Scene,private readonly urls:HqWeaponUrls,private readonly reuseBytes=false){
    scene.onDisposeObservable.addOnce(()=>this.dispose());
  }
  private load(id:WeaponId):Promise<AssetContainer>{
    if(this.closed)return Promise.reject(Error("HQ weapon scene closed"));
    const existing=this.templates.get(id);if(existing)return Promise.resolve(existing);
    const inFlight=this.pending.get(id);if(inFlight)return inFlight;
    const url=this.urls.get(id);if(!url)return Promise.reject(Error("Missing weapon asset "+id));
    const task=loadHqRuntimeGlb(url,this.scene,this.reuseBytes).then(container=>{
      if(this.closed){container.dispose();throw Error("HQ weapon scene closed during load");}
      this.templates.set(id,container);return container;
    }).finally(()=>this.pending.delete(id));
    this.pending.set(id,task);return task;
  }
  async prepare():Promise<void>{await Promise.all(IDS.map(id=>this.load(id)));}
  create(actor:HqHeroActor,miniature=false):HqHeroWearableWeapons{
    if(this.closed||IDS.some(id=>!this.templates.has(id)))throw Error("HQ weapon assets not prepared");
    const instance=new HqHeroWearableWeapons(this.scene,actor,this.templates,()=>this.instances.delete(instance),miniature);
    this.instances.add(instance);return instance;
  }
  dispose():void{
    if(this.closed)return;this.closed=true;
    for(const instance of this.instances)instance.dispose();
    for(const container of this.templates.values())container.dispose();
    this.templates.clear();this.pending.clear();
  }
}

/** Per-actor equipment projection. Only equipped class-valid weapons are
 * instantiated. Armor is intentionally excluded until fitted clothing exists.
 * The caller samples the committed pose, then calls update. */
export class HqHeroWearableWeapons{
  private readonly sockets:HqHeroSockets;
  private readonly visible=new Map<WeaponId,WeaponInstance>();
  private closed=false;
  private occupied:ReadonlySet<"Left"|"Right">=new Set();
  private twoHandSpear=false;
  private spearSteering:HqSpearSteering|null=null;
  clearSpearGrip():void{this.spearSteering?.clear();}
  setTwoHandSpear(enabled:boolean):void{if(!enabled)this.clearSpearGrip();this.twoHandSpear=enabled;}
  constructor(private readonly scene:Scene,private readonly actor:HqHeroActor,
    private readonly templates:ReadonlyMap<WeaponId,AssetContainer>,private readonly onDispose:()=>void,private readonly miniature=false){
    this.sockets=new HqHeroSockets(actor.skeleton);
    actor.anchor.onDisposeObservable.addOnce(()=>this.dispose());
  }
  private remove(id:WeaponId):void{
    const item=this.visible.get(id);if(!item)return;
    this.visible.delete(id);item.entries.dispose();item.root.dispose();
  }
  setEquipment(role:AdventurerRole,equipment:{readonly weapon:string|null;readonly armor:string|null}):void{
    if(this.closed)throw Error("HQ wearable actor disposed");
    const wanted=new Set(hqGearAttachments(role,equipment).filter(p=>p.part!=="vest").map(p=>(p.part+"-t"+p.tier) as WeaponId));
    for(const id of this.visible.keys())if(!wanted.has(id))this.remove(id);
    for(const id of wanted){
      if(this.visible.has(id))continue;
      const template=this.templates.get(id);if(!template)throw Error("Missing prepared weapon "+id);
      const root=new TransformNode(this.actor.name+"-wearable-"+id,this.scene);
      if(this.miniature)root.parent=this.actor.anchor;
      root.rotationQuaternion=Quaternion.Identity();
      root.setEnabled(false);
      const entries=template.instantiateModelsToScene(n=>root.name+":"+n,false,{doNotInstantiate:true});
      for(const node of entries.rootNodes)node.parent=root;
      const meshes=root.getChildMeshes();
      if(!meshes.some(mesh=>mesh.getTotalVertices()>0)){entries.dispose();root.dispose();throw Error("Empty wearable geometry "+id);}
      for(const mesh of meshes){mesh.isPickable=false;mesh.checkCollisions=false;}
      this.visible.set(id,{root,entries});
    }
    this.update();
  }
  setOccupiedHands(hands:readonly ("Left"|"Right")[]):void{
    this.occupied=new Set(hands);this.update();
  }
  update():void{
    if(this.closed)return;
    if(!this.miniature&&this.twoHandSpear&&this.actor.anchor.isEnabled()&&!this.occupied.size&&[...this.visible.keys()].some(id=>id.startsWith("spear"))){
      this.spearSteering??=new HqSpearSteering(this.actor.skeleton,this.sockets);this.spearSteering.apply();
    }else this.clearSpearGrip();
    for(const [id,{root}] of this.visible){
      const side=id.startsWith("shield")?"Left":"Right";
      const space=this.miniature?this.actor.anchor:undefined;
      const hand=this.sockets.hand(side,space);
      const left=id.startsWith("spear")&&this.twoHandSpear?this.sockets.hand("Left",space):null;
      // During the actual thrust, align the existing shaft through both
      // palms. Never change equipment geometry or socket ownership.
      const frame=hand&&left?hqTwoHandSpearFrame(hand,left)??hand:hand;
      if(this.occupied.has(side)||!frame||!this.actor.anchor.isEnabled()){root.setEnabled(false);continue;}
      const scale=hqWeaponDisplayScale(this.actor.anchor.scaling.x,this.miniature);
      if(root.scaling.x!==scale)root.scaling.setAll(scale);
      root.position.copyFrom(frame.center);
      root.rotationQuaternion!.copyFrom(frame.rotation);
      root.setEnabled(true);root.computeWorldMatrix(true);
    }
  }
  snapshot():HqWeaponAttachmentSnapshot[]{
    return [...this.visible].map(([id,{root}])=>({id,part:id.split("-")[0] as WeaponPart,
      enabled:root.isEnabled(),position:root.position.asArray(),rotation:root.rotationQuaternion!.asArray(),...(id.startsWith("spear")?{spearGrip:this.spearSteering?.report??null}:{})}));
  }
  dispose():void{
    if(this.closed)return;this.clearSpearGrip();this.closed=true;
    for(const id of this.visible.keys())this.remove(id);
    this.onDispose();
  }
}
