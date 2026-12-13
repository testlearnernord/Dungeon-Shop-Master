import type {Scene} from "@babylonjs/core/scene";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {createHeroVisual,type HeroVisual} from "./heroVisual.ts";
import {createTettelVisual,type TettelVisual} from "./tettelVisual.ts";
import type {GameState} from "./gameState.ts";
import type {DungeonPoint} from "./dungeonLayout.ts";
import {recoveryInDungeon,recoveryCarrying,GRAVEYARD_POSITION} from "./corpseRecovery.ts";
import {relicDefinition} from "./uniqueRelics.ts";
import {CELLAR_FLOOR_Y} from "./cellarRoom.ts";
/** A full identity/equipment-bearing hero body, not the generic skeleton marker.
 * Presentation only: ownership remains in the dead roster and recovery checkpoint. */
export function tutorialBody(scene:Scene,state:GameState,heroId:string):HeroVisual|null{
 const hero=state.adventurers.find(h=>h.id===heroId);
 if(!hero)return null;
 const body=createHeroVisual(scene,{id:hero.id,role:hero.role,equipment:hero.equipment},"tutorial-body-"+hero.id);
 body.root.metadata={fallenHeroId:hero.id,visualKind:"complete-tutorial-corpse"};
 body.root.rotation.x=Math.PI/2;
 return body;
}
function attachBody(body:HeroVisual,parent:TransformNode){
 body.root.parent=parent;body.root.position.set(-.86,.98,.44);
 body.root.rotation.set(0,0,-Math.PI/2);
}
export function setupTutorialShopBody(scene:Scene){
 let body:HeroVisual|null=null;let id="";
 const graves=new Map<string,Mesh>();
 const paint=new StandardMaterial("graveyard-stone",scene);paint.diffuseColor=new Color3(.28,.29,.32);
 const gold=new StandardMaterial("graveyard-runes",scene);gold.emissiveColor=new Color3(.49,.32,.13);
 const monument=MeshBuilder.CreateBox("graveyard-monument",{width:1.55,height:.32,depth:1.1},scene);
 monument.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.16,GRAVEYARD_POSITION.z);
 monument.material=paint;monument.isPickable=false;
 const head=MeshBuilder.CreateBox("graveyard-headstone",{width:.85,height:1.06,depth:.19},scene);
 head.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.53,GRAVEYARD_POSITION.z-.49);head.material=paint;head.isPickable=false;
 const rune=MeshBuilder.CreateTorus("graveyard-sigil",{diameter:.53,thickness:.045,tessellation:24},scene);rune.rotation.x=Math.PI/2;rune.position.set(head.position.x,head.position.y,head.position.z+.11);rune.material=gold;rune.isPickable=false;
 return (state:GameState,tettel:TransformNode)=>{
  const records=state.graveyard??[];
  for(const [key,mesh] of graves)if(!records.some(v=>v.heroId===key)){mesh.dispose();graves.delete(key);}
  // A persistent marker for each deposited body. Detailed ownership lives
  // in the ledger; only the latest body is laid out at the receiving slab.
  for(const [index,record] of records.entries())if(!graves.has(record.heroId)){
    const marker=MeshBuilder.CreateBox("graveyard-token-"+record.heroId,{width:.13,height:.22,depth:.11},scene);
    const slot=index%24;marker.position.set(GRAVEYARD_POSITION.x-.64+(slot%12)*.115,CELLAR_FLOOR_Y+.4+Math.floor(slot/12)*.24,GRAVEYARD_POSITION.z-.57);
    marker.material=gold;marker.isPickable=false;marker.metadata={heroId:record.heroId,graveyard:true};graves.set(record.heroId,marker);
  }
  monument.metadata={graveyard:true,storedBodies:records.length};
  const r=state.corpseRecovery,shown=r?.phase==="cross-in"||r?.phase==="to-cellar"||r?.phase==="delivered";
  if(!shown||!r){body?.root.dispose(false,true);body=null;id="";return;}
  if(id!==r.heroId){body?.root.dispose(false,true);body=tutorialBody(scene,state,r.heroId);id=r.heroId;}
  if(!body)return;
  if(recoveryCarrying(r))attachBody(body,tettel);
  else {body.root.parent=null;body.root.position.set(r.dropX,CELLAR_FLOOR_Y+.24,r.dropZ);body.root.rotation.set(Math.PI/2,0,0);}
 };
}
/** A one-shot, short, world-positioned magical impact. No render-driven death. */
function makeLightning(scene:Scene,at:Vector3){
 const meshes:Mesh[]=[];const light=new PointLight("forgotten-crystal-lightning",at.add(new Vector3(0,2.1,0)),scene);
 light.diffuse=new Color3(.68,.57,1);light.range=26;light.intensity=10;
 const core=new StandardMaterial("curse-bolt-core",scene);core.disableLighting=true;core.emissiveColor=new Color3(1,.94,1);
 const aura=new StandardMaterial("curse-bolt-aura",scene);aura.disableLighting=true;aura.emissiveColor=new Color3(.44,.19,1);aura.alpha=.55;
 const ringPaint=new StandardMaterial("curse-ring",scene);ringPaint.disableLighting=true;ringPaint.emissiveColor=new Color3(.78,.44,1);ringPaint.alpha=.8;
 const path=[new Vector3(.3,15,.3),new Vector3(-.5,12,-.2),new Vector3(.68,9,.45),new Vector3(-.4,6,-.6),new Vector3(.35,3.8,.4),new Vector3(0,.7,0)].map(p=>p.add(at));
 for(const [name,radius,mat] of [["core",.075,core],["aura",.24,aura]] as const){
  const bolt=MeshBuilder.CreateTube("curse-"+name,{path,radius,tessellation:6},scene);bolt.material=mat;meshes.push(bolt);
 }
 for(let i=0;i<5;i++){
  const origin=path[2+i%3],angle=i*2.39;
  const branch=MeshBuilder.CreateTube("curse-branch-"+i,{path:[origin,origin.add(new Vector3(Math.cos(angle)*1.3,-1.2,Math.sin(angle)*1.3)),origin.add(new Vector3(Math.cos(angle)*2.8,-2.5,Math.sin(angle)*2.8))],radius:.045,tessellation:5},scene);branch.material=aura;meshes.push(branch);
 }
 const rings=[0,1,2].map(i=>{const ring=MeshBuilder.CreateTorus("curse-impact-"+i,{diameter:1,thickness:.075,tessellation:48},scene);ring.position.copyFrom(at);ring.position.y=.16+i*.035;ring.material=ringPaint;meshes.push(ring);return ring;});
 meshes.forEach(m=>{m.isPickable=false;m.checkCollisions=false;});
 let elapsed=0;
 return {update(dt:number){elapsed+=Math.max(0,dt);
  const flash=Math.max(0,1-elapsed/1.05);
  light.intensity=10*flash*flash;
  core.alpha=Math.max(0,1-elapsed/.48);aura.alpha=.55*Math.max(0,1-elapsed/.7);
  ringPaint.alpha=.85*flash;
  rings.forEach((m,i)=>m.scaling.setAll(Math.max(.05,.5+(elapsed-i*.09)*11)));
  return elapsed<1.05;
 },dispose(){light.dispose();meshes.forEach(m=>m.dispose());core.dispose();aura.dispose();ringPaint.dispose();}};
}
export function setupTutorialDungeonVisuals(scene:Scene,floor:number,world:(p:DungeonPoint)=>Vector3,onStrike:()=>void){
 let body:HeroVisual|null=null,bodyId="",worker:TettelVisual|null=null,workerReady=false;
 let lastRelic="",effect:ReturnType<typeof makeLightning>|null=null;
 let previousTarget:Vector3|null=null,lastTarget:Vector3|null=null,progress=1,gait=0;
 return {update(state:GameState,dt:number,visible:(p:DungeonPoint)=>boolean,active:boolean,frozen:boolean){
   const relic=state.uniqueRelics?.find(r=>{const d=relicDefinition(r.id);return d?.onPickup==="fatal-lightning"&&d.floor===floor;});
   const r=state.corpseRecovery;
   const inDungeon=recoveryInDungeon(r)&&r?.floor===floor;
   const carrying=inDungeon&&r?.phase==="carry";
   const fallen=state.fallenHeroes.find(b=>b.heroId===(inDungeon?r?.heroId:relic?.heroId)&&b.floor===floor);
   const victimId=carrying?r?.heroId:fallen?.heroId;
   const showBody=active&&!!victimId&&(!!fallen&&visible(fallen)||!!carrying&&!!r&&visible(r));
   if(showBody&&victimId&&bodyId!==victimId){body?.root.dispose(false,true);body=tutorialBody(scene,state,victimId);bodyId=victimId;}
   const old=fallen&&scene.getMeshByName("fallen-remains-"+fallen.heroId);
   if(old&&showBody)old.setEnabled(false);
   if(active&&inDungeon&&r){
     if(!worker){worker=createTettelVisual(scene,"tutorial-dungeon-tettel");const current=worker;void current.ready.then(ok=>{if(worker===current&&!current.root.isDisposed())workerReady=ok;});}
     const target=world(r);
     if(!lastTarget||!target.equals(lastTarget)){previousTarget=lastTarget??target;lastTarget=target;progress=previousTarget.equals(target)?1:0;const delta=target.subtract(previousTarget);if(delta.lengthSquared()>0)worker.root.rotation.y=Math.atan2(delta.x,delta.z);}
     if(!frozen)progress=Math.min(1,progress+dt/1.7);
     worker.root.position.copyFrom(Vector3.Lerp(previousTarget??target,lastTarget,progress));
     const moving=progress<1;if(moving&&!frozen)gait+=dt*1.47;
     worker.animate(moving?"move":"idle",gait,gait,null,Infinity,0,0,null,carrying);
     worker.root.setEnabled(workerReady&&visible(r));
   }else if(worker){worker.root.setEnabled(false);previousTarget=lastTarget=null;}
   if(body){body.root.setEnabled(showBody);
     if(showBody&&carrying&&worker)attachBody(body,worker.root);
     else if(showBody&&fallen){body.root.parent=null;body.root.position.copyFrom(world(fallen));body.root.position.y=.24;body.root.rotation.set(Math.PI/2,0,0);}
   }
   const key=relic?.heroId??"";
   if(active&&key&&key!==lastRelic){
     lastRelic=key;
     if(fallen&&fallen.heroId===relic?.heroId&&visible(fallen)&&relic?.foundTick!==undefined&&state.worldClock.tick-relic.foundTick<=20){
       effect?.dispose();effect=makeLightning(scene,world(fallen));onStrike();
     }
   }
   if(!active){effect?.dispose();effect=null;}
   else if(effect&&!effect.update(dt)){effect.dispose();effect=null;}
 }};
}
