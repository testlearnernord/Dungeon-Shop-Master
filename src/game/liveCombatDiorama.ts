import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Frustum} from "@babylonjs/core/Maths/math.frustum";
import type {Scene} from "@babylonjs/core/scene";
import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {InstancedMesh} from "@babylonjs/core/Meshes/instancedMesh";
import {createHeroVisual,type HeroVisual} from "./heroVisual.ts";
import type {GhoulMapInstances} from "./dungeonGhoulMapInstances.ts";
import type {LiveFloorFight} from "./liveFloorSpectator.ts";
import {dioramaRoster,dioramaMotion,dioramaPhase} from "./liveCombatDioramaPose.ts";

type Slot=ReturnType<typeof dioramaRoster>[number];
type Figure={root:TransformNode;hero?:HeroVisual;ghoul?:InstancedMesh;
  fallback?:Mesh;bar:Mesh;fill:Mesh;slot:Slot;hitUntil:number;index:number;phase:number};

/** Lightweight floor-only staging. No arena, physics, per-actor skeleton,
 * replay history, simulation clock or synthetic combat outcomes. */
export class LiveCombatDiorama {
  readonly root:Mesh;
  private readonly figures=new Map<string,Figure>();
  private readonly materials:StandardMaterial[]=[];
  private readonly back:StandardMaterial;
  private readonly green:StandardMaterial;
  private readonly red:StandardMaterial;
  private readonly hide:StandardMaterial;
  private elapsed=0;
  private lastPaint=-1;
  private frameTime=-1;
  private currentFight:LiveFloorFight|null=null;

  constructor(private readonly scene:Scene,fight:LiveFloorFight,
    private readonly ghouls?:GhoulMapInstances){
    const material=(name:string,color:string,unlit=false)=>{
      const m=new StandardMaterial("diorama-"+fight.id+"-"+name,scene);
      m.diffuseColor=Color3.FromHexString(color);
      m.emissiveColor=m.diffuseColor.scale(unlit?1:.24);
      m.disableLighting=unlit;m.backFaceCulling=false;
      m.specularColor=Color3.Black();this.materials.push(m);return m;
    };
    this.back=material("bar-back","#181a20",true);
    this.green=material("hero-hp","#7de4ad",true);
    this.red=material("enemy-hp","#ef7b66",true);
    this.hide=material("creature","#647568");
    const bronze=material("rim",fight.featureId==="cave-troll"?"#e6bb6d":"#b45f43",true);
    this.root=MeshBuilder.CreateTorus("dungeon-combat-marker",
      {diameter:2.16,thickness:.085,tessellation:24},scene);
    this.root.material=bronze;this.root.isPickable=true;this.root.checkCollisions=false;
    this.root.metadata={abstractBattle:true,fightId:fight.id,combatDiorama:true};
    // A broad, nearly transparent pick surface preserves the existing arena
    // click route even between figures. Visible ring and cast share the ID.
    const pad=MeshBuilder.CreateDisc("diorama-pick-"+fight.id,{radius:1.04,tessellation:20},scene);
    pad.parent=this.root;pad.rotation.x=Math.PI/2;
    const pick=material("pick","#30201c");pick.alpha=.10;
    pad.material=pick;pad.isPickable=true;pad.metadata=this.root.metadata;
    this.update(fight);
  }

  private add(slot:Slot,index:number):Figure{
    const {actor}=slot,name="diorama-"+this.root.metadata.fightId+"-"+actor.id;
    const root=new TransformNode(name,this.scene);root.parent=this.root;
    root.metadata={dioramaActorId:actor.id,team:actor.team,combatSimulated:false};
    let hero:HeroVisual|undefined,fallback:Mesh|undefined;
    if(actor.team==="heroes"){
      hero=createHeroVisual(this.scene,{id:actor.id,
        role:actor.role==="monster"?"DPS":actor.role,
        equipment:actor.equipment??{weapon:null,armor:null}},name+"-hero");
      hero.root.parent=root;
      // The procedural fallback faces -Z. Keep the shared HQ anchor at +Z.
      const legacyFacing=new TransformNode(name+"-legacy-facing",this.scene);
      for(const child of hero.root.getChildren())child.parent=legacyFacing;
      legacyFacing.parent=hero.root;legacyFacing.rotation.y=Math.PI;
    }else{
      // Immediate low-poly fallback; ordinary Ghouls reuse the existing
      // overview's single authored idle skeleton as soon as it is ready.
      fallback=MeshBuilder.CreateSphere(name+"-creature",{diameter:1,segments:6},this.scene);
      fallback.parent=root;fallback.position.y=.9;
      fallback.scaling.set(.75,1.8,.72);fallback.material=this.hide;
      const head=MeshBuilder.CreateSphere(name+"-head",{diameter:.55,segments:6},this.scene);
      head.parent=fallback;head.position.set(0,.52,.2);head.material=this.hide;
      const claws=[-.65,.65].map(x=>{
        const arm=MeshBuilder.CreateBox(name+"-claw",{width:.27,height:.65,depth:.3},this.scene);
        arm.parent=fallback!;arm.position.set(x,.04,.2);arm.material=this.hide;return arm;
      });
      for(const arm of claws)arm.isPickable=false;
    }
    for(const mesh of root.getChildMeshes()){
      mesh.isPickable=true;mesh.checkCollisions=false;
      mesh.metadata={...this.root.metadata,dioramaActorId:actor.id};
    }
    const bar=MeshBuilder.CreatePlane(name+"-hp-back",{width:.55,height:.075},this.scene);
    bar.parent=this.root;bar.billboardMode=Mesh.BILLBOARDMODE_ALL;
    bar.material=this.back;bar.isPickable=false;
    const fill=MeshBuilder.CreatePlane(name+"-hp",{width:.51,height:.045},this.scene);
    fill.parent=bar;fill.position.z=-.004;fill.material=actor.team==="heroes"?this.green:this.red;
    fill.isPickable=false;
    return {root,hero,fallback,bar,fill,slot,hitUntil:-1,index,phase:0};
  }

  update(fight:LiveFloorFight):void{
    if(this.currentFight===fight||this.frameTime===fight.frame.t&&this.currentFight?.actors===fight.actors)return;
    this.currentFight=fight;this.frameTime=fight.frame.t;
    if(this.lastPaint<0)this.elapsed=this.frameTime;
    this.elapsed=Math.max(this.elapsed,this.frameTime);
    const slots=dioramaRoster(fight),ids=new Set(slots.map(s=>s.actor.id));
    for(const [id,f] of this.figures)if(!ids.has(id)){this.remove(f);this.figures.delete(id);}
    for(const [index,slot] of slots.entries()){
      let f=this.figures.get(slot.actor.id);
      if(!f){f=this.add(slot,index);this.figures.set(slot.actor.id,f);}
      if(slot.hp<f.slot.hp)f.hitUntil=this.elapsed+.25;
      f.slot=slot;f.index=index;
      const ratio=Math.max(0,Math.min(1,slot.hp/Math.max(1,slot.actor.maxHp)));
      f.root.metadata.hp=slot.hp;f.root.metadata.maxHp=slot.actor.maxHp;
      f.fill.scaling.x=ratio;f.fill.position.x=(ratio-1)*.255;
      f.bar.setEnabled(slot.hp>0);
      this.pose(f);
    }
    this.root.metadata={...this.root.metadata,
      entrants:{heroes:slots.filter(s=>s.actor.team==="heroes").length,
        monsters:slots.filter(s=>s.actor.team==="monsters").length},
      living:{heroes:slots.filter(s=>s.actor.team==="heroes"&&s.hp>0).length,
        monsters:slots.filter(s=>s.actor.team==="monsters"&&s.hp>0).length}};
  }

  /** The existing floor HQ owner can mount its single resident actor on
   * this proxy. The cheap legacy figure remains a load/budget fallback. */
  heroDetail(id:string){
    const figure=this.figures.get(id);
    if(!figure?.hero||!this.root.isEnabled())return null;
    return {model:figure.hero,diorama:{fightId:this.currentFight!.id,sample:()=>({
      phase:figure.phase,dead:figure.slot.hp<=0,
      heading:figure.slot.heading,
    })}};
  }

  private pose(f:Figure){
    const s=f.slot,dead=s.hp<=0;
    f.phase=dioramaPhase(this.elapsed,f.index);
    const motion=dioramaMotion(this.elapsed,f.index,dead);
    const scale=s.scale*(s.actor.specialAbility==="grapple-throw"?1.5:1);
    f.root.scaling.setAll(scale);
    f.root.position.set(s.x,dead?.15:.04,s.z-Math.sign(s.z)*motion.lunge);
    f.root.rotation.set(0,s.heading,motion.lean);
    if(!dead&&f.hitUntil>this.elapsed)f.root.rotation.z=.19;
    f.bar.position.set(s.x,scale*2.15+.13,s.z);
    f.bar.scaling.setAll(Math.max(1,s.scale*1.55));
    if(f.hero){
      f.hero.arms[0].rotation.x=-.30+motion.swing*.24;
      f.hero.arms[1].rotation.x=-.5-motion.swing*1.15;
      f.hero.weaponPivot.rotation.x=-motion.swing*.68;
    }else if(!f.ghoul&&s.actor.specialAbility!=="grapple-throw"){
      const instance=this.ghouls?.createDioramaInstance(f.root);
      if(instance){f.ghoul=instance;f.fallback?.setEnabled(false);
        instance.isPickable=true;instance.metadata={...this.root.metadata,dioramaActorId:s.actor.id};}
    }
    if(!f.hero)f.root.rotation.x=dead?0:-motion.swing*.25;
  }

  tick(dt:number,camera:UniversalCamera):void{
    if(!this.root.isEnabled()||!this.root.isInFrustum(Frustum.GetPlanes(this.scene.getTransformMatrix())))return;
    this.elapsed=Math.min(this.frameTime+.5,this.elapsed+Math.min(.1,Math.max(0,dt)));
    const distance=Vector3.Distance(camera.position,this.root.position);
    const interval=distance>45?.16:distance>25?.08:.033;
    if(this.elapsed-this.lastPaint<interval)return;
    this.lastPaint=this.elapsed;
    for(const figure of this.figures.values())if(figure.slot.hp>0||!figure.ghoul)this.pose(figure);
  }

  private remove(f:Figure){
    // Shared overview and HP materials are not actor-owned.
    f.hero?.root.dispose(false,true);
    f.root.dispose(false,false);f.bar.dispose(false,false);
  }
  dispose(){
    for(const figure of this.figures.values())this.remove(figure);
    this.figures.clear();this.root.dispose(false,false);
    for(const material of this.materials)material.dispose();
  }
}
