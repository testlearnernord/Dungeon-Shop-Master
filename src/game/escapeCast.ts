import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {aimBone} from "./tettelArmPose.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {contact} from "./arenaDressing.ts";
import type {GameState} from "./gameState.ts";
import {createHeroVisual,type HeroVisual} from "./heroVisual.ts";
import type {HqHeroAction} from "./hqHeroActions.ts";
import type {HqHeroPresentation,HqPresentationIdentity} from "./hqHeroPresentation.ts";
import type {HqRuntimeFaceContext} from "./hqHeroRuntimeFace.ts";
import {createHqShopPreviewOwner} from "./hqShopPreviewBootstrap.ts";

/** Snapshot only. A depleted campaign can still dream of a full village. */
export function neighbours(state:GameState,count:number):HqPresentationIdentity[]{
  const locals=["Ada","Bram","Ragna","Edwin","Hester","Falk"];
  return Array.from({length:count},(_,i)=>{
    const hero=state.adventurers[i];
    return {id:hero?.id??"villager-"+i,name:hero?.name??locals[i%locals.length],
      role:hero?.role??"healer",equipment:{armor:null,weapon:null}};
  });
}

export const joss:HqPresentationIdentity={id:"deed-witness",name:"Joss Graves",role:"healer",
  equipment:{armor:"Ghoul Leather Vest",weapon:null}};

/** Never reveal an empty stage, or substitute a Ghoul for the punch line. */
export function escapeTettel(scene:Scene,name:string){
  const worker=createTettelVisual(scene,name);
  let ready:boolean|"unavailable"=false;
  void worker.ready.then(ok=>{
    if(scene.isDisposed)return;
    if(!ok||worker.root.metadata.tripoStatus!=="ready"){ready="unavailable";return;}
    worker.root.setEnabled(true);ready=true;
  });
  return {worker,castReady:(expired=false)=>expired&&!ready?"unavailable" as const:ready};
}

/** One scene owner, one reveal. Never replace a visible actor as a late
 * request settles. The normal shop's legacy rigs remain the outage path. */
export function escapeCast(scene:Scene,name:string,identities:HqPresentationIdentity[],mode:"world"|"scaled"="world"){
  const roots=identities.map((_,i)=>{
    const root=new TransformNode(name+"-"+i,scene);
    contact(scene,0,.014,0,1.3,1,.76).parent=root;
    return root;
  });
  const requests:HqHeroPresentation[]=[];
  let legacy:HeroVisual[]|undefined,settled=false;
  function fallback(){
    if(settled||scene.isDisposed)return;
    settled=true;
    for(const request of requests)request.dispose();
    legacy=identities.map((identity,i)=>{
      const actor=createHeroVisual(scene,identity,roots[i].name+"-legacy");
      actor.root.parent=roots[i];actor.root.rotation.y=Math.PI;
      return actor;
    });
  }
  async function load(){
    const owner=await createHqShopPreviewOwner(scene,import.meta.env.BASE_URL);
    if(scene.isDisposed||settled)return;
    if(!owner)return fallback();
    identities.forEach((identity,i)=>requests.push(owner.create(identity,roots[i].name+"-hq",mode)));
    await Promise.all(requests.map(r=>r.ready));
    if(scene.isDisposed||settled)return;
    for(const [i,request] of requests.entries()){
      if(request.state.status!=="ready")return fallback();
      request.state.actor.anchor.parent=roots[i];
      if(request.pose("hero.idle",i*.13).status!=="selected")return fallback();
    }
    settled=true;
  }
  if(import.meta.env.VITE_HQ_SHOP_PREVIEW==="1"||identities.some(id=>id.portraitOverride))void load().catch(error=>{
    if(!scene.isDisposed&&!settled){console.warn("Escape cast unavailable",error);fallback();}
  });
  else fallback();
  return {
    roots,
    actor(i:number){
      const state=requests[i]?.state;
      return settled&&!legacy&&state?.status==="ready"?state.actor:undefined;
    },
    ready(expired=false){
      if(expired)fallback();
      return settled;
    },
    // A party gesture alone can be a nod or a lowered hand. Aim the
    // aisle-side arm after sampling the clip, in the actor's current pose.
    pointAt(i:number,target:Vector3,weight:number){
      if(legacy){legacy[i].arms[0].rotation.x=1.41*weight;return;}
      const state=requests[i]?.state;
      if(state?.status!=="ready"||weight<=0)return;
      const bone=(part:string)=>state.actor.skeleton.bones.find(b=>b.name==="mixamorig:"+part)?.getTransformNode();
      const left=bone("LeftArm"),right=bone("RightArm");
      if(!left||!right)return;
      const dx=target.x-roots[i].position.x;
      const side=dx*(left.computeWorldMatrix(true).getTranslation().x-right.computeWorldMatrix(true).getTranslation().x)>0?"Left":"Right";
      const elbow=bone(side+"ForeArm"),wrist=bone(side+"Hand");
      if(!elbow||!wrist)return;
      const upper=side==="Left"?left:right;
      const shoulder=upper.computeWorldMatrix(true).getTranslation();
      const guide=target.subtract(shoulder).normalize();
      guide.x+=Math.sign(dx)*1.13;guide.y-=.16;
      aimBone(upper,shoulder.add(guide),weight);
      aimBone(elbow,target,weight);aimBone(wrist,target,weight);
      // Keep the index straight and fold the remaining fingers towards
      // the palm. Aim in world space so the two body rigs share the pose.
      const palm=wrist.computeWorldMatrix(true).getTranslation();
      for(const joint of [1,2,3]){
        const index=bone(side+"HandIndex"+joint);
        if(index)aimBone(index,target,weight);
      }
      for(const finger of ["Middle","Ring","Pinky"]){
        const base=bone(side+"Hand"+finger+"1"),tip=bone(side+"Hand"+finger+"2");
        if(base)aimBone(base,base.computeWorldMatrix(true).getTranslation().add(Vector3.Down()),weight);
        if(tip)aimBone(tip,palm,weight);
      }
    },
    pose(i:number,action:HqHeroAction,progress:number,face?:HqRuntimeFaceContext,
      transition?:ReturnType<typeof import("./hqCombatCue.ts").hqCombatTransition>,variant=0){
      if(!settled||legacy)return legacy?.[i];
      const request=requests[i];
      if(request.pose(action,progress,variant,transition?.weight??1,transition?.source,face).status!=="selected")
        request.pose("hero.idle",progress);
    },
  };
}
