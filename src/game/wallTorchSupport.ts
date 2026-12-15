import {BASE_ROOM_HALF_EXTENT,isShopRoomAir,type ShopRoomGeometry} from "./shopRoomGeometry.ts";
import {shopRockFaces} from "./shopWallFaces.ts";
import {WALL_TORCH_IDS,type WallTorchId,type QuarterTurn} from "./furnitureRegistry.ts";
import {CELLAR_ORIGIN_Z,CELLAR_FLOOR_Y,CELLAR_ENTRY_X,cellarFloorPlan} from "./cellarRoom.ts";

/** A fixed architectural sconce follows the first solid boundary in its
 * original row. Only consecutive open cells count, so a separate mined
 * pocket cannot strand the fixture behind an intervening solid cell.
 * Rock faces are .4m thick, with centres on half-cell boundaries. */
export function sideTorchWallX(room:ShopRoomGeometry,side:-1|1,row:number):number{
  let x=BASE_ROOM_HALF_EXTENT;
  while(isShopRoomAir(room,{x:side*(x+1),z:row}))x++;
  return side*(x+.5-.2);
}

export interface WallTorchPlacement{readonly id:WallTorchId;readonly x:number;readonly z:number;readonly rotation:QuarterTurn}
type TorchState={readonly shopRoom:ShopRoomGeometry;readonly cellarRoom:ShopRoomGeometry;
  readonly wallTorches?:readonly WallTorchPlacement[]};
export function torchRegion(id:WallTorchId):"shop"|"bedroom"|"stair"|"cellar"{
  return id==="wall-torch-3"?"bedroom":id==="wall-torch-4"?"stair":
    id==="wall-torch-5"||id==="wall-torch-6"?"cellar":"shop";
}
export function torchRoom(id:WallTorchId,state:TorchState):ShopRoomGeometry{
  return torchRegion(id)==="cellar"?cellarFloorPlan(state.cellarRoom):state.shopRoom;
}
export function wallTorchPose(id:WallTorchId,state:TorchState):WallTorchPlacement{
  const explicit=state.wallTorches?.find(p=>p.id===id);
  if(explicit){
    // A saved side mount can refer to a now-open strip. Follow the
    // closest real wall for display, without rewriting the saved pose.
    if(torchRegion(id)!=="cellar")return explicit;
    const room=torchRoom(id,state);
    if(!wallTorchSupportProblem(explicit,room))return explicit;
    // Leave a supported neighbour or a default mount in place. If both
    // old mounts lost their walls, allocate the first socket in ID order.
    const other=id==="wall-torch-5"?"wall-torch-6":"wall-torch-5";
    const neighbour=state.wallTorches?.find(p=>p.id===other);
    const reserved=id<other&&neighbour&&wallTorchSupportProblem(neighbour,room)
      ?null:wallTorchPose(other,state);
    return torchAnchors(id,room).filter(a=>!reserved||near(a,reserved)>=.65)
      .sort((a,b)=>near(a,explicit)-near(b,explicit))[0]??explicit;
  }
  switch(id){
    case "wall-torch-0":return {id,x:sideTorchWallX(state.shopRoom,-1,1),z:.8,rotation:1};
    case "wall-torch-1":return {id,x:sideTorchWallX(state.shopRoom,1,1),z:.8,rotation:3};
    case "wall-torch-2":return {id,x:-3.5,z:-6.655,rotation:0};
    case "wall-torch-3":return {id,x:-2.825,z:-8,rotation:1};
    case "wall-torch-4":return {id,x:CELLAR_ENTRY_X+1.16-.175,z:-15,rotation:3};
    case "wall-torch-5":return {id,x:sideTorchWallX(torchRoom(id,state),1,5),z:CELLAR_ORIGIN_Z+5,rotation:3};
    case "wall-torch-6":return {id,x:sideTorchWallX(torchRoom(id,state),1,-4),z:CELLAR_ORIGIN_Z-4,rotation:3};
  }
}
export function wallTorchY(p:WallTorchPlacement):number{
  switch(torchRegion(p.id)){
    case "bedroom":return 3.26;
    case "stair":return .5+(p.z+15)*(-CELLAR_FLOOR_Y/8);
    case "cellar":return CELLAR_FLOOR_Y+2.8;
    default:return 2.9;
  }
}
export function torchMeshRegion(id:WallTorchId,name:string):boolean{
  switch(torchRegion(id)){
    case "bedroom":return /^bedroom-(left|right)-wall$/.test(name);
    case "stair":return /^cellar-stair-wall--?1$/.test(name);
    case "cellar":return /^cellar-(?:left-wall|right-wall|rear-wall|front-left|front-right|excavation-rock-face-)/.test(name);
    default:return /^(?:left-wall|right-wall|front-left-wall|front-right-wall|back-left-wall|back-middle-wall|excavation-rock-face-|bedroom-(?:left|right)-wall)/.test(name);
  }
}

/** Real exposed wall planes, with the plate centred on a full 1m rock face.
 * Original architectural sections offer quarter-metre slots. */
function torchAnchors(id:WallTorchId,room:ShopRoomGeometry):WallTorchPlacement[]{
  const out:WallTorchPlacement[]=[],region=torchRegion(id);
  const add=(x:number,z:number,rotation:QuarterTurn)=>out.push({id,x,z,rotation});
  const span=(min:number,max:number,fn:(v:number)=>void)=>{
    for(let n=min;n<=max+.001;n+=.25)fn(n);
  };
  if(region==="bedroom"){
    span(-11.5,-7.75,z=>{add(-2.825,z,1);add(2.825,z,3);});
    return out;
  }
  if(region==="stair"){
    span(-18,-13.75,z=>{add(CELLAR_ENTRY_X-1.16+.175,z,1);add(CELLAR_ENTRY_X+1.16-.175,z,3);});
    return out;
  }
  const cellar=region==="cellar",origin=cellar?CELLAR_ORIGIN_Z:0;
  if(room.expansionTier===0){
    for(let z=-6;z<=6;z++){add(-7.3,z+origin,1);add(7.3,z+origin,3);}
  }else for(const face of shopRockFaces(room)){
    if(face.width<face.depth){
      if(!cellar&&Math.abs(face.z)>6)continue;
      const left=isShopRoomAir(room,{x:Math.round(face.x-.5),z:face.z});
      const right=isShopRoomAir(room,{x:Math.round(face.x+.5),z:face.z});
      if(left&&!right)add(face.x-.2,face.z+origin,3);
      if(right&&!left)add(face.x+.2,face.z+origin,1);
    }else{
      // Shop corner endcaps have a special geometry join; leave those slots
      // to the long side walls instead of pretending their planes are regular.
      if(!cellar&&Math.abs(face.x)===8&&Math.abs(face.z)===7.5)continue;
      const plus=isShopRoomAir(room,{x:face.x,z:Math.round(face.z+.5)});
      const minus=isShopRoomAir(room,{x:face.x,z:Math.round(face.z-.5)});
      if(plus&&!minus)add(face.x,face.z+.2+origin,0);
      if(minus&&!plus)add(face.x,face.z-.2+origin,2);
    }
  }
  if(cellar){
    span(-7,7,x=>add(x,origin-7.3,0));
    span(-7,-2.25,x=>add(x,-19.7,2));
    span(.5,7,x=>add(x,-19.7,2));
  }else{
    span(-7,-4,x=>add(x,-6.8,0));span(4,7,x=>add(x,-6.8,0));
    span(-3.5,-3,x=>add(x,-6.655,0));span(3,3.5,x=>add(x,-6.655,0));
    span(-7,-5.75,x=>add(x,6.8,2));span(-2.25,7,x=>add(x,6.8,2));
  }
  return out;
}
const near=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export function wallTorchAtWall(id:WallTorchId,hit:{x:number;z:number},room:ShopRoomGeometry):WallTorchPlacement|null{
  const slots=torchAnchors(id,room).sort((a,b)=>near(a,hit)-near(b,hit));
  return slots[0]&&near(slots[0],hit)<=.58?slots[0]:null;
}
export function wallTorchSupportProblem(p:WallTorchPlacement,room:ShopRoomGeometry):string|null{
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||!torchAnchors(p.id,room).some(a=>
    a.rotation===p.rotation&&near(a,p)<1e-6))return "Mount the torch on a supported wall.";
  return null;
}
export function wallTorchPlacementProblem(p:WallTorchPlacement,state:TorchState):string|null{
  const support=wallTorchSupportProblem(p,torchRoom(p.id,state));if(support)return support;
  if(WALL_TORCH_IDS.some(id=>id!==p.id&&torchRegion(id)===torchRegion(p.id)&&near(wallTorchPose(id,state),p)<.65))
    return "Leave space between wall torches.";
  return null;
}
export function savedTorchSupportProblem(state:TorchState):string|null{
  for(const p of state.wallTorches??[]){
    // A previous mount must have been supported by the actual saved
    // rock face. New placements always require the current exposed wall.
    if(torchRegion(p.id)==="cellar"&&wallTorchSupportProblem(p,torchRoom(p.id,state))&&
      !wallTorchSupportProblem(p,state.cellarRoom)){
      if(state.wallTorches?.some(q=>q.id!==p.id&&torchRegion(q.id)==="cellar"&&near(p,q)<.65))
        return "Leave space between wall torches.";
      const problem=wallTorchPlacementProblem(wallTorchPose(p.id,state),state);
      if(problem)return problem;
      continue;
    }
    const problem=wallTorchPlacementProblem(p,state);if(problem)return problem;
  }
  return null;
}
