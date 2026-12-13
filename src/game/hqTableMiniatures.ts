import type {HeroVisual} from "./heroVisual.ts";
import type {HqHeroPresentation,HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";
export const HQ_TABLE_LIMIT=3;
export const HQ_TABLE_PENDING=1;
export const HQ_TABLE_ENTER=2.8;
export const HQ_TABLE_EXIT=3.5;
export function hqTableNear(active:boolean,horizontal:number,vertical:number):boolean{
  return vertical<=2.5&&horizontal<=(active?HQ_TABLE_EXIT:HQ_TABLE_ENTER);
}
type Candidate={readonly identity:HqPresentationIdentity;readonly model:HeroVisual};
export function hqTableAdmission<T extends {identity:{id:string;name:string|null}}>(rows:readonly T[],resident:ReadonlySet<string>):T[]{
  const unique=new Map<string,T>();
  for(const row of rows)if(row.identity.name?.trim()&&!unique.has(row.identity.id))unique.set(row.identity.id,row);
  return [...unique.values()].sort((a,b)=>Number(resident.has(b.identity.id))-Number(resident.has(a.identity.id))||a.identity.id.localeCompare(b.identity.id,undefined,{numeric:true})).slice(0,HQ_TABLE_LIMIT);
}
type Entry={target:Candidate;request:HqHeroPresentation;key:string};
export class HqTableMiniatures{
  private owner:HqHeroPresentationScene|undefined;
  private entries=new Map<string,Entry>();
  private failed=new Set<string>();
  private serial=0;
  setOwner(owner:HqHeroPresentationScene|undefined):void{
    if(this.owner===owner)return;this.clear();this.owner=owner;
  }
  sync(candidates:readonly Candidate[]):void{
    if(!this.owner){this.clear();return;}
    const valid=candidates.filter(t=>!t.model.root.isDisposed());
    const present=new Set(valid.map(t=>t.identity.id));
    for(const id of this.failed)if(!present.has(id))this.failed.delete(id);
    const wanted=new Map(hqTableAdmission(valid.filter(t=>!this.failed.has(t.identity.id)),new Set(this.entries.keys())).map(t=>[t.identity.id,t]));
    for(const [id,entry] of this.entries){
      const target=wanted.get(id),status=entry.request.state.status;
      if(!target||target.model!==entry.target.model||target.identity.name!==entry.target.identity.name||status==="disposed"||status==="failed"||status==="unresolved"){
        if(target&&(status==="failed"||status==="unresolved"))this.failed.add(id);
        this.release(id);continue;
      }
      entry.target=target;
      if(status==="ready")this.paint(id,entry);
    }
    let pending=[...this.entries.values()].filter(e=>e.request.state.status==="loading").length;
    for(const [id,target] of wanted){
      if(pending>=HQ_TABLE_PENDING||this.entries.size>=HQ_TABLE_LIMIT)break;
      if(this.entries.has(id)||this.failed.has(id))continue;
      try{
        const request=this.owner.createMiniature(target.identity,"table-hq-"+(++this.serial));
        this.entries.set(id,{target,request,key:""});pending++;
      }catch(error){this.failed.add(id);console.warn("HQ table miniature unavailable",error);}
    }
  }
  private paint(id:string,entry:Entry):void{
    const {target,request}=entry;
    if(request.state.status!=="ready")return;
    const root=target.model.root,actor=request.state.actor;
    try{
      const key=JSON.stringify([root.position.asArray(),root.rotation.y,root.scaling.asArray(),target.identity.role,target.identity.equipment]);
      if(entry.key===key&&actor.anchor.isEnabled())return;
      // Preserve actual local tile/furniture transform, including all table
      // movement and rotation. No full-size world-space weapon or body.
      actor.anchor.parent=root.parent;
      actor.anchor.position.copyFrom(root.position);
      actor.anchor.scaling.copyFrom(root.scaling);
      actor.anchor.rotationQuaternion=null;
      actor.anchor.rotation.set(0,root.rotation.y,0);
      actor.anchor.computeWorldMatrix(true);
      for(const mesh of actor.anchor.getChildMeshes()){
        mesh.isPickable=false;mesh.checkCollisions=false;
      }
      request.setEquipment(target.identity.role,target.identity.equipment);
      // A miniature is never an additional live combat/locomotion engine.
      const result=request.pose("hero.idle",.25);
      root.setEnabled(result.status!=="selected");
      entry.key=key;
      if(result.status!=="selected"){this.failed.add(id);this.release(id);}
    }catch(error){this.failed.add(id);this.release(id);console.warn("HQ table miniature pose fallback",error);}
  }
  private release(id:string):void{
    const entry=this.entries.get(id);if(!entry)return;
    this.entries.delete(id);
    if(!entry.target.model.root.isDisposed())entry.target.model.root.setEnabled(true);
    entry.request.dispose();
  }
  clear():void{
    for(const id of [...this.entries.keys()])this.release(id);
    this.failed.clear();
  }
  snapshot(){
    const actors=[...this.entries.values()].map(({target,request})=>{
      const state=request.state,ready=state.status==="ready";
      return {id:target.identity.id,status:state.status,portrait:request.appearance?.portrait??null,anatomy:request.anatomicalStatus,
        visible:ready&&state.actor.anchor.isEnabled(),legacyVisible:target.model.root.isEnabled(),parented:ready&&state.actor.anchor.parent===target.model.root.parent,
        position:ready?state.actor.anchor.position.asArray():null,equipment:target.identity.equipment};
    });
    return {resident:actors.length,pending:actors.filter(a=>a.status==="loading").length,visible:actors.filter(a=>a.visible).length,limit:HQ_TABLE_LIMIT,pendingLimit:HQ_TABLE_PENDING,actors};
  }
}
