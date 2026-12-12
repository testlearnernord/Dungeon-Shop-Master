import type {Scene} from "@babylonjs/core/scene";
import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import type {HeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation,HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";

export interface HqDungeonDetailTarget {
  readonly model:HeroVisual;
  readonly identity:HqPresentationIdentity;
  readonly walking:boolean;
  readonly gait:number;
  readonly floorPick:boolean;
}
type OwnerLoader=(scene:Scene)=>Promise<HqHeroPresentationScene|undefined>;
interface ActiveDetail {
  target:HqDungeonDetailTarget;
  request:HqHeroPresentation;
  legacy:readonly {mesh:AbstractMesh;visible:boolean}[];
  equipmentKey:string;
}

/** Bounded, opt-in selected detail: never instantiate every floor hero.
 * Selection/visibility and world transforms belong to the existing map.
 * Neutral overview, historical identity gaps and unsupported activities
 * retain the existing inexpensive presentation. */
export class HqDungeonDetail{
  private owner:HqHeroPresentationScene|null=null;
  private loading:Promise<void>|null=null;
  private desired:HqDungeonDetailTarget|null=null;
  private active:ActiveDetail|null=null;
  private unavailable=false;
  private closed=false;
  private serial=0;
  constructor(private readonly scene:Scene,private readonly load:OwnerLoader){}
  setTarget(target:HqDungeonDetailTarget|null):void{
    if(this.closed)return;
    this.desired=target?.identity.name&&target.model.root.isEnabled()?target:null;
    const next=this.desired;
    if(this.active&&(!next||this.active.target.model!==next.model||
      this.active.target.identity.name!==next.identity.name))this.release();
    if(!next||this.unavailable)return;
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
  private reconcile():void{
    const target=this.desired;
    if(this.closed||!target||!this.owner||target.model.root.isDisposed()||!target.model.root.isEnabled())return;
    if(!this.active){
      const prefix=target.model.root.name+"-";
      // Capture only factory-owned body/gear meshes, not ground tokens,
      // party rings or the committed remains-search progress indicator.
      const legacy=target.model.root.getChildMeshes().filter(m=>
        m.name.startsWith(prefix)&&!m.name.startsWith(prefix+"search-bar"))
        .map(mesh=>({mesh,visible:mesh.isVisible}));
      try{
        const request=this.owner.create(target.identity,"dungeon-hq-"+(++this.serial));
        const active:ActiveDetail={target,request,legacy,equipmentKey:""};
        this.active=active;
        void request.ready.then(()=>{if(this.active===active)this.paint(active);});
      }catch(error){this.unavailable=true;console.warn("HQ dungeon actor unavailable",error);}
    }
    if(this.active){this.active.target=target;this.paint(this.active);}
  }
  private visibility(active:ActiveDetail,hq:boolean):void{
    for(const entry of active.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  private paint(active:ActiveDetail):void{
    const {target,request}=active,root=target.model.root;
    if(request.state.status!=="ready")return;
    if(root.isDisposed()||!root.isEnabled()){request.hide();this.visibility(active,false);return;}
    try{
      const actor=request.state.actor;
      actor.anchor.position.copyFrom(root.position);
      actor.anchor.rotationQuaternion=null;
      actor.anchor.rotation.set(0,root.rotation.y,0);
      actor.mesh.isPickable=target.floorPick;actor.mesh.checkCollisions=false;
      actor.mesh.metadata={...actor.mesh.metadata,...(target.floorPick?{floorHeroId:target.identity.id}:{})};
      const key=JSON.stringify([target.identity.role,target.identity.equipment]);
      if(active.equipmentKey!==key){
        request.setEquipment(target.identity.role,target.identity.equipment);
        active.equipmentKey=key;
      }
      const result=request.pose(target.walking?"hero.walk":"hero.idle",
        target.walking?((Math.max(0,target.gait)*13/(2*Math.PI))%1):.25,0,1,undefined,{time:Math.max(0,target.gait)});
      this.visibility(active,result.status==="selected");
    }catch(error){console.warn("HQ dungeon pose fallback",error);this.unavailable=true;this.release();}
  }
  private release():void{
    const active=this.active;this.active=null;
    if(!active)return;
    this.visibility(active,false);active.request.dispose();
  }
  snapshot(){
    const active=this.active,state=active?.request.state;
    return {selected:this.desired?.identity.id??null,status:state?.status??(this.unavailable?"unavailable":this.loading&&!this.owner?"loading":"none"),
      count:active?1:0,body:state?.status==="ready"?state.actor.body:null,
      anatomy:active?.request.anatomicalStatus??null,anatomyPerformance:active?.request.anatomicalPerformance??null,
      action:active?(active.target.walking?"hero.walk":"hero.idle"):null,
      position:state?.status==="ready"?state.actor.anchor.position.asArray():null,
      visible:state?.status==="ready"&&state.actor.anchor.isEnabled(),
      legacyVisible:active?.legacy.some(e=>!e.mesh.isDisposed()&&e.mesh.isVisible&&e.mesh.isEnabled())??false};
  }
  dispose():void{
    if(this.closed)return;this.closed=true;this.desired=null;
    this.release();this.owner?.dispose();this.owner=null;
  }
}
