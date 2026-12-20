import test from "node:test";
import assert from "node:assert/strict";
import {Matrix,Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector.js";
import {HqDungeonDetail,hqDungeonAdmission,type HqDungeonDetailTarget} from "../../src/game/hqDungeonDetail.ts";

function proxy(name:string,position:Vector3,scale:number){
  let disposed=false,enabled=true;
  const mesh={name:name+"-body",isVisible:true,isDisposed:()=>disposed,isEnabled:()=>enabled};
  const root={name,position,rotation:new Vector3(0,Math.PI,0),
    scaling:new Vector3(scale,scale,scale),isDisposed:()=>disposed,isEnabled:()=>enabled,
    getChildMeshes:()=>[mesh],computeWorldMatrix:()=>Matrix.Compose(new Vector3(scale,scale,scale),
      Quaternion.FromEulerAngles(0,Math.PI,0),position)};
  return {model:{root},mesh,dispose:()=>{disposed=true;enabled=false;}};
}
test("Diorama reuses a full-size HQ resident; cosmetic sampling, pick metadata and fallback stay local",async()=>{
  const floor=proxy("hero-floor",new Vector3(10,.1,12),1);
  const tiny=proxy("hero-diorama",new Vector3(17,.2,21),.4);
  const identity={id:"hero-1",name:"Test Hero",role:"tank" as const,equipment:{weapon:"Iron Sword",armor:"Leather Vest"}};
  let phase=.21,dead=false,visible=false,created=0,disposed=0,rejectAttack=false;
  const poses:{action:string;progress:number}[]=[];
  const anchor={position:Vector3.Zero(),scaling:Vector3.One(),rotation:Vector3.Zero(),
    rotationQuaternion:null as Quaternion|null,isEnabled:()=>visible};
  const mesh={metadata:{} as Record<string,unknown>,isPickable:false,checkCollisions:false};
  const actor={anchor,mesh,body:"male"};
  const request:any={state:{status:"ready",actor},anatomicalStatus:"ready",
    ready:Promise.resolve(),pose(action:string,progress:number){poses.push({action,progress});if(rejectAttack&&action==="combat.attack.sword_shield"){visible=false;return {status:"missing",action};}visible=true;return {status:"selected",action};},
    hide(){visible=false;},setEquipment(){},setOccupiedHands(){},refreshFace(){},
    dispose(){visible=false;disposed++;request.state={status:"disposed"};}};
  const detail=new HqDungeonDetail({} as any,async()=>({runtimeAnatomyEnabled:true,dispose(){},
    create(){created++;return request;}} as any));
  const ordinary={model:floor.model,identity,walking:false,gait:0,floorPick:true} as unknown as HqDungeonDetailTarget;
  const combat={model:tiny.model,identity,walking:false,gait:0,floorPick:false,
    diorama:{fightId:"real-fight",sample:()=>({phase,dead,heading:Math.PI})}} as unknown as HqDungeonDetailTarget;
  detail.setTarget(ordinary);await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(created,1);assert.equal(floor.mesh.isVisible,false);
  detail.setTarget(combat);
  assert.equal(created,1);assert.equal(disposed,0);assert.equal(floor.mesh.isVisible,true);
  assert.equal(tiny.mesh.isVisible,false);assert.equal(mesh.metadata.abstractBattle,true);
  assert.equal(mesh.metadata.fightId,"real-fight");assert.equal(mesh.metadata.floorHeroId,undefined);
  assert.deepEqual(anchor.position.asArray(),[17,.2,21].map(Math.fround));
  assert(Math.abs(anchor.scaling.x-.4)<.00001);
  assert.deepEqual(poses.at(-1),{action:"combat.attack.sword_shield",progress:.2});
  const count=poses.length;detail.advanceFaces(.1);detail.advanceFaces(.1);
  assert.equal(poses.length,count,"A stable cosmetic pose does not resample the rig");
  phase=.57;detail.advanceFaces(.1);assert.deepEqual(poses.at(-1),{action:"combat.attack.sword_shield",progress:.5});
  rejectAttack=true;phase=.8;detail.advanceFaces(.1);
  assert.deepEqual(poses.at(-1),{action:"hero.idle",progress:.25});assert.equal(tiny.mesh.isVisible,false);
  dead=true;detail.advanceFaces(.1);assert.deepEqual(poses.at(-1),{action:"combat.death",progress:1});
  tiny.dispose();detail.setTarget(ordinary);
  assert.equal(created,1);assert.equal(disposed,0);assert.equal(anchor.scaling.x,1);
  assert.equal(mesh.metadata.abstractBattle,undefined);assert.equal(mesh.metadata.floorHeroId,identity.id);
  assert.equal(floor.mesh.isVisible,false);detail.setTarget(null);
  assert.equal(disposed,1);assert.equal(floor.mesh.isVisible,true);detail.dispose();
});
test("Visible combat actors share the existing admission limit rather than starting another pool",()=>{
  const rows=Array.from({length:12},(_,i)=>({identity:{id:String(i),name:"Hero "+i},...(i>=8?{diorama:true}:{})}));
  const result=hqDungeonAdmission(rows,"2",new Set(rows.slice(0,8).map(r=>r.identity.id+"|"+r.identity.name)),8);
  assert.equal(result.length,8);assert.equal(result[0].identity.id,"2");
  assert.deepEqual(result.slice(1,5).map(r=>r.identity.id),["8","9","10","11"]);
});
