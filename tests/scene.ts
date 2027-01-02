import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import { Engine } from "@babylonjs/core/Engines/engine";
import {EngineStore} from "@babylonjs/core/Engines/engineStore";
import type { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import type {Scene} from "@babylonjs/core/scene";
import { Vector3,Matrix } from "@babylonjs/core/Maths/math.vector";
import {Ray} from "@babylonjs/core/Culling/ray";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {canvasEquipmentSlotIcon,type EquipmentSlotIcon} from "../src/canvasSpriteIcons.ts";
import {surfaceFromMesh,isBlueprintRaySurface} from "../src/game/furnitureBlueprint.ts";
import {counterDockPoint,type ShopLayout} from "../src/game/shopLayout.ts";
import {BUYBACK_DOCK} from "../src/game/buybackChestPlacement.ts";

/** Once the table creates a passive offscreen spectator scene, Babylon's
 * LastCreatedScene is no longer necessarily the visible shop. A test probe
 * should inspect the active UI mode rather than whichever scene was made last. */
function currentTestScene(){
  // Babylon sets LastCreatedScene=null when the newest spectator scene is
  // disposed, although the physically rendered shop Scene remains alive.
  // Recover from the stable engine's owned scenes instead of dereferencing
  // this nullable global for every legacy shop visual probe.
  const engine=EngineStore.LastCreatedEngine as Engine|null;
  const scenes=engine?.scenes??[];
  const latest=Engine.LastCreatedScene??scenes.at(-1)??null;
  if(document.body.classList.contains("dungeon-active")||
     document.body.classList.contains("arena-active"))return latest;
  return scenes.find(scene=>
    scene.getMeshByName("cellar-table-collider")!==null)??latest;
}

export function observePrologueAction(){
  const scene=currentTestScene()!;
  const seen=new Set<string>();
  const frames:string[]=[];
  const onFrame=scene.onAfterRenderObservable.add(()=>{
    const ghoul=scene.getTransformNodeByName("dungeon-ghoul-prologue");
    const debtor=scene.getTransformNodeByName("prologue-Alric");
    const spike=scene.getMeshByName("trap-spike-prologue-0");
    const wall=scene.getMeshByName("prologue-wall");
    if(ghoul?.isEnabled()&&debtor?.isEnabled()){
      seen.add("fight");
      if(scene.transformNodes.some(n=>n.name.startsWith("prologue-Alric-hq-wearable-")&&
        n.isEnabled()&&!n.isDescendantOf(debtor)))seen.add("unscaled weapon");
      const time=document.querySelector<HTMLAudioElement>("#galvik-prologue audio")?.currentTime;
      frames.push(time?.toFixed(2)+"/"+spike?.scaling.y.toFixed(2));
    }
    if(spike?.isEnabled()&&spike.scaling.y>1)seen.add("spikes");
    if(debtor?.isEnabled()&&!debtor.parent&&debtor.rotationQuaternion&&debtor.position.y<1)seen.add("drag");
    if(wall?.isEnabled()&&wall.scaling.y>.97&&scene.getTransformNodeByName("prologue-Bram")?.isEnabled())seen.add("wall");
  });
  return ()=>{scene.onAfterRenderObservable.remove(onFrame);return {seen:[...seen].sort(),frames};};
}

export function inspectPrologueCamera(){
  const scene=currentTestScene()!;
  const wall=scene.getMeshByName("back-middle-wall")!;
  const clock=scene.getMeshByName("world-clock-model-0");
  return {clock:!!(clock?.isEnabled()&&clock.isVisible&&clock.subMeshes[0]?.effect?.isReady()&&
      (clock.material as StandardMaterial).maxSimultaneousLights<=10&&
      clock.lightSources.some(light=>light.name==="world-clock-face-light")),
    stage:!!scene.getTransformNodeByName("prologue-crypt"),
    z:scene.activeCamera!.position.z,lights:(wall.material as StandardMaterial).maxSimultaneousLights,
    lantern:!!scene.getLightByName("prologue-lantern")};
}

/** The static Day 1 label can exist before Babylon has booted.
 * Wait for an actual ready physical shop scene, not just HTML paint. */
export function shopSceneReady():boolean{
  const scene=currentTestScene();
  return !!(scene?.activeCamera&&
    scene.getMeshByName("cellar-table-collider")&&
    scene.getTransformNodeByName("cellar-table-diorama-root")&&
    scene.getTransformNodeByName("cellar-table-root"));
}

/** Verify the table now contains actual 3D masonry in the SHOP Scene,
 * never a full-screen texture or a second playable dungeon. */
export function inspectGalviksLiveTable(){
  // Read the physical shop even while the spectator scene is active;
  // otherwise an absent table would falsely pass teardown checks.
  const scene=EngineStore.LastCreatedEngine?.scenes.find(s=>s.getMeshByName("cellar-table-collider")!==null)??null;
  const root=scene?.getTransformNodeByName("cellar-table-root");
  const diorama=scene?.getTransformNodeByName("cellar-table-diorama-root");
  const wallA=scene?.getMeshByName("cellar-table-diorama-walls-a");
  const wallB=scene?.getMeshByName("cellar-table-diorama-walls-b");
  const scaled=scene?.getTransformNodeByName("cellar-table-diorama-live-art-scale");
  const uvSpan=(mesh:typeof wallA)=>{
    const uv=mesh?.getVerticesData("uv");
    return uv?.length?Math.max(...uv)-Math.min(...uv):0;
  };
  const base=scene?.getMeshByName("cellar-table-diorama-base");
  const floorLabel=scene?.getMeshByName("cellar-table-floor-label");
  const allMeshes=scene?.meshes.filter(mesh=>
    mesh.name.startsWith("cellar-table-diorama-"))??[];
  return {
    dioramaExists:!!diorama,
    dioramaEnabled:diorama?.isEnabled()??false,
    physicallyParented:diorama?.parent===root,
    furnitureYaw:root?.rotation.y??null,
    dioramaLocalYaw:diorama?.rotation.y??null,
    observedFloor:diorama?.metadata?.floor??null,
    actorCount:diorama?.metadata?.actorCount??null,
    hqMiniatures:diorama?.metadata?.hqMiniatures as ReturnType<import("../src/game/hqTableMiniatures.ts").HqTableMiniatures["snapshot"]>|undefined,
    hqMiniatureAnchors:scene?.transformNodes.filter(n=>/^table-hq-[0-9]+:anchor$/.test(n.name)).length??0,
    hqMiniatureWeaponOrphans:scene?.transformNodes.filter(n=>/^table-hq-[0-9]+-wearable-/.test(n.name)&&!n.parent).length??0,
    featureCount:diorama?.metadata?.featureCount??null,
    layoutWidth:diorama?.metadata?.layoutWidth??null,
    layoutHeight:diorama?.metadata?.layoutHeight??null,
    wallInstances:(wallA?.thinInstanceCount??0)+(wallB?.thinInstanceCount??0),
    coreWidth:diorama?.metadata?.coreWidth??null,
    coreDepth:diorama?.metadata?.coreDepth??null,
    borderX:diorama?.metadata?.borderX??null,
    borderZ:diorama?.metadata?.borderZ??null,
    bankTop:diorama?.metadata?.bankTop??null,
    wellCoverage:diorama?.metadata?.wellCoverage??null,
    bedrockPlates:diorama?.metadata?.bedrockPlates??null,
    bedrockFacetInstances:(scene?.getMeshByName(
      "cellar-table-diorama-bedrock-facets-0")?.thinInstanceCount??0)+
      (scene?.getMeshByName(
        "cellar-table-diorama-bedrock-facets-1")?.thinInstanceCount??0),
    bedrockSides:[-1,1].filter(side=>!!scene?.getMeshByName(
      "cellar-table-diorama-bedrock-side-"+(side<0?"left":"right"))).length,
    wallTextureSpan:uvSpan(wallA),
    floorTextureSpan:uvSpan(scene?.getMeshByName("cellar-table-diorama-corridors")),
    atmosphere:!!scaled&&scene?.getMeshByName("chamber-atmosphere")?.parent===scaled,
    water:!!scaled&&scene?.getMeshByName("flooded-halls-water")?.parent===scaled,
    lanterns:!!scaled&&scene?.meshes.some(m=>m.name.startsWith("gallery-light-source-")&&m.parent===scaled),
    wallMaterial:wallA?.material?.name??null,
    floorMaterial:scene?.getMeshByName("cellar-table-diorama-corridors")?.material?.name??null,
    authoredProps:diorama?.metadata?.authoredProps??null,
    authoredGhouls:diorama?.metadata?.authoredGhouls??null,
    cryptCount:scene?.meshes.filter(m=>m.metadata?.dungeonRoomArt===true).length??0,
    stairCount:scene?.meshes.filter(m=>m.name.startsWith("cellar-table-diorama-stair-")).length??0,
    heroModelCount:scene?.transformNodes.filter(n=>n.name.startsWith("cellar-table-diorama-hero-")).length??0,
    wallHeight:wallA?.getBoundingInfo().boundingBox.extendSize.y
      ?2*wallA.getBoundingInfo().boundingBox.extendSize.y:0,
    artHeightScale:scene?.getTransformNodeByName(
      "cellar-table-diorama-live-art-scale")?.scaling.y??null,
    baseExists:!!base,
    floorLabelExists:!!floorLabel,
    floorLabelMountedOnFurniture:floorLabel?.parent===root,
    floorLabelMaterial:floorLabel?.material?.name??null,
    sceneMeshCount:allMeshes.length,
    flatLegacyInset:!!scene?.getMeshByName("cellar-table-live-inset"),
    shopCamera:scene?.activeCamera?.name??null,
    shopMode:!document.body.classList.contains("dungeon-active"),
    inShopScene:!!scene?.getMeshByName("cellar-table-collider"),
  };
}
/** Babylon matrix regression: verify the REAL table child/root basis for
 * every Q/R quarter turn, including mirrored-winding detection. This reads
 * geometry and restores the original furniture yaw without touching saves. */
export function inspectTableObservationBasis(){
  const scene=currentTestScene();
  const furniture=scene?.getTransformNodeByName("cellar-table-root");
  const miniature=scene?.getTransformNodeByName("cellar-table-diorama-root");
  if(!furniture||!miniature)throw Error("Physical observation table missing");
  const savedYaw=furniture.rotation.y;
  const result:{turn:number;rightDot:number;northDot:number;handedness:number}[]=[];
  try{
    for(let turn=0;turn<4;turn++){
      furniture.rotation.y=turn*Math.PI/2;
      furniture.computeWorldMatrix(true);
      miniature.computeWorldMatrix(true);
      const front=Vector3.TransformNormal(Vector3.Forward(),
        furniture.getWorldMatrix()).normalize();
      const screenRight=new Vector3(-front.z,0,front.x);
      const mapEast=Vector3.TransformNormal(Vector3.Right(),
        miniature.getWorldMatrix()).normalize();
      const mapNorth=Vector3.TransformNormal(Vector3.Forward(),
        miniature.getWorldMatrix()).normalize();
      result.push({turn,rightDot:Vector3.Dot(mapEast,screenRight),
        northDot:Vector3.Dot(mapNorth,front.scale(-1)),
        handedness:miniature.getWorldMatrix().determinant()});
    }
  }finally{
    furniture.rotation.y=savedYaw;
    furniture.computeWorldMatrix(true);
    miniature.computeWorldMatrix(true);
  }
  return result;
}

export function aimAtGalviksTable(distance=2.2){
  const scene=currentTestScene();
  const camera=scene?.activeCamera as UniversalCamera|undefined;
  const root=scene?.getTransformNodeByName("cellar-table-root");
  if(!camera||!root)throw Error("Missing Galvik shop camera or table root");
  const center=root.getAbsolutePosition();
  // Normal close-up standing view of the physical furniture; the old
  // long-distance, almost-horizontal QA camera hid the well behind its rim.
  camera.position.set(center.x,center.y+1.9,center.z+distance);
  camera.setTarget(center.add(new Vector3(0,1.04,0)));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}


export function inspectPlayer(reset?: { x: number; y: number; z: number }) {
  const scene = currentTestScene()!;
  const camera = scene.activeCamera as UniversalCamera;
  if (reset) {
    camera.position.set(reset.x, reset.y, reset.z);
    camera.rotation.setAll(0);
    camera.cameraDirection.setAll(0);
    camera.cameraRotation.setAll(0);
  }

  return {
    x: camera.position.x,
    y: camera.position.y,
    z: camera.position.z,
    yaw: camera.rotation.y,
    frame: scene.getFrameId(),
    collisions: camera.checkCollisions && scene.collisionsEnabled,
    gravity: camera.applyGravity,
  };
}

/** E2E camera position for interacting with a real stationary NPC, no UI hooks. */
export function aimAtBeggingVisitor(heroId:string):void {
  const scene=currentTestScene()!;
  const node=scene.transformNodes.find(candidate=>
    candidate.metadata?.adventurerId===heroId);
  if(!node)throw new Error("Cannot find the requested visitor mesh.");
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(node.position.x+1.25,1.7,node.position.z+0.8);
  camera.setTarget(new Vector3(node.position.x,1.5,node.position.z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

/** E2E aim only: inspect a real committed shop NPC with the same FPS
 * sightline that the in-game I / Alt-click interaction uses. */
export function aimAtHeroInspectionVisitor(heroId:string):void {
  const scene=currentTestScene()!;
  const node=scene.transformNodes.find(candidate=>
    candidate.metadata?.adventurerId===heroId);
  if(!node)throw Error("Missing physical shop visitor for Hero Card");
  const target=node.getAbsolutePosition().add(new Vector3(0,1.65,0));
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(target.x+2.3,target.y+.05,target.z+2.3);
  camera.setTarget(target);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

/** Center the *overhead* customer-bark position in a genuine FPS camera.
 * Normal credit conversations use the separate lower torso aim helper. */
export function aimAtCustomerBark(heroId:string):void {
  const scene=currentTestScene()!;
  const node=scene.transformNodes.find(candidate=>
    candidate.metadata?.adventurerId===heroId);
  if(!node)throw new Error("Cannot find customer for speech-bubble camera.");
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(node.position.x+2.6,1.7,node.position.z+2.8);
  camera.setTarget(new Vector3(node.position.x,node.position.y+3.25,node.position.z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

/** Look at the actual buyback service dock without moving or spawning its customer. */
export function aimAtBuybackDock():void {
  const camera=currentTestScene()!.activeCamera as UniversalCamera;
  camera.position.set(BUYBACK_DOCK.x-3,1.7,BUYBACK_DOCK.z);
  camera.setTarget(new Vector3(BUYBACK_DOCK.x,2.7,BUYBACK_DOCK.z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

/** Select the actual cash register using the FPS crosshair before P. */
export function aimAtFurniture(name:string,distance=3.2):void {
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const mesh=scene.getMeshByName(name);
  if(!mesh)throw new Error("Missing furniture: "+name);
  mesh.computeWorldMatrix(true);
  const target=mesh.getAbsolutePosition();
  // Always approach the register from its physical FRONT, not from a
  // fixed -Z camera location that would be behind the back-room wall
  // once a new-game counter is placed in the corner.
  if(name==="cash-register"){
    const facing=mesh.rotation.y;
    const reach=Math.min(distance,2.4);
    camera.position.set(target.x-Math.sin(facing)*reach,target.y+0.25,
      target.z-Math.cos(facing)*reach);
  }else camera.position.set(target.x,target.y+0.25,target.z-distance);
  camera.setTarget(target);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

export function aimAtBlueprintFloor():void {
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(0,1.7,-4.6);
  camera.setTarget(new Vector3(0,0,0));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

export function aimAtRosterBoard() {
  inspectPlayer({ x: -5, y: 1.7, z: -4.2 });
  const scene = currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(scene.getMeshByName("adventurer-roster-board")!.getAbsolutePosition());
  return scene.getFrameId();
}

/** Aim the FPS camera at the actual mattress, not nearby bedroom props. */
export function aimAtBed() {
  inspectPlayer({ x: 0.6, y: 1.7, z: -8.95 });
  const scene = currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(scene.getMeshByName("galvik-bed")!.getAbsolutePosition());
}

/** Regression probe for objects around the bed that must not trigger sleep. */
/** The account book must be reachable without triggering Galvik's bed hold-E. */
export function aimAtDebtBook():void {
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const book=scene.getMeshByName("bedroom-account-pages")!;
  camera.position.set(-1.7,1.7,-8.0);
  camera.setTarget(book.getAbsolutePosition());
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

export function aimAtBedroomProp(name:string) {
  inspectPlayer({ x: 0.6, y: 1.7, z: -8.95 });
  const scene = currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(scene.getMeshByName(name)!.getAbsolutePosition());
}

export function inspectBedroomSightlines() {
  const scene = currentTestScene()!;
  const at=(name:string)=>scene.getMeshByName(name)!;
  return {
    rosterX:at("adventurer-roster-board").getAbsolutePosition().x,
    rightmostFrameX:at("roster-frame-right").getAbsolutePosition().x,
    boardClearOfWall:(()=>{
      const board=at("adventurer-roster-board");
      const leftFrame=at("roster-frame-left");
      const rightFrame=at("roster-frame-right");
      const bedroomWall=at("bedroom-left-wall");
      const mainWall=at("front-left-wall");
      for(const mesh of [board,leftFrame,rightFrame,bedroomWall,mainWall])
        mesh.computeWorldMatrix(true);
      const boardBounds=board.getBoundingInfo().boundingBox;
      const leftBounds=leftFrame.getBoundingInfo().boundingBox;
      const rightBounds=rightFrame.getBoundingInfo().boundingBox;
      const sideBounds=bedroomWall.getBoundingInfo().boundingBox;
      const wallBounds=mainWall.getBoundingInfo().boundingBox;
      return boardBounds.minimumWorld.x > wallBounds.minimumWorld.x+0.1 &&
        boardBounds.maximumWorld.x < sideBounds.minimumWorld.x-0.1 &&
        leftBounds.minimumWorld.x>wallBounds.minimumWorld.x+0.1 &&
        rightBounds.maximumWorld.x<sideBounds.minimumWorld.x-0.1 &&
        boardBounds.minimumWorld.z>sideBounds.maximumWorld.z+0.15;
    })(),
    obsoleteSignExists:!!scene.getMeshByName("bedroom-sign"),
    furnitureHulls:["chest","desk","candle-stool"].map(id=>{
      const mesh=at("bedroom-furniture-collider-"+id);
      return {id,exists:!!mesh,solid:mesh.checkCollisions,
        invisible:mesh.visibility===0,unpickable:!mesh.isPickable,
        width:mesh.getBoundingInfo().boundingBox.extendSize.x*2};
    }),
    wallLeftWidth:at("bedroom-left-wall").getBoundingInfo().boundingBox.extendSizeWorld.x*2,
    wallRightWidth:at("bedroom-right-wall").getBoundingInfo().boundingBox.extendSizeWorld.x*2,
    jambsSolid:at("bedroom-door-jamb--1").checkCollisions&&
      at("bedroom-door-jamb-1").checkCollisions,
    lintelSolid:at("bedroom-door-lintel").checkCollisions,
    noteZ:at("bedroom-debt-note").position.z,
    rearRockZ:at("bedroom-rear-rock-7").position.z,
  };
}

/** A loaded save can show Day 1 before rebuilt shelf meshes become pickable.
 * Wait for the actual interaction surface, not just the GLB asset promise. */
export async function waitForShelfSlotMesh(
  name="shelf-1-slot-1",timeoutMs=6000,
):Promise<void> {
  const deadline=performance.now()+timeoutMs;
  while(performance.now()<deadline){
    if(currentTestScene()?.getMeshByName(name))return;
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  }
  throw Error("Physical shelf slot never appeared: "+name);
}

/** Aim from the production staff dock at the actual pickable register.
 * Only moves the test camera; the NPC queue and payment remain autonomous. */
export function aimAtRegister(layout:ShopLayout):void {
  const dock=counterDockPoint(layout,"staff");
  inspectPlayer({x:dock.x,y:1.7,z:dock.z});
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const register=scene.getMeshByName("cash-register");
  if(!register)throw Error("Physical register not found");
  camera.setTarget(register.getAbsolutePosition());
}

export function aimAtShelfSlot() {
  const start = inspectPlayer({ x: -5.05, y: 1.7, z: -2 });
  const scene = currentTestScene()!;
  const camera = scene.activeCamera as UniversalCamera;
  camera.setTarget(scene.getMeshByName("shelf-1-slot-1")!.getAbsolutePosition());
  return start.frame;
}

export function inspectNpcVisuals() {
  const scene = currentTestScene()!;
  const corridorWalls = scene.meshes.filter(({ name }) => name.startsWith("corridor-wall-") || name.startsWith("corridor-end-"));
  return {
    frame: scene.getFrameId(),
    time: performance.now(),
    npcMeshes: scene.meshes.filter(({ name }) => name.startsWith("npc-adventurer-")).map(({ name }) => name),
    visitors: scene.transformNodes
      .filter((node) => node.name.startsWith("npc-adventurer-") && node.metadata?.adventurerId)
      .map((node) => ({
        id: node.metadata.adventurerId as string,
        name: node.metadata.name as string,
        displayName: node.metadata.displayName as string,
        level: node.metadata.level as number,
        portraitIndex: node.metadata.portraitIndex as number,
        portraitReady: node.metadata.portraitReady as boolean,
        role: node.metadata.role as string,
        phase: node.metadata.phase as string,
        status: node.metadata.simulationStatus as string,
        gateSide: node.metadata.gateSide as string,
        shoppingReason: node.metadata.shoppingReason as string|undefined,
        shoppingPhase: node.metadata.shoppingPhase as string|undefined,
        roamLeg: node.metadata.roamLeg as number|undefined,
        movementMode: node.metadata.movementMode as string|undefined,
        shopGesture: node.metadata.shopGesture as string|undefined,
        confirmedPickups: node.metadata.confirmedPickups as number|undefined,
        confirmedPayments: node.metadata.confirmedPayments as number|undefined,
        // Observe actual Babylon transforms, not just a metadata claim.
        headPitch: scene.getTransformNodeByName(node.name+"-head-pivot")?.rotation.x??0,
        leftArmPitch: scene.getTransformNodeByName(node.name+"-arm--1")?.rotation.x??0,
        rightArmPitch: scene.getTransformNodeByName(node.name+"-arm-1")?.rotation.x??0,
        wantedItemId: node.metadata.wantedItemId as string|null|undefined,
        restockRemaining: node.metadata.restockRemaining as number|null|undefined,
        gateYield: node.metadata.gateYield as boolean|undefined,
        blockedSeconds: node.metadata.blockedSeconds as number|undefined,
        softPassing: node.metadata.softPassing as boolean|undefined,
        shoppingTargetSlot: node.metadata.shoppingTargetSlot as string|null|undefined,
        shoppingTargets: node.metadata.shoppingTargets as string[]|undefined,
        cartUnits: node.metadata.cartUnits as number|undefined,
        cartTotal: node.metadata.cartTotal as number|undefined,
        cartPaid: node.metadata.cartPaid as boolean|undefined,
        cartItemIds: node.metadata.cartItemIds as string[]|undefined,
        carriedMeshes: node.metadata.carriedMeshes as number|undefined,
        carriedStock: node.getChildMeshes(false).filter(mesh=>
          mesh.name.startsWith("npc-carried-")).map(mesh=>({
          itemId:mesh.metadata?.carriedItemId as string|undefined,
          source:mesh.metadata?.carriedItemSource as string|undefined,
          sourceUrl:mesh.metadata?.sourceUrl as string|undefined,
          geometry:mesh.getTotalVertices(),material:mesh.material?.name??null,
        })),
        uniqueId: node.uniqueId,
        x: node.position.x,
        y: node.position.y,
        z: node.position.z,
        unpickable: node.getChildMeshes(false).every((mesh) => !mesh.isPickable && !mesh.checkCollisions),
        hasLabel: node.getChildMeshes(false).some((mesh) => mesh.name === `${node.name}-label`),
        wallClear: corridorWalls.every((wall) => {
          const bounds = wall.getBoundingInfo().boundingBox;
          const radius = 0.31;
          return node.position.x + radius <= bounds.minimumWorld.x || node.position.x - radius >= bounds.maximumWorld.x ||
            node.position.z + radius <= bounds.minimumWorld.z || node.position.z - radius >= bounds.maximumWorld.z ||
            node.position.y + 2.5 <= bounds.minimumWorld.y || node.position.y >= bounds.maximumWorld.y;
        }),
        feetY: Math.min(...node.getChildMeshes(false)
          .filter((mesh) => mesh.name.includes("-leg-"))
          .map((mesh) => {
            mesh.computeWorldMatrix(true);
            return mesh.getBoundingInfo().boundingBox.minimumWorld.y;
          })),
      })),
    saleTags: scene.meshes.filter(({ name }) => name.startsWith("npc-sale-")).map(({ name }) => name),
    gateY:scene.getMeshByName("cursed-portal-door")?.position.y,
    playerBarrierSolid:scene.getMeshByName("cursed-portal-player-barrier")?.checkCollisions??false,
    sealedRightPassage:(()=>{
      const wall=scene.getMeshByName("back-middle-wall");
      if(!wall?.checkCollisions)return false;
      wall.computeWorldMatrix(true);
      const bounds=wall.getBoundingInfo().boundingBox;
      return bounds.minimumWorld.x<=-2.75&&bounds.maximumWorld.x>=7.5&&
        bounds.minimumWorld.z<7&&bounds.maximumWorld.z>7;
    })(),
    hasSecondGate:scene.getMeshByName("level-6-barrier")!==null,
  };
}

/** Geometry regression against the ACTUAL Babylon scene, not a logical
 * can-build flag. Sweep the former two-sided seam and confirm one continuous
 * colliding mesh from x=-2.75 to the right wall x=7.5.
 */
export function inspectFormerRightExit(){
  const scene=currentTestScene()!;
  const wall=scene.getMeshByName("back-middle-wall");
  wall?.computeWorldMatrix(true);
  const bounds=wall?.getBoundingInfo().boundingBox;
  const seamXs=[2.74,2.75,2.76,2.78,3,4,5,5.22,5.25,5.26,6.5];
  const rays=seamXs.map(x=>{
    const ray=new Ray(new Vector3(x,1.7,5),new Vector3(0,0,1),4);
    const hit=scene.pickWithRay(ray,mesh=>mesh.name==="back-middle-wall"&&
      mesh.isEnabled()&&mesh.checkCollisions);
    return !!hit?.hit&&hit.pickedMesh?.name==="back-middle-wall"&&
      hit.distance>=1.7&&hit.distance<=2.4;
  });
  const leftRay=new Ray(new Vector3(-4,1.7,5),new Vector3(0,0,1),3);
  const actualPortal=scene.pickWithRay(leftRay,mesh=>
    mesh.name.startsWith("back-")||mesh.name.startsWith("sealed-right"));
  return {
    wallContinuous:!!wall?.checkCollisions&&!!bounds&&
      bounds.minimumWorld.x<=-2.75&&bounds.maximumWorld.x>=7.5&&
      bounds.minimumWorld.z<=6.8&&bounds.maximumWorld.z>=7.2,
    allRaysHitRock:rays.every(Boolean),
    oldPlugExists:!!scene.getMeshByName("sealed-right-passage-stone"),
    oldRightWallExists:!!scene.getMeshByName("back-right-wall"),
    actualPortalClear:!actualPortal?.hit,
    ghostEnabled:scene.getTransformNodeByName("blueprint-preview-root")?.isEnabled()??false,
  };
}
export function aimAtFormerRightExit():void{
  inspectPlayer({x:4,y:1.7,z:3.25});
  const scene=currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(new Vector3(4,1.7,7));
}

/** Called via Vite's module URL, avoiding bare-specifier imports from page.evaluate. */
export function inspectBossArena() {
  const scene = currentTestScene()!;
  const hero = scene.transformNodes.find(node => node.name.startsWith("arena-hero-"));
  const boss = scene.transformNodes.find(node => node.name === "arena-boss-troll");
  return {
    camera: {
      x: scene.activeCamera!.position.x,
      y: scene.activeCamera!.position.y,
      z: scene.activeCamera!.position.z,
    },
    boss: scene.transformNodes.some(node => node.name === "arena-boss-troll"),
    hero: scene.transformNodes.some(node => node.name.startsWith("arena-hero-")),
    lava: !!scene.getMeshByName("lethal-lava"),
    ring: !!scene.getMeshByName("lava-ring"),
    spikes: scene.meshes.filter(mesh => mesh.name.startsWith("cavern-stalagmite-")).length,
    heroPosition: hero ? { x: hero.position.x, z: hero.position.z } : null,
    bossPosition: boss ? { x: boss.position.x, z: boss.position.z } : null,
    // Local troll front is +Z. The dot product detects backwards intro
    // posing even before the combat motor has advanced its first frame.
    bossFacingHero: hero && boss
      ? (Math.sin(boss.rotation.y)*(hero.position.x-boss.position.x)+
        Math.cos(boss.rotation.y)*(hero.position.z-boss.position.z))/
        Math.max(0.0001,Math.hypot(hero.position.x-boss.position.x,
          hero.position.z-boss.position.z))
      : null,
    bossYaw: boss?.rotation.y,
    heroPhase: hero?.metadata?.combatPhase as string | undefined,
    heroArmRotation: scene.transformNodes.find(node => node.name === `${hero?.name}-arm-1`)?.rotation.z,
    heroSwordEnabled: scene.getMeshByName(`${hero?.name}-equipped-iron-sword`)?.isEnabled() ?? false,
    bossPhase: boss?.metadata?.combatPhase as string | undefined,
    heroDistanceTraveled: hero?.metadata?.distanceTraveled as number | undefined,
    dodgeCount: boss?.metadata?.dodgeCount as number | undefined,
    parryCount: boss?.metadata?.parryCount as number | undefined,
    missedHits: boss?.metadata?.missedHits as number | undefined,
    trollVisualId: boss?.metadata?.visualId as string | undefined,
    tripoStatus: boss?.metadata?.tripoStatus as string | undefined,
    tripoClip: boss?.metadata?.animationClip as string | undefined,
    tripoBoneCount: boss?.metadata?.tripoBoneCount as number | undefined,
    tripoClipCount: boss?.metadata?.tripoClipCount as number | undefined,
    tripoGripReady: boss?.metadata?.tripoGripReady as boolean | undefined,
    tripoGripAnchor: boss?.metadata?.tripoGripAnchor as string | undefined,
    heroGripAttached: hero?.metadata?.gripAttached as boolean | undefined,
    heroGripJoint: hero?.metadata?.gripJoint as string | null | undefined,
    heroGripTorsoError: hero?.metadata?.gripTorsoError as number | null | undefined,
    tripoFacingCorrectionRadians: boss?.metadata?.facingCorrectionRadians as number | undefined,
    tripoGaitDistance: boss?.metadata?.tripoGaitDistance as number | undefined,
    tripoWeaponMeshCount: scene.meshes.filter(mesh=>mesh.name.startsWith("tripo-maul-")).length,
    tripoWeaponMode: boss?.metadata?.weaponMode as string | undefined,
    tripoBlendWeight: boss?.metadata?.tripoBlendWeight as number | undefined,
    sculptStatus: boss?.metadata?.sculptStatus as string | undefined,
    sculptSourceUrl: boss?.metadata?.sculptSourceUrl as string | undefined,
    sculptedPartCount: boss?.getChildMeshes(false).filter(
      mesh=>mesh.metadata?.sculpted===true).length ?? 0,
    opaqueSculptPartCount: boss?.getChildMeshes(false).filter(
      mesh=>mesh.metadata?.sculpted===true &&
        mesh.hasVertexAlpha===false &&
        mesh.material?.transparencyMode===0 &&
        mesh.material?.forceDepthWrite===true).length ?? 0,
    scalpTuftCount: scene.meshes.filter(mesh=>mesh.name.startsWith("troll-scalp-tuft-")).length,
    jowlFurCount: scene.meshes.filter(mesh=>mesh.name.startsWith("troll-jowl-fur-")).length,
    apronVertexCount: scene.getMeshByName("troll-apron-panel-0")?.getTotalVertices()??0,
    roundedShoulderVertices: scene.getMeshByName("troll-shoulder-plate-1-0")?.getTotalVertices()??0,
    trollMeshCount: boss?.metadata?.geometryCount as number | undefined,
    trollPhase: boss?.metadata?.animationPhase as string | undefined,
    trollAnimationClock: boss?.metadata?.animationClock as number | undefined,
    trollHammerRotation: boss?.metadata?.hammerSwing as number | undefined,
    trollDeathProgress: boss?.metadata?.deathProgress as number | undefined,
    realTroll3d: scene.getMeshByName("troll-head")?.getTotalVertices()??0,
    realMaul3d: scene.getMeshByName("troll-maul-stone-core")?.getTotalVertices()??0,
    canisterCount: scene.meshes.filter(m=>m.name.startsWith("troll-canister-body-")).length,
    mineWalls: scene.meshes.filter(m=>m.name.startsWith("troll-cavern-wall-")).length,
    armRig: scene.getMeshByName("troll-upper-arm-1")?.position.asArray(),
    hammerSocket: scene.getTransformNodeByName("troll-rig-hammer")?.rotation.z,
    impactVisibility: scene.getMeshByName("troll-maul-impact-dust")?.visibility,
    impactDebrisCount: scene.meshes.filter(mesh=>
      mesh.name.startsWith("mauler-impact-debris-")).length,
    impactFlashIntensity: scene.lights.find(light=>
      light.name==="mauler-impact-flash")?.intensity ?? -1,
  };
}

/** Visual-only death pose probe inside a training-preview scene.
 * No GameStore or combat motor APIs are invoked or changed. */
export async function inspectCaveTrollDeathPose():Promise<{
  elapsed:number;fall:number;weapon:number;vertices:number;
}> {
  const scene=currentTestScene()!;
  const {createCaveTrollVisual}=await import("../src/game/caveTrollVisual.ts");
  const model=createCaveTrollVisual(scene);
  for(let i=0;i<22;i++)model.animate({
    phase:"dead",phaseAge:i*.10,slam:true,time:i*.1,
    moved:0,delta:.10,hp:0,maxHp:145,
  });
  const result={
    elapsed:model.root.metadata.animationClock as number,
    fall:model.root.metadata.deathProgress as number,
    weapon:model.root.metadata.hammerSwing as number,
    vertices:scene.getMeshByName("troll-head")?.getTotalVertices()??0,
  };
  model.root.dispose();
  return result;
}

/** Isolated rig regression: meters walked drive planted-to-lifted feet;
 * the real attack phase must sweep the heavy hammer overhead into the strike.
 * No game store, replay or combat motor is mutated. */
export async function inspectCaveTrollMotion():Promise<{
  gaitMeters:number;footMinimum:number;footMaximum:number;
  windup:number;strike:number;liftAtWindup:number;jawAtWindup:number;
  contactCompression:number;recoveredCompression:number;
}> {
  const scene=currentTestScene()!;
  const {createCaveTrollVisual}=await import("../src/game/caveTrollVisual.ts");
  const model=createCaveTrollVisual(scene);
  const foot=model.root.getChildMeshes(false)
    .find(mesh=>mesh.name==="troll-boulder-foot-1");
  if(!foot)throw Error("Cave Troll has no animated foot.");
  const sample:number[]=[];
  for(let i=0;i<40;i++){
    model.animate({phase:"chase",phaseAge:0,slam:false,time:i*.05,
      moved:.13,delta:.05,hp:145,maxHp:145});
    sample.push(foot.position.y);
  }
  const gaitMeters=model.root.metadata.gaitDistance as number;
  for(let i=0;i<16;i++)model.animate({phase:"windup",phaseAge:i*.09,
    slam:true,time:2+i*.09,moved:0,delta:.09,hp:145,maxHp:145});
  const windup=model.root.metadata.hammerSwing as number;
  const liftAtWindup=model.root.metadata.hammerLift as number;
  const jawAtWindup=model.root.metadata.jawOpen as number;
  for(let i=0;i<7;i++)model.animate({phase:"strike",phaseAge:i*.034,
    slam:true,time:4+i*.034,moved:0,delta:.034,hp:145,maxHp:145});
  const strike=model.root.metadata.hammerSwing as number;
  const contactCompression=model.root.metadata.impactCompression as number;
  model.animate({phase:"recover",phaseAge:.70,slam:true,time:4.8,
    moved:0,delta:.05,hp:145,maxHp:145});
  const recoveredCompression=model.root.metadata.impactCompression as number;
  model.root.dispose();
  return {gaitMeters,footMinimum:Math.min(...sample),
    footMaximum:Math.max(...sample),windup,strike,liftAtWindup,jawAtWindup,
    contactCompression,recoveredCompression};
}

/** Shared scene-agnostic visual identity inspection for browser tests. */
export function inspectHeroModels() {
  const scene = currentTestScene()!;
  return scene.transformNodes.filter(node =>
    node.name.startsWith("npc-adventurer-") ||
    node.name.startsWith("arena-hero-adventurer-")).filter(node =>
      node.metadata?.appearanceKey).map(node => {
      const sword = scene.getMeshByName(`${node.name}-equipped-iron-sword`);
      const vest = scene.getMeshByName(`${node.name}-equipped-leather-vest`);
      return {
        rootName: node.name,
        id: node.metadata.adventurerId as string,
        role: node.metadata.role as string,
        appearanceKey: node.metadata.appearanceKey as string,
        skinColor: node.metadata.skinColor as string,
        hairColor: node.metadata.hairColor as string,
        weapon: node.metadata.weapon as string | null,
        armor: node.metadata.armor as string | null,
        swordVisible: !!sword && sword.isEnabled() && sword.visibility > 0,
        vestVisible: !!vest && vest.isEnabled() && vest.visibility > 0,
      };
    });
}

/** Inspection of the isolated read-only Babylon dungeon-layout preview. */
export function inspectDungeonLayout() {
  const scene=currentTestScene()!;
  return {
    wallCount:scene.meshes.filter(m=>m.name.startsWith("dungeon-wall-")).length,
    floorCount:scene.meshes.filter(m=>m.name.startsWith("dungeon-corridor-tile-") ||
      m.name.startsWith("dungeon-room-tile-")).length,
    monsters:scene.meshes.filter(m=>m.name.startsWith("dungeon-monster-")).length,
    treasures:scene.meshes.filter(m=>m.name.startsWith("dungeon-treasure-")).length,
    traps:scene.meshes.filter(m=>m.name.startsWith("dungeon-trap-")).length,
    heroReference:scene.transformNodes.some(node=>node.name.startsWith("dungeon-reference-")),
    camera:{x:scene.activeCamera?.position.x??0,y:scene.activeCamera?.position.y??0,
      z:scene.activeCamera?.position.z??0},
    mapWidth:document.querySelector<HTMLCanvasElement>("#dungeon-minimap")?.width??0,
  };
}


/** Inspect actual scene props; absent/stale authored GLB is visible as a
 * failure, rather than being silently replaced by a flat dummy shape. */
export function inspectDungeonStairMarkers(){
  const scene=currentTestScene()!;
  return scene.meshes.filter(mesh=>mesh.metadata?.visualKind==="3d-stairway"&&
    mesh.name==="dungeon-"+mesh.metadata.kind+"-stair-"+
      mesh.metadata.dungeonStairwayId)
    .map(mesh=>({id:String(mesh.metadata.dungeonStairwayId),
      kind:String(mesh.metadata.kind),label:String(mesh.metadata.label),
      x:Number(mesh.metadata.gridX),z:Number(mesh.metadata.gridZ),
      destination:mesh.metadata.destinationFloor as number|null,
      steps:scene.meshes.filter(child=>child.name.startsWith(mesh.name+"-step-")).length,
    })).sort((a,b)=>a.id.localeCompare(b.id));
}

export function inspectDungeonFeatureProps(){
  const scene=currentTestScene()!;
  const withPrefix=(prefix:string)=>scene.meshes.filter(mesh=>
    mesh.name.startsWith(prefix));
  const roots=withPrefix("dungeon-monster-");
  return {
    chests:scene.meshes.filter(mesh=>
      mesh.metadata?.visualKind==="3d-wooden-chest").length,
    lids:withPrefix("chest-lid-").filter(mesh=>
      !mesh.name.startsWith("chest-lid-band-")).length,
    chestBands:withPrefix("chest-lid-band-").length,
    traps:scene.meshes.filter(mesh=>
      mesh.metadata?.visualKind==="3d-spike-pressure-plate").length,
    spikes:withPrefix("trap-spike-").length,
    ghoulMarkers:roots.length,
    ghoulModels:scene.meshes.filter(mesh=>
      mesh.metadata?.worldFloorGhoul===true).length,
    fallbackIcons:withPrefix("ghoul-fallback-")
      .filter(mesh=>mesh.isEnabled()).length,
    errors:roots.flatMap(mesh=>mesh.metadata?.assetError?[
      String(mesh.metadata.assetError)]:[]),
  };
}

/** Inspect actual Level 7 playback meshes without invoking any simulator. */
export function inspectDungeonPlayback() {
  const scene=currentTestScene()!;
  const hero=scene.transformNodes.find(node=>node.name.startsWith("dungeon-replay-")&&
    node.metadata?.replayOnly);
  return {
    replayHero:!!hero,
    heroId:hero?.metadata?.adventurerId as string|undefined,
    appearanceKey:hero?.metadata?.appearanceKey as string|undefined,
    weapon:hero?.metadata?.weapon as string|null|undefined,
    phase:hero?.metadata?.combatPhase as string|undefined,
    heroPosition:hero?{x:hero.position.x,z:hero.position.z}:null,
    hiddenTiles:scene.meshes.filter(mesh=>
      (mesh.name.startsWith("dungeon-wall-")||
       mesh.name.startsWith("dungeon-corridor-tile-")||
       mesh.name.startsWith("dungeon-room-tile-"))&&!mesh.isVisible).length,
    shownTiles:scene.meshes.filter(mesh=>
      (mesh.name.startsWith("dungeon-wall-")||
       mesh.name.startsWith("dungeon-corridor-tile-")||
       mesh.name.startsWith("dungeon-room-tile-"))&&mesh.isVisible).length,
    hiddenTorches:scene.meshes.filter(mesh=>
      (mesh.name.startsWith("dungeon-torch-")||
       mesh.metadata?.dungeonRoomArt===true)&&!mesh.isEnabled()).length,
    disabledTorchLights:scene.lights.filter(light=>
      light.name.startsWith("dungeon-torchlight-")&&!light.isEnabled()).length,
    combatEnemyVisible:scene.getMeshByName("dungeon-combat-creature")?.isEnabled()??false,
    abstractMarkers:scene.meshes.filter(mesh=>
      mesh.name==="dungeon-combat-marker"&&mesh.isEnabled()).length,
    combatRenderMeshes:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-enemy-")||
      mesh.name.startsWith("dungeon-combat-projectile-")).length,
    temporaryPartyCompanions:scene.transformNodes.filter(node=>
      node.name.startsWith("dungeon-companion-")&&
      typeof node.metadata?.adventurerId==="string").map(node=>({
        heroId:node.metadata?.adventurerId as string,
        visible:node.isEnabled(),
        x:node.position.x,z:node.position.z,
        phase:node.metadata?.combatPhase as string|undefined,
        weapon:node.metadata?.weapon as string|null|undefined,
        armor:node.metadata?.armor as string|null|undefined,
        temporaryParty:node.metadata?.temporaryParty===true,
      })),
    temporaryPartyRings:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-tp-ring-")&&mesh.isEnabled()).length,
    ghoulActors:scene.transformNodes.filter(node=>
      node.name.startsWith("dungeon-ghoul-")&&
      node.metadata?.visualId==="tripo-ghoul").map(node=>({
        actorId:node.metadata?.recordedActorId as string,
        visible:node.isEnabled(),status:node.metadata?.tripoStatus as string,
        geometryCount:node.metadata?.geometryCount as number|undefined,
        animationClip:node.metadata?.animationClip as string|null,
        boneCount:node.metadata?.tripoBoneCount as number|undefined,
        error:node.metadata?.tripoError as string|undefined,
      })),
    cryptRelics:scene.meshes.filter(mesh=>
      mesh.metadata?.dungeonRoomArt===true).length,
    ghoulFallbacks:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-enemy-")&&mesh.isEnabled()).length,
  };
}

/** Browser regression probe for fixtures and Shift movement. */
export function inspectShopPolish() {
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  return {
    speed:camera.speed,
    shelves:[scene.getMeshByName("shelf-1-back")?.getAbsolutePosition().x,
      scene.getMeshByName("shelf-2-back")?.getAbsolutePosition().x],
    torchFlames:[0,1,2].map(i=>{
      const light=scene.getLightByName("torch-"+i);
      const flame=scene.getMeshByName("torch-flame-"+i);
      const bracket=scene.getMeshByName("torch-bracket-"+i);
      return {light:!!light,flame:!!flame,bracket:!!bracket,
        x:flame?.position.x,z:flame?.position.z};
    }),
  };
}

/** Test-only world-matrix inspection of the persisted furniture transforms. */
/** Read a genuinely instantiated extra shelf from the Babylon scene. */
export function inspectAdditionalShelf(id:string){
  const scene=currentTestScene()!;
  const root=scene.getTransformNodeByName(id+"-root");
  const slots=scene.meshes.filter(mesh=>mesh.metadata?.kind==="shelf-slot"&&
    typeof mesh.metadata.slotId==="string"&&
    mesh.metadata.slotId.startsWith(id+"-slot-"));
  return {x:root?.position.x??null,slotCount:slots.length,
    allPickable:slots.every(mesh=>mesh.isPickable&&mesh.checkCollisions)};
}

/** Browser-friendly scene probe for Galvik's new sleeping room. */
export function inspectBedroom() {
  const scene=currentTestScene()!;
  const bed=scene.getMeshByName("galvik-bed");
  return {
    exists:!!bed,
    collides:bed?.checkCollisions??false,
    rearWall:!!scene.getMeshByName("bedroom-rear-left")&&!!scene.getMeshByName("bedroom-rear-right"),
    oldWall:!!scene.getMeshByName("front-middle-wall"),
  };
}

/** Dedicated structural and dressing probe. Decorative meshes must be inert. */
export function inspectBedroomAtmosphere() {
  const scene=currentTestScene()!;
  const pick=(name:string)=>scene.getMeshByName(name);
  const decor=scene.meshes.filter(mesh=>
    mesh.name.startsWith("bedroom-rock-rib-")||
    mesh.name.startsWith("bedroom-rear-rock-")||
    mesh.name.startsWith("bedroom-fallen-stone-")||
    mesh.name.startsWith("bedroom-flagstone-"));
  const bed=pick("galvik-bed");
  const candle=scene.getLightByName("galvik-bed-candle");
  const torch=scene.getLightByName("bedroom-door-torch-light");
  return {
    bed:{x:bed?.getAbsolutePosition().x,z:bed?.getAbsolutePosition().z,collides:bed?.checkCollisions,
      pickable:bed?.isPickable,kind:bed?.metadata?.kind},
    entryClear:!pick("front-middle-wall"),
    entrancePiers:["bedroom-door-left-pier","bedroom-door-right-pier"]
      .every(name=>pick(name)?.checkCollisions),
    wallSolid:["bedroom-left-wall","bedroom-right-wall","bedroom-rear-left","bedroom-rear-right","bedroom-secret-lintel"]
      .every(name=>pick(name)?.checkCollisions),
    decorCount:decor.length,
    overlappingFloorSlabs:decor.filter(mesh=>mesh.name.startsWith("bedroom-flagstone-")).length,
    decorInert:decor.every(mesh=>!mesh.checkCollisions&&!mesh.isPickable),
    furniture:["bedroom-desk","bedroom-account-book","bedroom-inkwell",
      "bed-chest-lid","bed-blanket-fold","bedroom-tally-board",
      "bedroom-debt-note","bed-candle-flame","bedroom-torch-flame"]
      .every(name=>!!pick(name)),
    practicalLighting:!!candle&&!!torch,
  };
}

/** Check material reuse on actual gameplay meshes without adding a production debug API. */
export function inspectDungeonSurfaces() {
  const scene=currentTestScene()!;
  const at=(name:string)=>scene.getMeshByName(name);
  const material=(name:string)=>at(name)?.material;
  const textured=(name:string)=>!!(material(name) &&
    "diffuseTexture" in material(name)! && (material(name) as {diffuseTexture?:{isReady():boolean}}).diffuseTexture?.isReady());
  const props=["stone-floor","stone-ceiling","left-wall","right-wall",
    "checkout-counter","counter-top",
    "bedroom-left-wall","bedroom-rear-left","bedroom-door-lintel",
    "bed-frame","bedroom-desk","bedroom-floor-skin"];
  return {
    floorUVMax:(()=>{
      const uv=at("stone-floor")?.getVerticesData("uv")??[];
      const normals=at("stone-floor")?.getVerticesData("normal")??[];
      const topU:number[]=[],topV:number[]=[];
      for(let i=0;i<normals.length/3;i++)if(normals[i*3+1]>.9){
        topU.push(uv[i*2]);topV.push(uv[i*2+1]);
      }
      return {u:Math.max(...topU),v:Math.max(...topV)};
    })(),
    textureCount:new Set(scene.textures.filter(t=>t.name.startsWith("dungeon-")&&t.name.endsWith("-diffuse")).map(t=>t.name)).size,
    surfaceCount:props.filter(textured).length,
    requestedCount:props.length,
    sharedWall:material("left-wall")===material("bedroom-left-wall"),
    sharedTimber:material("checkout-counter")===material("bed-frame"),
    sharedFloor:material("stone-floor")===material("bedroom-floor-skin"),
    bedroomWallUVSpan:(()=>{
      const uv=at("bedroom-left-wall")?.getVerticesData("uv")??[];
      return Math.max(...uv.filter((_,i)=>i%2===0))-Math.min(...uv.filter((_,i)=>i%2===0));
    })(),
    semanticShelf:(at("shelf-1-slot-1")?.metadata?.kind as string|undefined),
    hasPrebuiltShelf:scene.meshes.some(mesh=>/^shelf-\\d+-back$/.test(mesh.name)),
    solidWalls:["left-wall","right-wall","bedroom-left-wall"]
      .every(name=>at(name)?.checkCollisions),
    idleDecor:scene.meshes.filter(m=>m.name.startsWith("bedroom-flagstone-"))
      .every(m=>!m.checkCollisions&&!m.isPickable),
  };
}

/** Deterministic visual-only placement for the observed day-3 reversal jam. */
export function stageReturningNpcVisualsInsideShop():void {
  const scene=currentTestScene()!;
  for(const [id,x,z] of [
    ["adventurer-1",-0.6,1],["adventurer-2",-5,-0.37],
  ] as const){
    const node=scene.transformNodes.find(n=>n.metadata?.adventurerId===id);
    if(!node)throw new Error("Missing test NPC "+id);
    node.position.set(x,0,z);
  }
}

/** Aim at a real pickable rock face, not at an artificially injected UI hook. */
export function aimAtLevel5Rock(x:number,z:number):string {
  const scene=currentTestScene()!;
  const mesh=scene.meshes.find(mesh=>
    mesh.metadata?.level5MineCell?.x===x&&
    mesh.metadata?.level5MineCell?.z===z);
  if(!mesh)throw new Error(`No exposed mineable rock at ${x},${z}`);
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(x>0?5.65:-5.65,1.7,z);
  camera.setTarget(new Vector3(mesh.position.x,1.7,mesh.position.z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
  return mesh.name;
}

/** Read the visible mounted board's world transform after a reload. */
export function inspectMountedRosterBoardX():number|null {
  const board=currentTestScene()?.getMeshByName("adventurer-roster-board");
  if(!board)return null;
  board.computeWorldMatrix(true);
  return Math.round(board.getAbsolutePosition().x*100)/100;
}

/** Aim the contextual P editor from an actually mined cell toward the
 * next unmined rock wall. Never teleport the board or fake a wall surface.
 */
export function aimAtExcavatedBoardWall(nextX:number,z:number):string{
  const scene=currentTestScene()!;
  const face=scene.meshes.find(mesh=>
    mesh.metadata?.level5MineCell?.x===nextX&&
    mesh.metadata?.level5MineCell?.z===z&&
    Math.abs(mesh.position.x-(nextX-.5))<.05);
  if(!face)throw new Error("Missing exposed rock support "+nextX+","+z);
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(nextX-1.4,1.7,z);
  camera.setTarget(new Vector3(face.position.x,1.7,face.position.z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
  const picked=scene.pickWithRay(camera.getForwardRay(48),
    mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&
      surfaceFromMesh(mesh.name)==="rock-wall");
  if(picked?.pickedMesh!==face)
    throw new Error("Editor aimed at "+
      (picked?.pickedMesh?.name??"nothing")+" instead of "+face.name);
  return face.name;
}

/** Wall and floor observations from the rendered Babylon scene. */
export function inspectLevel5Rock(x:number,z:number) {
  const scene=currentTestScene()!;
  return {
    floor:!!scene.getMeshByName(`excavated-floor-${x},${z}`),
    clickableRock:scene.meshes.some(mesh=>
      mesh.metadata?.level5MineCell?.x===x&&
      mesh.metadata?.level5MineCell?.z===z),
    ceiling:!!scene.getMeshByName(`excavated-ceiling-${x},${z}`),
  };
}

/** Browser probe uses the rendered first-person meshes, not private game hooks. */
export function inspectGalvikBody(){
  const scene=currentTestScene()!;
  const mesh=scene.getMeshByName("galvik-grounded-body-skin");
  const body=scene.getTransformNodeByName("galvik-grounded-body");
  const bones=mesh?.skeleton?.bones??[];
  const joint=(part:string)=>bones.find(b=>b.name==="mixamorig:"+part)?.getTransformNode();
  const inverse=body?.computeWorldMatrix(true).clone().invert();
  const knee=(side:string)=>{
    const node=joint(side+"Leg");
    return inverse&&node?Vector3.TransformCoordinates(node.computeWorldMatrix(true).getTranslation(),inverse).z:null;
  };
  const grip=scene.getTransformNodeByName("galvik-grounded-body-grip-1");
  const rod=scene.getMeshByName("fishing-rod-visible-grip");
  let rodDistance=Infinity;
  if(grip&&rod){
    const p=Vector3.TransformCoordinates(grip.computeWorldMatrix(true).getTranslation(),
      rod.computeWorldMatrix(true).clone().invert());
    const axis=new Vector3(-.06,.06,.37),offset=p.subtract(new Vector3(.18,-.16,.02));
    rodDistance=offset.subtract(axis.scale(Math.min(1,Math.max(0,Vector3.Dot(offset,axis)/axis.lengthSquared())))).length();
  }
  return {
    hands:["Left","Right"].filter(s=>joint(s+"Hand")&&joint(s+"HandIndex3")).length,
    boots:["Left","Right"].filter(s=>joint(s+"Foot")).length,
    allUnpickable:!!mesh&&!mesh.isPickable&&!mesh.checkCollisions,
    pickaxeVisible:!!scene.getMeshByName("galvik-pick-handle")?.isEnabled(),
    bodyVisible:!!mesh?.isEnabled(),rodDistance,
    leftKnee:knee("Left"),rightKnee:knee("Right"),
    bodyHeight:body?.position.y??null,cameraHeight:scene.activeCamera?.position.y??null,
  };
}

/** Sample a known horizontal step within a single frame, even when the
 * software renderer takes longer than one stride between browser polls. */
export function sampleGalvikStep(){
  const scene=currentTestScene()!;
  return new Promise<ReturnType<typeof inspectGalvikBody>>(resolve=>{
    scene.activeCamera!.position.z+=.13;
    scene.onAfterRenderObservable.addOnce(()=>resolve(inspectGalvikBody()));
  });
}

/** E2E-only camera target inside the private room, aimed at real floor geometry. */
export function aimAtBedroomPlacement(x:number,z:number):void {
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(-0.8,1.7,-8.0);
  camera.setTarget(new Vector3(x,0.018,z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

export function inspectModularBedroom(){
  const scene=currentTestScene()!;
  const coords=(name:string)=>{
    const node=scene.getMeshByName(name);
    if(!node)throw Error("Missing bedroom mesh "+name);
    node.computeWorldMatrix(true);
    const p=node.getAbsolutePosition();
    return {x:p.x,z:p.z};
  };
  const root=scene.getTransformNodeByName("bedroom-module-candle");
  const light=scene.getLightByName("galvik-bed-candle");
  return {
    desk:coords("bedroom-desk"),
    book:coords("bedroom-account-book"),
    deskCollider:coords("bedroom-furniture-collider-desk"),
    chest:coords("galvik-bed-chest"),
    chestCollider:coords("bedroom-furniture-collider-chest"),
    candle:coords("bed-candle"),
    candleRoot:root?{x:root.position.x,z:root.position.z}:null,
    candleLightParent:light?.parent?.name??null,
  };
}

/** Drive the real FPS crosshair rather than synthesizing UI clicks. */
export function aimAtMainShopWall(x:number,z:number):void{
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(x,1.7,z+2.5);
  camera.setTarget(new Vector3(x,1.65,z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}
export function aimAtRelocatedRosterBoard():void{
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const mesh=scene.getMeshByName("adventurer-roster-board")!;
  mesh.computeWorldMatrix(true);
  const pos=mesh.getAbsolutePosition();
  camera.position.set(pos.x,1.7,pos.z+2.5);
  camera.setTarget(pos);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}
export function inspectMovedBedAndBoard(){
  const scene=currentTestScene()!;
  const at=(name:string)=>{
    const mesh=scene.getMeshByName(name)!;
    mesh.computeWorldMatrix(true);
    const pos=mesh.getAbsolutePosition();
    return {x:pos.x,z:pos.z,parent:mesh.parent?.name??null};
  };
  return {
    mattress:at("galvik-bed"),frame:at("bed-frame"),
    pillow:at("bed-pillow"),roster:at("adventurer-roster-board"),
    rosterFrame:at("roster-frame-right"),
  };
}

/** The same material and pickability invariant used by the FPS blueprint. */
export function inspectMinedFloorSurface(cell:string){
  const scene=currentTestScene()!;
  const floor=scene.getMeshByName("excavated-floor-"+cell);
  const original=scene.getMeshByName("stone-floor");
  return {
    pickable:floor?.isPickable===true,
    sameMaterial:!!floor&&floor.material===original?.material,
    kind:floor?.name.startsWith("excavated-floor-")?"floor":null,
  };
}

/** U must not alter the original full-wall meshes until this side is mined. */
export function inspectMiningWallVisuals(){
  const scene=currentTestScene()!;
  const left=scene.getMeshByName("left-wall");
  const right=scene.getMeshByName("right-wall");
  const targets=scene.meshes.filter(m=>m.metadata?.level5MineCell);
  const slice=scene.meshes.find(m=>m.name.startsWith("excavation-rock-face-")&&
    Math.abs(m.position.x-7.5)<.01&&m.visibility>=1);
  const uv=slice?.getVerticesData("uv")??[];
  const normals=slice?.getVerticesData("normal")??[];
  const u:number[]=[];
  for(let i=0;i<normals.length/3;i++)
    if(normals[i*3]<-.9)u.push(uv[i*2]);
  return {
    leftVisible:left?.isEnabled()??false,
    rightVisible:right?.isEnabled()??false,
    leftMaterial:left?.material?.name??null,
    rightMaterial:right?.material?.name??null,
    transparentPickTargets:targets.filter(m=>m.visibility<.001&&m.isPickable).length,
    uvSpan:u.length?Math.max(...u)-Math.min(...u):null,
  };
}
/** Mesh identity is stable for unchanged excavated floor while a second
 * nearby rock cell is removed. Rebuilding the entire cave breaks this. */
export function level5MeshIdentity(name:string):number|null {
  return currentTestScene()?.getMeshByName(name)?.uniqueId??null;
}

export function aimAtExcavatedBlueprintFloor(x:number,z:number):string{
  const scene=currentTestScene()!;
  const name=`excavated-floor-${Math.floor(x+.5)},${Math.floor(z+.5)}`;
  const floor=scene.getMeshByName(name);
  if(!floor||!floor.isPickable)throw new Error("Mined floor cannot be targeted");
  const camera=scene.activeCamera as UniversalCamera;
  // Stay in the original cave and look straight down an excavated wing.
  // A fully mined passage keeps the ray physically clear while extending
  // >16m beyond the initial editor's reach (x=-4.8 to x=13).
  // Keep the camera clear of the two original wall-mounted shelves.
  camera.position.set(x>0?-4.8:4.8,1.7,z);
  camera.setTarget(new Vector3(x,0,z));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
  const visible=scene.pickWithRay(camera.getForwardRay(48),
    mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&
      surfaceFromMesh(mesh.name)!==null);
  const hitName=visible?.pickedMesh?.name??"none";
  if(hitName!==name)
    throw new Error("Blueprint ray selected "+hitName+
      " instead of "+name+" from original showroom. Right wall enabled="+
      String(scene.getMeshByName("right-wall")?.isEnabled()));
  return name;
}

/** Point the real FPS ray at a standard front-wall segment for wall decor. */
export function aimAtPortraitWall(x=4.25):string{
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(x,1.7,-4.6);
  camera.setTarget(new Vector3(x,2.15,-6.8));
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
  const hit=scene.pickWithRay(camera.getForwardRay(48),
    mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&
      surfaceFromMesh(mesh.name)==="front-wall");
  return hit?.pickedMesh?.name??"no-wall";
}

/** Target the real portrait canvas so contextual P uses ray picking. */
export function aimAtWallPortrait():void{
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const canvas=scene.getMeshByName("galvik-portrait-canvas");
  if(!canvas||!canvas.isEnabled())throw new Error("Portrait not hanging");
  const target=canvas.getAbsolutePosition();
  camera.position.set(target.x,1.7,target.z+2);
  camera.setTarget(target);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}
export function inspectWallPortrait(){
  const scene=currentTestScene()!;
  const root=scene.getTransformNodeByName("galvik-portrait-root");
  const plane=scene.getMeshByName("galvik-portrait-canvas");
  return {enabled:!!root?.isEnabled(),
    x:root?.position.x??null,z:root?.position.z??null,
    textured:plane?.material instanceof StandardMaterial&&
      !!plane.material.diffuseTexture?.isReady()};
}

/** Non-interactive 3D stock meshes must exist for every catalog item. */
export async function inspectPhysicalStockMeshes() {
  const {SHELF_GOODS}=await import("../src/game/economy.ts");
  const {getShopStockTemplates}=await import("../src/game/shopStockAssets.ts");
  const scene=currentTestScene()!;
  const templates=await getShopStockTemplates(scene);
  return SHELF_GOODS.map(item=>{
    const model=templates.get(item.id)!;
    const data={
      itemId:item.id,
      sourceUrl:model.metadata?.sourceUrl as string | undefined,
      vertices:model.getTotalVertices(),
      triangles:model.getTotalIndices()/3,
      pickable:model.isPickable,
      collisions:model.checkCollisions,
      hasVertexPaint:!!model.getVerticesData("color")?.length,
      size:model.getBoundingInfo().boundingBox.extendSize.asArray(),
    };
    return data;
  });
}

/** Wait for every displayable stock GLB and Shop's pending refresh. */
export async function waitForShopStockAssets(){
  const scene=currentTestScene()!;
  const {getShopStockTemplates}=await import("../src/game/shopStockAssets.ts");
  await getShopStockTemplates(scene);
  // Shop registered its refresh callback before the browser test did.
  await Promise.resolve();
}

/** Observe the actual rendered shelf inventory, not only a template factory.
 * This must agree with saved slot quantities. */
export function inspectRenderedShopStock(shelfId="shelf-1"){
  const scene=currentTestScene()!;
  return [1,2,3,4].map(index=>{
    const slotId=shelfId+"-slot-"+index;
    const pad=scene.getMeshByName(slotId);
    const units=scene.meshes.filter(mesh=>
      mesh.name.startsWith(slotId+"-item-")&&
      /^\d+$/.test(mesh.name.slice((slotId+"-item-").length)));
    return {slotId,padPresent:!!pad,
      padPickable:pad?.isPickable??false,
      padCollision:pad?.checkCollisions??false,
      units:units.length,
      modelVertices:units.map(mesh=>mesh.getTotalVertices()),
      sourceUrls:units.map(mesh=>mesh.metadata?.sourceUrl as string|undefined),
      modelsPickable:units.some(mesh=>mesh.isPickable),
      modelsCollision:units.some(mesh=>mesh.checkCollisions),
      modelsColor:units.every(mesh=>!!mesh.getVerticesData("color")?.length)};
  });
}

/** Inspect the opted-in spectator scene, never the active campaign. */
export function inspectArenaDressing(){
  const scene=currentTestScene()!;
  const floor=scene.getMeshByName("live-fight-arena-floor")!;
  const mat=floor.material as StandardMaterial;
  const lava=scene.getMeshByName("group-troll-lethal-lava");
  const staged=scene.meshes.filter(m=>m===floor||m===lava||
    m.name.startsWith("crypt-")||m.name.startsWith("foundry-")||
    m.name.startsWith("arena-contact")||m.name.startsWith("troll-cavern-wall-"));
  return {
    textured:!!mat.diffuseTexture&&!!mat.bumpTexture,
    rockTextures:scene.textures.filter(t=>t.name.startsWith("arena-rock-")).map(t=>t.name),
    interactive:staged.filter(m=>m.isPickable||m.checkCollisions).map(m=>m.name),
    radius:lava?floor.getBoundingInfo().boundingBox.extendSize.x:null,
    floorX:floor.position.x,floorZ:floor.position.z,
    magma:(lava?.material as StandardMaterial|undefined)?.diffuseTexture?.name==="arena-magma",
    inlaid:!!scene.getMeshByName("arena-compass"),
  };
}

/** A second angle for art review, after the untouched opening view. */
export function frameArenaDetail(){
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const {cx,cz,trollStage}=scene.metadata;
  if(trollStage)camera.position.set(6.6,4.2,-9.6);
  else camera.position.set(cx-3.1,3.8,cz-7.7);
  camera.setTarget(new Vector3(cx,trollStage?2.45:1.75,cz));
}

/** PR #218: the LIVE map is an abstract signal, while a NEW distinct
 * Babylon scene is only allocated for an explicitly requested arena.
 * Read-only inspection. Never advances combat or mutates the campaign.
 */
export function inspectLiveCombatPresentation(){
  const scene=currentTestScene();
  if(!scene)throw Error("Missing active spectator Babylon scene");
  const isArena=!!scene.getMeshByName("live-fight-arena-floor");
  return {
    isArena,
    sceneCount:scene.getEngine().scenes.length,
    battleMarkers:scene.meshes.filter(mesh=>
      mesh.name==="dungeon-combat-marker").length,
    encounterDioramas:scene.meshes.filter(mesh=>
      mesh.metadata?.combatDiorama===true&&mesh.name==="dungeon-combat-marker"&&mesh.isEnabled()).map(mesh=>({
        fightId:mesh.metadata.fightId,entrants:mesh.metadata.entrants,
        pickable:mesh.isPickable,collisions:mesh.checkCollisions,
        x:mesh.position.x,z:mesh.position.z,
        actors:mesh.getChildTransformNodes().filter(node=>typeof node.metadata?.dioramaActorId==="string"&&node.metadata?.combatSimulated===false)
          .map(node=>({id:node.metadata.dioramaActorId,hp:node.metadata.hp,team:node.metadata.team}))
          .sort((a,b)=>a.id.localeCompare(b.id)),
      })),
    encounterEmblems:scene.meshes.filter(mesh=>
      mesh.metadata?.encounterEmblem===true&&mesh.isEnabled()).map(mesh=>({
        fightId:mesh.metadata.fightId,entrants:mesh.metadata.entrants,
        boss:mesh.metadata.boss,iconReady:mesh.metadata.iconReady,
        transparent:mesh.material instanceof StandardMaterial&&
          mesh.material.diffuseTexture?.hasAlpha===true&&
          mesh.material.useAlphaFromDiffuseTexture,
        pickable:mesh.isPickable,collisions:mesh.checkCollisions,
        x:mesh.position.x,z:mesh.position.z,
      })),
    liveMapMonsterMeshes:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-live-fallback-")).length,
    liveMapProjectiles:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-live-projectile-")).length,
    liveMapGhouls:scene.transformNodes.filter(node=>
      node.name.startsWith("dungeon-ghoul-")).length,
    arenaHeroes:scene.transformNodes.filter(node=>
      typeof node.metadata?.actorId==="string"&&
      node.name==="live-fight-hero-"+node.metadata.actorId).length,
    // Count recorded monster IDENTITIES, never nested GLB parts,
    // and never the removed placeholder spheres. One actor = one model root.
    arenaMonsters:scene.transformNodes.filter(node=>{
      // The imported rig has many transform nodes, but EXACTLY ONE
      // authoritative root matches the recorded fighter identity.
      const actorId=node.metadata?.recordedActorId;
      return (typeof actorId==="string"&&
        node.name==="dungeon-ghoul-"+actorId)||
        (node.name==="arena-boss-troll"&&
          typeof node.metadata?.actorId==="string");
    }).length,
    legacyMonsterPlaceholders:scene.meshes.filter(mesh=>
      mesh.name.startsWith("live-fight-monster-")).length,
    // The same authored attack effects as the Level-6 reference must be
    // instantiated only in an explicitly observed boss combat scene.
    trollImpactDustCount:scene.meshes.filter(mesh=>
      mesh.name.endsWith("-impact-dust")&&
      mesh.name.startsWith("group-")).length,
    trollDebrisCount:scene.meshes.filter(mesh=>
      mesh.name.startsWith("group-")&&mesh.name.includes("-debris-")).length,
    trollWarningSectorCount:scene.meshes.filter(mesh=>
      mesh.name.startsWith("group-")&&
      (mesh.name.endsWith("-smash-warning")||
       mesh.name.endsWith("-slam-warning"))).length,
    trollImpactFlashCount:scene.lights.filter(light=>
      light.name.startsWith("group-")&&
      light.name.endsWith("-impact-flash")).length,
    spectatorCamera:scene.activeCamera?.name??"none",
    cryptSetpieces:scene.meshes.filter(mesh=>
      mesh.name.startsWith("crypt-")).length,
    activeArenaLights:scene.lights.filter(light=>light.isEnabled()).length,
    worldHudBarCount:document.querySelectorAll(
      "#group-combat-world-hud .arena-actor-plate").length,
    bossStageCamera:scene.activeCamera?.name==="boss-spectator-camera",
  };
}


/** #224 opt-in full-floor inspector. Never reads or affects the GameStore. */
export function inspectFloorFocus(){
  const marks=currentTestScene()?.meshes.filter(m=>m.name==="live-inspection-corners"&&m.isEnabled())??[];
  return {count:marks.length,pickable:marks.some(m=>m.isPickable)};
}

export function inspectLiveDungeonFloor(){
  const scene=currentTestScene()!;
  return {
    heroes:scene.transformNodes.filter(node=>
      node.name.startsWith("dungeon-floor-")&&node.metadata?.liveFloorOnly===true)
      .map(node=>({
        id:node.metadata?.adventurerId as string,
        x:node.position.x,z:node.position.z,
        visible:node.isEnabled(),
        partyId:node.metadata?.floorPartyId as string|null,
        phase:node.metadata?.combatPhase as string|undefined,
      })),
    fightBeacons:scene.meshes.filter(mesh=>
      mesh.metadata?.abstractBattle===true&&mesh.isEnabled()).length,
    combatMonsterMeshes:scene.meshes.filter(mesh=>
      mesh.name.startsWith("dungeon-ghoul-")||
      mesh.name.startsWith("dungeon-enemy-")||
      mesh.name.startsWith("dungeon-combat-projectile-")).length,
  };
}


/** Real Babylon mesh and arrow positions from whichever LIVE observation is
 * active. Read-only: comparing the table with the fullscreen map cannot tick
 * the world, predict a hidden actor, or synthesize a monster path. */
export function inspectGhoulObservationMeshes(){
  const scene=currentTestScene();
  if(!scene)throw new Error("Babylon observation scene missing");
  const shop=!document.body.classList.contains("dungeon-active");
  // MeshBuilder.CreateBox creates a Mesh, not an entry in scene.transformNodes.
  const pins=shop?scene.meshes.filter(node=>
    node.name.startsWith("cellar-table-diorama-ghoul-anchor-")):
    scene.meshes.filter(mesh=>mesh.metadata?.spectatorFeatureKind==="monster"&&
      mesh.name.startsWith("dungeon-monster-"));
  const prefix=shop?"cellar-table-monster-next-":"dungeon-monster-next-";
  const hints=scene.meshes.filter(mesh=>mesh.name.startsWith(prefix));
  // The physical shop also contains a peaceful employee using the same rig.
  // Exclude only employee-owned assets, not unrelated duplicate dungeon rigs.
  const employeeRoots=scene.transformNodes.filter(node=>node.metadata?.employeeId);
  const employeeMeshes=employeeRoots.flatMap(root=>root.getChildMeshes());
  const employeeRigs=new Set(employeeMeshes.flatMap(mesh=>mesh.skeleton?[mesh.skeleton]:[]));
  const employeeTargets=new Set<unknown>([
    ...employeeRoots.flatMap(root=>[root,...root.getDescendants()]),
    ...Array.from(employeeRigs).flatMap(rig=>rig.bones),
  ]);
  return {
    observer:shop?"table":"live",
    authoredRigCount:scene.skeletons.filter(rig=>rig.bones.length===65&&!employeeRigs.has(rig)).length,
    authoredClips:scene.animationGroups.filter(group=>
      !group.targetedAnimations.some(animation=>employeeTargets.has(animation.target))&&
      (group.name==="idle_combat"||
      group.name.includes("A feral ghoul walks with a hunched back")))
      .map(group=>group.name),
    pins:pins.map(pin=>{
      const id=pin.name.slice(shop?
        "cellar-table-diorama-ghoul-anchor-".length:
        "dungeon-monster-".length);
      const idle=scene.getMeshByName((shop?
        "cellar-table-diorama-authored-ghoul-":"overview-ghoul-3d-")+id);
      const walk=scene.getMeshByName("overview-ghoul-walk-"+id);
      return {
        id,x:pin.position.x,z:pin.position.z,
        enabled:pin.isEnabled(),
        assetError:pin.metadata?.assetError as string|undefined,
        visualKind:pin.metadata?.visualKind as string|undefined,
        clip:pin.metadata?.animationClip as string|null|undefined,
        phase:pin.metadata?.animationPhase as string|null|undefined,
        heading:pin.metadata?.heading as number|null|undefined,
        idleModel:!!idle&&idle.isEnabled(),
        walkModel:!!walk&&walk.isEnabled(),
        sourceId:idle?.sourceMesh?.id??null,
        walkSourceId:walk?.sourceMesh?.id??null,
      };
    }).sort((a,b)=>a.id.localeCompare(b.id)),
    arrows:hints.map(mesh=>{
      const positions=mesh.getVerticesData("position")??[];
      return {
        id:mesh.name.slice(prefix.length),enabled:mesh.isEnabled(),
        rgb:(mesh as import("@babylonjs/core/Meshes/linesMesh").LinesMesh)
          .color?.toHexString()??null,
        length:positions.length>=6?Math.hypot(
          positions[3]-positions[0],positions[5]-positions[2]):null,
      };
    }).sort((a,b)=>a.id.localeCompare(b.id)),
  };
}

/** Browser-only physical canvas click location of a real rendered hero token. */
export function liveFloorHeroClickPoint(heroId:string):{x:number;y:number}{
  const scene=currentTestScene()!;
  const node=scene.getMeshByName("dungeon-floor-token-"+heroId);
  const camera=scene.activeCamera;
  if(!node||!camera||!node.isEnabled())throw new Error(
    "Selected floor hero has no visible pickable token");
  const engine=scene.getEngine();
  const viewport=camera.viewport.toGlobal(engine.getRenderWidth(),
    engine.getRenderHeight());
  const projected=Vector3.Project(node.getAbsolutePosition(),
    Matrix.Identity(),scene.getTransformMatrix(),viewport);
  const canvas=engine.getRenderingCanvas();
  if(!canvas)throw new Error("Missing Babylon rendering canvas");
  return {
    x:projected.x/engine.getRenderWidth()*canvas.clientWidth,
    y:projected.y/engine.getRenderHeight()*canvas.clientHeight,
  };
}


/** #226 read-only Babylon visibility audit, on the actual floor scene. */
export function inspectLiveFloorFog(){
  const scene=currentTestScene()!;
  const tiles=scene.meshes.filter(mesh=>
    /^dungeon-(wall|corridor|room)-\d+-\d+$/.test(mesh.name));
  const selected=scene.transformNodes.filter(node=>
    node.metadata?.liveFloorOnly===true&&node.isEnabled());
  return {
    tiles:tiles.length,
    hiddenTiles:tiles.filter(mesh=>!mesh.isVisible).length,
    dimTiles:tiles.filter(mesh=>mesh.isVisible&&mesh.visibility<.99).length,
    presentHeroes:selected.map(node=>node.metadata?.adventurerId as string),
    abstractFights:scene.meshes.filter(mesh=>
      mesh.metadata?.abstractBattle===true&&mesh.isEnabled()).length,
  };
}

/** Physical basement regression helpers: only orient the real shop camera. */
export function aimAtCellarPortrait():void {
  inspectPlayer({x:-.85,y:1.7,z:-11.55});
  const scene=currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(new Vector3(-.85,2.15,-12.02));
}
export function aimAtCellarStairs(x=-.85):void {
  // Begin BEFORE the rear wall: teleporting behind the seam hid the bug.
  inspectPlayer({x,y:1.7,z:-11.55});
  const scene=currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(new Vector3(x,.5,-21));
}
const cellarCollisions:string[]=[];
export function trackCellarCollisions():void{
  cellarCollisions.length=0;
  const camera=currentTestScene()!.activeCamera as UniversalCamera;
  camera.onCollide=mesh=>{if(cellarCollisions.length<50)cellarCollisions.push(mesh.name);};
}
export function inspectCellarCollisions():readonly string[]{
  return [...cellarCollisions];
}
export function inspectCellarGate() {
  const scene=currentTestScene()!;
  return {
    blocked:scene.getMeshByName("cellar-portrait-barrier")?.checkCollisions,
    ramp:scene.getMeshByName("cellar-stair-walkable-ramp")?.checkCollisions,
    cellarFloor:scene.getMeshByName("cellar-floor")?.checkCollisions,
    chest:!!scene.getMeshByName("cellar-chest-body"),
  };
}

/** Structural visual checks in the actual shop scene, not a second model. */
export function inspectCellarStairArt(){
  const scene=currentTestScene()!;
  const ramp=scene.getMeshByName("cellar-stair-walkable-ramp");
  const roof=scene.getMeshByName("cellar-stair-ceiling");
  const treads=scene.meshes.filter(m=>m.name.startsWith("cellar-stair-tread-"));
  return {rampHidden:ramp?.visibility===0,rampCollision:ramp?.checkCollisions===true,
    roof:!!roof&&roof.isEnabled()&&roof.visibility>0,roofCollision:roof?.checkCollisions===true,
    treads:treads.length,nonCollidingTreads:treads.every(m=>!m.checkCollisions&&m.visibility>0),
    brackets:scene.meshes.filter(m=>m.name.startsWith("cellar-stair-rail-bracket-")).length};
}

/** Pond visual and first-person entry probes for the actual shop scene. */
export function inspectFishingPond(){
  const scene=currentTestScene()!;
  const mesh=scene.getMeshByName("cellar-pond-water");
  return {exists:!!mesh,visible:!!mesh?.isEnabled(),pickable:!!mesh?.isPickable};
}
export function aimAtFishingPond():void{
  inspectPlayer({x:-6.25,y:-2.7,z:-27});
  const scene=currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(new Vector3(-8.4,-4.31,-27));
}

/** Stand by the actual cellar anvil, aimed through the REAL shop camera.
 * This does not open a menu or call GameStore. The production E ray must
 * hit the pickable physical forge mesh within three metres. */
export function aimAtCellarForge():void{
  const scene=currentTestScene();
  const anvil=scene?.getMeshByName("cellar-forge-anvil");
  const camera=scene?.activeCamera as UniversalCamera|undefined;
  if(!anvil||!camera)throw Error("Cellar forge or shop camera missing");
  const center=anvil.getAbsolutePosition();
  camera.position.set(center.x,center.y+.65,center.z+1.5);
  camera.setTarget(center);
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}
export function inspectCellarForge(){
  const scene=currentTestScene();
  const anvil=scene?.getMeshByName("cellar-forge-anvil");
  return {exists:!!anvil,pickable:anvil?.isPickable??false,
    collision:anvil?.checkCollisions??false,
    position:anvil?{x:anvil.position.x,y:anvil.position.y,z:anvil.position.z}:null,
    sameScene:anvil?.getScene()===scene,
    hasHearth:!!scene?.getMeshByName("cellar-forge-coal-bed"),
    hasTools:!!scene?.getMeshByName("cellar-forge-hammer-head"),
    flames:scene?.meshes.filter(m=>m.name.startsWith("cellar-forge-flame-")).length??0,
    cosmeticPickables:scene?.meshes.filter(m=>m.name.startsWith("cellar-forge-")&&
      m!==anvil&&m.isPickable).length??0};
}

export function aimUpCellarStairs():void{
  const scene=currentTestScene()!;
  (scene.activeCamera as UniversalCamera).setTarget(new Vector3(-.85,1.4,-10.2));
}

/** Read-only 3D fishing diagnostics; no scene mutation or fake catches. */
export function inspectFishingRod(){
  const scene=currentTestScene()!;
  const rod=scene.getMeshByName("fishing-rod-visible-shaft");
  const line=scene.getMeshByName("fishing-rod-visible-line");
  const bobber=scene.getMeshByName("fishing-water-bobber");
  return {
    rod:!!rod,rodVisible:!!rod?.isEnabled(),
    line:!!line,lineVisible:!!line?.isEnabled(),
    bobber:!!bobber,bobberVisible:!!bobber?.isEnabled(),
    sameScene:rod?.getScene()===scene&&line?.getScene()===scene,
  };
}

/** Real rendered catch probe; it reports scene geometry, not an awarded result. */
export function inspectFishingLanding(){
  const scene=currentTestScene()!;
  const root=scene.getTransformNodeByName("fishing-landed-fish");
  const body=scene.getMeshByName("fishing-landed-body");
  const hook=scene.getTransformNodeByName("fishing-landed-mouth-hook");
  const line=scene.getMeshByName("fishing-rod-visible-line");
  const vertices=line?.getVerticesData("position");
  const pos=hook?.getAbsolutePosition();
  const camera=scene.activeCamera!;
  const engine=scene.getEngine();
  const screen=root?Vector3.Project(root.position,Matrix.Identity(),scene.getTransformMatrix(),
    camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())):null;
  return {visible:!!body?.isEnabled(),phase:root?.metadata?.phase??null,
    height:root?root.position.y-(root.metadata?.waterY??root.position.y):0,
    onScreen:!!screen&&screen.z>=0&&screen.z<=1&&screen.x>0&&screen.y>0&&
      screen.x<engine.getRenderWidth()&&screen.y<engine.getRenderHeight(),
    lineAttached:!!pos&&!!vertices&&vertices.length>=12&&
      Vector3.Distance(pos,new Vector3(...[vertices[9],vertices[10],vertices[11]] as [number,number,number]))<.03,
    sameScene:body?.getScene()===scene};
}

/** Read-only hooks for verifying that the real fishing target drives the
 * hooked fish's world-space shadow and camera spring in Babylon. */
export function inspectHookedFishingFish(){
  const scene=currentTestScene()!;
  const node=scene.getTransformNodeByName("fishing-hooked-shadow-root");
  const body=scene.getMeshByName("fishing-hooked-shadow-body");
  const wake=scene.getMeshByName("fishing-hooked-wake");
  const metadata=node?.metadata as {
    fishPullX?:number;fishPullY?:number;
    worldPullX?:number;worldPullZ?:number;
    cameraYawTug?:number;cameraPitchTug?:number;
    lineTension?:number;
  }|undefined;
  return {
    exists:!!node,visible:!!body?.isEnabled(),
    wakeVisible:!!wake?.isEnabled(),
    position:{x:node?.position.x??null,z:node?.position.z??null},
    pull:{x:metadata?.fishPullX??null,y:metadata?.fishPullY??null},
    waterDirection:{x:metadata?.worldPullX??null,z:metadata?.worldPullZ??null},
    cameraTug:{yaw:metadata?.cameraYawTug??null,
      pitch:metadata?.cameraPitchTug??null},
    lineTension:metadata?.lineTension??null,
    bobber:{x:scene.getMeshByName("fishing-water-bobber")?.position.x??null,
      z:scene.getMeshByName("fishing-water-bobber")?.position.z??null},
    sameScene:node?.getScene()===scene,
  };
}

/** Read only the actual active Babylon map camera for LIVE inspector tests. */
export function inspectLiveFloorCameraFocus(){
  const camera=currentTestScene()!.activeCamera as UniversalCamera;
  if(!camera)throw new Error("No active LIVE dungeon camera");
  const target=camera.getTarget(),position=camera.position;
  return {target:{x:target.x,z:target.z},
    offset:{x:position.x-target.x,y:position.y-target.y,
      z:position.z-target.z}};
}


/** Real wall-top pixels in the visible shop screenshot: prevents the
 * material regression where 800+ counted walls render as a blank dark plane.
 * Thin-instance matrices are presentation geometry, not game-state guesses. */
export function galviksDioramaWallPixels(){
  const scene=currentTestScene();
  const camera=scene?.activeCamera;
  const canvas=scene?.getEngine().getRenderingCanvas();
  if(!scene||!camera||!canvas)throw Error("Shop camera required");
  const vp=camera.viewport.toGlobal(
    scene.getEngine().getRenderWidth(),scene.getEngine().getRenderHeight());
  const bbox=canvas.getBoundingClientRect();
  const points:{x:number;y:number}[]=[];
  for(const name of ["cellar-table-diorama-walls-a","cellar-table-diorama-walls-b"]){
    const mesh=scene.getMeshByName(name) as import("@babylonjs/core/Meshes/mesh").Mesh|null;
    if(!mesh)continue;
    mesh.computeWorldMatrix(true);
    const matrices=mesh.thinInstanceGetWorldMatrices();
    const stride=Math.max(1,Math.floor(matrices.length/40));
    for(let i=0;i<matrices.length;i+=stride){
      // The matrix already contains the elevation of this instance.
      const h=mesh.getBoundingInfo().boundingBox.extendSize.y;
      const world=Vector3.TransformCoordinates(new Vector3(0,h,0),
        matrices[i]!.multiply(mesh.getWorldMatrix()));
      const p=Vector3.Project(world,Matrix.Identity(),scene.getTransformMatrix(),vp);
      const x=Math.round(bbox.left+p.x*bbox.width/vp.width);
      const y=Math.round(bbox.top+p.y*bbox.height/vp.height);
      if(x>=0&&y>=0&&x<bbox.right&&y<bbox.bottom)
        points.push({x,y});
    }
  }
  return points;
}

/** Project five-by-five locations on the REAL local masonry surface into
 * screenshot pixels; this detects missing/invisible geometry, not RTT pixels. */
export function galviksDioramaScreenshotPoints(){
  const scene=currentTestScene();
  const diorama=scene?.getTransformNodeByName("cellar-table-diorama-root");
  const camera=scene?.activeCamera;
  if(!scene||!camera||!diorama?.isEnabled()||
    !scene.getMeshByName("cellar-table-diorama-base"))
    throw Error("Shop camera and loaded physical diorama required");
  const engine=scene.getEngine(),canvas=engine.getRenderingCanvas();
  if(!canvas)throw Error("Missing shop render canvas");
  const bbox=canvas.getBoundingClientRect();
  const width=engine.getRenderWidth(),height=engine.getRenderHeight();
  const vp=camera.viewport.toGlobal(width,height);
  diorama.computeWorldMatrix(true);
  const world=diorama.getWorldMatrix();
  const points:{x:number;y:number}[]=[];
  for(const z of [-.22,-.11,0,.11,.22])
    for(const x of [-.46,-.23,0,.23,.46]){
      const point=Vector3.TransformCoordinates(new Vector3(x,.927,z),world);
      const p=Vector3.Project(point,Matrix.Identity(),scene.getTransformMatrix(),vp);
      points.push({
        x:Math.round(bbox.left+p.x*bbox.width/width),
        y:Math.round(bbox.top+p.y*bbox.height/height),
      });
    }
  return points;
}

/** Sample the ACTUAL side-bank surface in the final shop screenshot.
 * Counting Babylon nodes alone missed the black/occluded tabletop gap. */
export function galviksDioramaBedrockPixels(){
  const scene=currentTestScene();
  const camera=scene?.activeCamera;
  const root=scene?.getTransformNodeByName("cellar-table-diorama-root");
  const canvas=scene?.getEngine().getRenderingCanvas();
  if(!scene||!camera||!root||!canvas)
    throw Error("Physical shop diorama and camera required");
  const {coreWidth,borderX,bankTop}=root.metadata??{};
  if(typeof coreWidth!=="number"||typeof borderX!=="number"||
    typeof bankTop!=="number"||borderX<=0)
    throw Error("Missing visible side-bedrock geometry");
  const engine=scene.getEngine();
  const width=engine.getRenderWidth(),height=engine.getRenderHeight();
  const vp=camera.viewport.toGlobal(width,height);
  const bbox=canvas.getBoundingClientRect();
  // The pilot's narrow plates sit below the wall crown. From the
  // front of the furniture only their staggered top stones are visible.
  // Project the actual outer course instead of the occluded plate.
  const tops=[0,1].flatMap(shade=>{
    const mesh=scene.getMeshByName("cellar-table-diorama-bedrock-facets-"+shade) as import("@babylonjs/core/Meshes/mesh").Mesh;
    const world=mesh.computeWorldMatrix(true);
    return mesh.thinInstanceGetWorldMatrices().map(matrix=>({
      local:matrix.getTranslation(),
      top:Vector3.TransformCoordinates(new Vector3(0,.5,0),matrix.multiply(world)),
    }));
  });
  const points:{x:number;y:number}[]=[];
  for(const side of [-1,1]){
    const course=tops.filter(t=>side*t.local.x>coreWidth/2+borderX*.5)
      .sort((a,b)=>a.local.z-b.local.z);
    if(course.length<5)throw Error("Missing outer stone course");
    for(let i=0;i<5;i++){
      const stone=course[Math.floor(course.length*(i+1)/6)];
      const p=Vector3.Project(stone.top,Matrix.Identity(),scene.getTransformMatrix(),vp);
      points.push({
        x:Math.floor(bbox.left+p.x*bbox.width/width),
        y:Math.floor(bbox.top+p.y*bbox.height/height),
      });
    }
  }
  return points;
}

/** E2E-only history of ACTUALLY RENDERED Ghoul phases, not snapshots taken
 * after the 1.2-second walk has already completed. The browser can be busy
 * with asset loading or CI scheduling and miss a transient poll entirely. */
let ghoulPhaseObserver:{
  scene:Scene;
  observer:import("@babylonjs/core/Misc/observable").Observer<Scene>;
  phases:{phase:string;clip:string;idle:boolean;walk:boolean;x:number;z:number}[];
}|null=null;

export function armGhoulObservationAnimationProbe(id:string):void{
  if(ghoulPhaseObserver){
    ghoulPhaseObserver.scene.onAfterRenderObservable.remove(
      ghoulPhaseObserver.observer);
    ghoulPhaseObserver=null;
  }
  const scene=currentTestScene();
  if(!scene)throw Error("Cannot sample a missing Babylon scene");
  const phases:{phase:string;clip:string;idle:boolean;walk:boolean;x:number;z:number}[]=[];
  const observer=scene.onAfterRenderObservable.add(()=>{
    const shop=!document.body.classList.contains("dungeon-active");
    const pin=scene.getMeshByName((shop?
      "cellar-table-diorama-ghoul-anchor-":"dungeon-monster-")+id);
    if(!pin)return;
    const idle=scene.getMeshByName((shop?
      "cellar-table-diorama-authored-ghoul-":"overview-ghoul-3d-")+id);
    const walk=scene.getMeshByName("overview-ghoul-walk-"+id);
    const pose={phase:String(pin.metadata?.animationPhase??"none"),
      clip:String(pin.metadata?.animationClip??"none"),
      idle:!!idle&&idle.isEnabled(),walk:!!walk&&walk.isEnabled(),
      x:pin.position.x,z:pin.position.z};
    const last=phases.at(-1);
    if(!last||last.phase!==pose.phase||last.walk!==pose.walk||
      last.idle!==pose.idle)phases.push(pose);
  });
  ghoulPhaseObserver={scene,observer,phases};
}
export function observedGhoulAnimationPhases(){
  return ghoulPhaseObserver?.phases??[];
}

/** Inspect the actual first-person mesh from a committed transfer, even once
 * its short motion has ended. The probe does not create or animate a model. */
export function inspectMerchantHeldStock(){
  const mesh=currentTestScene()?.getMeshByName("galvik-held-stock");
  return mesh?{itemId:mesh.metadata?.heldItemId,sourceUrl:mesh.metadata?.sourceUrl,
    vertices:mesh.getTotalVertices(),pickable:mesh.isPickable,
    collision:mesh.checkCollisions,enabled:mesh.isEnabled()}:null;
}

/** A room must sample the actual painted flagstone canvas, not a blank
 * cloned DynamicTexture. Inspect the actual live scene's material binding. */
export function dungeonRoomTextureProbe(){
  const scene=currentTestScene();
  const corridor=scene?.getMeshByName("dungeon-floor-template")?.material as StandardMaterial|undefined;
  const room=scene?.getMeshByName("dungeon-room-template")?.material as StandardMaterial|undefined;
  return {shared:!!corridor?.diffuseTexture&&room?.diffuseTexture===corridor.diffuseTexture,
    ready:!!room?.diffuseTexture?.isReady(),
    visibleRooms:scene?.meshes.filter(m=>m.name.startsWith("dungeon-room-tile-")&&m.isVisible&&m.isEnabled()).length??0};
}

export function inspectEmployee(){
  const root=currentTestScene()?.getTransformNodeByName("employee-tettel");
  return root?{ready:root.metadata?.tripoStatus==="ready",enabled:root.isEnabled(),
    x:root.position.x,y:root.position.y,z:root.position.z,peaceful:root.metadata?.peaceful===true,
    clip:root.metadata?.animationClip??null,progress:root.metadata?.animationProgress??null,
    status:root.metadata?.tripoStatus??null,error:root.metadata?.tripoError??null,
    visualId:root.metadata?.visualId??null,
    height:root.metadata?.visualHeight??null,
    boneCount:root.metadata?.tripoBoneCount??null,
    geometryCount:root.metadata?.geometryCount??null,
    task:root.metadata?.employeeTask??null}:null;
}

export function inspectShelfAssignmentNote(slotId:string){
  const note=currentTestScene()?.getMeshByName(slotId+"-assignment-note");
  return note?{itemId:note.metadata?.itemId,parent:note.parent?.name,
    pickable:note.isPickable,collisions:note.checkCollisions,
    enabled:note.isEnabled(),textureReady:note.material?.getActiveTextures().some(t=>t.isReady())??false}:null;
}

/** Pose only the real map camera for repeatable close-ups of generated rooms. */
export function frameChamber(theme:string,detail=false){
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const room=scene.meshes.find(m=>m.metadata?.dungeonRoomArt&&m.metadata.roomTheme===theme);
  if(!room)return false;
  const {x,z}=room.position;
  if(detail){
    const piers=room.getChildren().filter(n=>n.name.includes("-pier-"));
    const fixture=(piers.find(n=>n.name.endsWith("-pier-3"))??piers[0]) as TransformNode|undefined;
    if(!fixture)return false;
    const target=room.position.add(fixture.position.scale(.68));
    camera.position.copyFrom(target.add(new Vector3(9,9.5,-9.5)));
    camera.setTarget(target);
  }else{
    const distance=theme==="workshop"?24:17;
    camera.position.set(x+distance*.21,distance*.79,z-distance*.58);
    camera.setTarget(new Vector3(x,0,z));
  }
  return true;
}

/** Read the real colour buffer at the end of the next render. Only used
 * for explicitly requested motion previews. No test hooks in the game. */
export function chamberFrame(){
  const scene=currentTestScene()!;
  return new Promise<string>(resolve=>scene.onAfterRenderObservable.addOnce(()=>{
    resolve(scene.getEngine().getRenderingCanvas()!.toDataURL("image/jpeg",.92).split(",")[1]);
  }));
}

/** In the fixed 1360x765 crypt portrait, sample stone away from luminous
 * props and actors. A broken mist branch produced ~30% high contrast edges. */
export function cryptFloorContrast(){
  const scene=currentTestScene()!;
  return new Promise<number>(resolve=>scene.onAfterRenderObservable.addOnce(()=>{
    const source=scene.getEngine().getRenderingCanvas()!;
    const sample=document.createElement("canvas");
    sample.width=225;sample.height=170;
    const c=sample.getContext("2d")!;
    c.drawImage(source,365*source.width/1360,251*source.height/765,
      225*source.width/1360,170*source.height/765,0,0,225,170);
    const {data}=c.getImageData(0,0,225,170);
    let edges=0;
    for(let i=5;i<data.length;i+=4){
      if(Math.abs(data[i]-data[i-4])>42)edges++;
    }
    resolve(edges/(data.length/4));
  }));
}

export function visibleFloodTiles(){
  const mesh=currentTestScene()?.getMeshByName("flooded-halls-water");
  return mesh?.isEnabled()&&mesh.subMeshes?.[0]?.effect?.isReady()?mesh.getTotalIndices()/6:0;
}

export function inspectAtmosphere(){
  const scene=currentTestScene()!;
  const batches=scene.meshes.filter(m=>m.name==="chamber-atmosphere");
  const mesh=batches[0];
  return {count:batches.length,indices:mesh?.isEnabled()?mesh.getTotalIndices():0,
    ready:!!(mesh?.subMeshes?.[0]?.effect??mesh?.material?.getEffect())?.isReady(),
    passive:!!mesh&&!mesh.isPickable&&!mesh.checkCollisions,
    light:scene.lights.find(l=>l.name.startsWith("dungeon-torchlight-"))?.intensity};
}

export function inspectChamberLighting(){
  const scene=currentTestScene()!;
  const roots=scene.meshes.filter(m=>m.metadata?.dungeonRoomArt);
  const lights=scene.lights.filter(l=>l.name.startsWith("dungeon-torchlight-"));
  const inlays=roots.map(r=>r.getChildMeshes().find(m=>m.name.endsWith("-inlay")));
  return {
    themes:roots.map(r=>r.metadata.roomTheme),
    tiles:inlays.reduce((total,m)=>total+(m?.getTotalIndices()??0)/6,0),
    lit:lights.filter(l=>l.isEnabled()).length,
    scoped:lights.every(l=>l.includedOnlyMeshes.length>0&&l.includedOnlyMeshes.every(m=>
      m.isDescendantOf(roots.find(r=>"dungeon-torchlight-"+r.metadata.roomId===l.name)!))),
    visible:roots.filter(r=>r.isEnabled()).length,
    unpickable:roots.every(r=>r.getChildMeshes().every(m=>!m.isPickable&&!m.checkCollisions)),
  };
}

/** Compare actual room meshes in both observation scenes, not just plans. */
export function inspectDungeonRoomArt(){
  const scene=currentTestScene();
  return (scene?.meshes??[]).filter(m=>m.metadata?.dungeonRoomArt===true||m.metadata?.dungeonPassageArt===true).map(m=>({
    id:String(m.metadata.roomId),theme:String(m.metadata.roomTheme),
    x:m.position.x,z:m.position.z,
    props:m.getChildMeshes().map(p=>({name:p.name,x:p.position.x,y:p.position.y,z:p.position.z,
      pickable:p.isPickable,collides:p.checkCollisions})).sort((a,b)=>a.name.localeCompare(b.name)),
  })).sort((a,b)=>a.id.localeCompare(b.id));
}

/** Inspect the shared physical props, not a second representation. */
export function inspectDungeonSiteStates(){
  return (currentTestScene()?.meshes??[]).filter(m=>
    m.metadata?.spectatorFeatureKind==="treasure"||m.metadata?.spectatorFeatureKind==="trap")
    .map(root=>{
      const children=root.getChildMeshes();
      const id=String(root.metadata.spectatorFeatureId);
      return {id,kind:String(root.metadata.spectatorFeatureKind),
        enabled:root.isEnabled(),spent:root.metadata.siteSpent===true,
        hinge:children.find(m=>m.name==="chest-hinge-"+id)?.rotation.x??null,
        raisedSpikes:children.filter(m=>m.name.startsWith("trap-spike-"+id+"-")&&m.isEnabled()).length};
    }).sort((a,b)=>a.id.localeCompare(b.id));
}

/** Real scene rays, mirrored across all four excavated corner joins. */
export function inspectShopCornerRays():boolean[]{
  const scene=currentTestScene();
  if(!scene)return [];
  const hits:boolean[]=[];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    if(!scene.getMeshByName(`excavated-floor-${sx*8},${sz*7}`))return [];
    const origin=new Vector3(sx*8.5,1.7,sz*6.5);
    const target=new Vector3(sx*7,1.7,sz*7.625);
    const delta=target.subtract(origin);
    const hit=scene.pickWithRay(new Ray(origin,delta.normalizeToNew(),delta.length()),
      mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.checkCollisions&&
        (mesh.name.startsWith("excavation-rock-face-")||surfaceFromMesh(mesh.name)==="front-wall"||surfaceFromMesh(mesh.name)==="back-wall"));
    hits.push(!!hit?.hit);
  }
  return hits;
}

export function aimThroughBedroomWall():string{
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  camera.position.set(2,1.7,-9.5);
  camera.setTarget(new Vector3(5,1.7,-6.8));
  camera.cameraDirection.setAll(0);camera.cameraRotation.setAll(0);
  return scene.pickWithRay(camera.getForwardRay(48),isBlueprintRaySurface)?.pickedMesh?.name??"none";
}

/** Check actual painted pixels on the physical wall mesh's bound texture,
 * not the unrelated HTML roster dialog or a separate mock canvas. */
export async function inspectPhysicalBoardEquipment(
  rows:readonly {weapon:EquipmentSlotIcon;armor:EquipmentSlotIcon;xp:number}[],
){
  const scene=currentTestScene();
  const material=scene?.getMeshByName("adventurer-roster-board")?.material as StandardMaterial|undefined;
  const texture=material?.diffuseTexture as DynamicTexture|undefined;
  if(!texture?.isReady()||texture.name!=="roster-board-texture")return null;
  const ctx=texture.getContext() as CanvasRenderingContext2D;
  const scratch=document.createElement("canvas");scratch.width=scratch.height=42;
  const expected=scratch.getContext("2d")!;
  const pixel=(x:number,y:number)=>Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3).join(",");
  const results=[];
  for(const [i,row] of rows.entries()){
    const x=44+i%2*734,y=186+Math.floor(i/2)*141;
    const slots=[];
    for(const [id,left] of [[row.weapon,x+112],[row.armor,x+174]] as const){
      const image=await canvasEquipmentSlotIcon(id);
      if(!image){slots.push(false);continue;}
      expected.fillStyle="#182727";expected.fillRect(0,0,42,42);
      expected.drawImage(image,0,0,42,42);
      const a=ctx.getImageData(left+4,y+71,42,42).data;
      const b=expected.getImageData(0,0,42,42).data;
      // Chromium may rasterize SVG edges slightly differently on the GPU
      // board and the CPU scratch canvas. Compare the actual foreground,
      // not byte-identical antialiasing. A blank or wrong icon must fail.
      let error=0,blankError=0,foreground=0,matched=0;
      const background=[24,39,39];
      for(let offset=0;offset<b.length;offset+=4){
        let distance=0,blank=0;
        for(let c=0;c<3;c++){
          distance+=Math.abs(a[offset+c]-b[offset+c]);
          blank+=Math.abs(background[c]-b[offset+c]);
        }
        error+=distance;blankError+=blank;
        if(blank>45){foreground++;if(distance<=36)matched++;}
      }
      const ok=foreground>80&&matched/foreground>=.92&&error<blankError*.15;
      slots.push(ok);
      if(!ok)console.debug("Physical board icon mismatch",{
        id,row:i,foreground,matched,error,blankError,
      });
    }
    const filled=Math.floor(262*row.xp/100);
    const xpColor="143,170,217",trackColor="17,27,27";
    const xp=(filled===0||pixel(x+291+Math.max(0,filled-2),y+114)===xpColor)&&
      pixel(x+291+Math.min(261,filled+2),y+114)===trackColor;
    results.push({slots,xp,hp:pixel(x+300,y+82)==="131,198,162"});
  }
  return results;
}


/** Capture the actual painted furniture texture even if a pixel check fails. */
export function physicalAdventurerBoardTexture():string|null{
  const material=currentTestScene()?.getMeshByName("adventurer-roster-board")?.material as StandardMaterial|undefined;
  const texture=material?.diffuseTexture as DynamicTexture|undefined;
  if(!texture?.isReady()||texture.name!=="roster-board-texture")return null;
  const ctx=texture.getContext() as CanvasRenderingContext2D;
  return ctx.canvas.toDataURL("image/png");
}

/** Inspect the actual transient receipt texture, not a second renderer. */
export function inspectFloatingRewards(scene=currentTestScene()){
  if(!scene)return [];
  return scene.meshes.filter(mesh=>mesh.metadata?.kind==="world-reward").flatMap(mesh=>{
    const mat=mesh.material;
    if(!(mat instanceof StandardMaterial))return [];
    const texture=mat.diffuseTexture as DynamicTexture|null;
    if(!texture)return [];
    const ctx=texture.getContext() as unknown as CanvasRenderingContext2D;
    const {width,height}=texture.getSize();
    const corners=[[2,2],[width-3,2],[2,height-3],[width-3,height-3]].map(([x,y])=>ctx.getImageData(x,y,1,1).data[3]);
    return [{label:mesh.metadata.label as string,tokens:mesh.metadata.tokens,
      transparent:texture.hasAlpha&&mat.useAlphaFromDiffuseTexture,
      corners,pickable:mesh.isPickable,collisions:mesh.checkCollisions}];
  });
}

/** Review the furnished shop through its actual FPS camera. */
export function inspectShopDressing(){
  const scene=currentTestScene()!;
  const byName=(id:string)=>scene.getMeshByName(id);
  const parts=scene.meshes.filter(m=>/^merchant-(hall|till|desk|rack)-/.test(m.name));
  const owned=(prefix:string,parent:string)=>parts.some(m=>m.name.startsWith(prefix)&&m.parent?.name===parent);
  return {
    clock:!!byName("world-clock-model-0"),
    relief:scene.textures.filter(t=>/^dungeon-(stone|floor|wood)-relief$/.test(t.name)).length,
    inert:parts.every(m=>!m.isPickable&&!m.checkCollisions),
    till:owned("merchant-till-","cash-register")&&byName("cash-register")?.isPickable,
    desk:owned("merchant-desk-","checkout-counter"),
    shelf:owned("merchant-rack-","shelf-1-root"),
    numbers:[1,2,3,4].map(n=>byName("shelf-1-slot-"+n+"-number")?.isEnabled()),
  };
}

/** Identify surfaces that actually contribute pixels. A mesh can be enabled
 * and pickable even when its shader has failed. Compare two rendered frames
 * from the same paused view, restoring all visibility flags before returning. */
export async function visibleShopPixels(target:"hall"|"forge"|"table"){
  const scene=currentTestScene()!;
  const pattern={
    hall:/^(stone-floor|back-left-wall|back-middle-wall|stone-ceiling)$/,
    forge:/^cellar-forge-(base|plinth|anvil|firepit)/,
    table:/^cellar-table-diorama-(walls-|rooms|corridors)/,
  }[target];
  const surfaces=scene.meshes.filter(m=>pattern.test(m.name)&&m.isVisible&&m.isEnabled());
  const canvas=document.createElement("canvas");
  canvas.width=320;canvas.height=180;
  const context=canvas.getContext("2d")!;
  const frame=()=>new Promise<Uint8ClampedArray>((resolve,reject)=>{
    scene.onAfterRenderObservable.addOnce(()=>{
      try{
        context.drawImage(scene.getEngine().getRenderingCanvas()!,0,0,320,180);
        resolve(context.getImageData(0,0,320,180).data);
      }catch(error){reject(error);}
    });
  });
  const visible=await frame();
  try{
    for(const mesh of surfaces)mesh.isVisible=false;
    const hidden=await frame();
    let changed=0;
    for(let i=0;i<visible.length;i+=4){
      if(Math.abs(visible[i]-hidden[i])+Math.abs(visible[i+1]-hidden[i+1])+
        Math.abs(visible[i+2]-hidden[i+2])>20)changed++;
    }
    return changed;
  }finally{
    for(const mesh of surfaces)mesh.isVisible=true;
    await frame();
  }
}

export function inspectShopAngle(angle:"till"|"shelves"|"entrance"|"forge"){
  const scene=currentTestScene()!;
  const camera=scene.activeCamera as UniversalCamera;
  const register=scene.getMeshByName("cash-register")!;
  register.computeWorldMatrix(true);
  if(angle==="forge"){
    const anvil=scene.getMeshByName("cellar-forge-anvil")!;
    const center=anvil.getAbsolutePosition();
    camera.position.copyFrom(center.add(new Vector3(1.38,.71,-1.27)));
    camera.setTarget(center.add(new Vector3(0,-.067,-.25)));
  }else if(angle==="shelves"){
    camera.position.set(-3.65,1.52,-.72);
    camera.setTarget(new Vector3(-6.64,1.22,0));
  }else if(angle==="entrance"){
    camera.position.set(1.7,1.7,-4.76);
    camera.setTarget(new Vector3(-2,1.78,4.4));
  }else{
    camera.position.copyFrom(Vector3.TransformCoordinates(new Vector3(.43,.34,.86),register.getWorldMatrix()));
    camera.setTarget(register.getAbsolutePosition().add(new Vector3(0,-.076,0)));
  }
  camera.cameraDirection.setAll(0);
  camera.cameraRotation.setAll(0);
}

/** Actual rendered tile centers; UI tests still use real pointer events. */
export function terrainPointerTargets(){
  const scene=currentTestScene()!,engine=scene.getEngine(),camera=scene.activeCamera!;
  const canvas=engine.getRenderingCanvas()!,rect=canvas.getBoundingClientRect();
  const vp=camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight());
  const cells=scene.meshes.filter(m=>m.metadata?.terrainCell&&m.isEnabled()&&m.isVisible&&m.name.startsWith("dungeon-"));
  const open=new Set(cells.filter(m=>!m.name.startsWith("dungeon-wall")&&!m.name.startsWith("dungeon-seal")).map(m=>{const p=m.metadata.terrainCell;return p.x+":"+p.z;}));
  return cells.flatMap(m=>{
    const point=m.getAbsolutePosition().clone();
    if(m.name.startsWith("dungeon-wall-"))point.y=m.getBoundingInfo().boundingBox.maximumWorld.y+.01;
    const screen=Vector3.Project(point,Matrix.Identity(),scene.getTransformMatrix(),vp);
    const x=rect.left+screen.x/engine.getRenderWidth()*rect.width,y=rect.top+screen.y/engine.getRenderHeight()*rect.height;
    if(document.elementFromPoint(x,y)!==canvas)return [];
    const pick=scene.pick(x-rect.left,y-rect.top,v=>v.isEnabled()&&v.isVisible&&!!v.metadata?.terrainCell);
    if(pick?.pickedMesh!==m)return [];
    // Never spread terrainCell over screen coordinates. Grid x would replace
    // the browser-space x and send the real pointer to the far-left HUD.
    const {x:tileX,z:tileZ}=m.metadata.terrainCell as {x:number;z:number};
    const has=(dx:number,dz:number)=>open.has((tileX+dx)+":"+(tileZ+dz));
    return [{x,y,tileX,tileZ,name:m.name,opposite:has(-1,0)&&has(1,0)||has(0,-1)&&has(0,1)}];
  }).sort((a,b)=>Math.hypot(a.x-innerWidth/2,a.y-innerHeight/2)-Math.hypot(b.x-innerWidth/2,b.y-innerHeight/2));
}


/** Read actual Babylon light lists on the instance prototype, not a
 * hypothetical layout. Never changes the map, state or camera. */
export function inspectGalleryObserverLighting(){
  const scene=currentTestScene()!;
  const tiles=scene.meshes.filter(m=>m.isEnabled()&&m.isVisible&&m.metadata?.terrainCell&&
    (m.name.startsWith("dungeon-room-tile-")||m.name.startsWith("dungeon-corridor-tile-")));
  const sources=scene.lights.filter(l=>l.name.startsWith("gallery-source-light-")&&l.isEnabled());
  const byTile=tiles.map(m=>{
    const mesh=m as import("@babylonjs/core/Meshes/instancedMesh").InstancedMesh;
    const source=mesh.sourceMesh;
    const actual=sources.filter(l=>l.includedOnlyMeshes.includes(mesh)).map(l=>l.name);
    const prototype=source?sources.filter(l=>l.includedOnlyMeshes.includes(source)).map(l=>l.name):[];
    return {name:m.name,actual,prototype,batch:source?.name??null};
  });
  return {ambient:scene.lights.find(l=>l.name==="dungeon-ambient")?.intensity,
    sourceCount:sources.length,lit:byTile.filter(t=>t.actual.length).length,
    dark:byTile.filter(t=>!t.actual.length).length,
    sourceMismatch:byTile.filter(t=>t.actual.join()!==t.prototype.join()),
    batches:new Set(byTile.map(t=>t.batch)).size,tileCount:byTile.length,
    lanterns:scene.meshes.filter(m=>m.name.startsWith("gallery-lantern-crown-")&&m.isEnabled()).length};
}

/** Read the native mouse impulse before the frame-dependent inertia tail.
 * Software WebGL can have very different frame times either side of the door. */
export function turnAtThreshold(){
  const shop=currentTestScene()!;
  const player=shop.activeCamera as UniversalCamera;
  const before=player.cameraRotation.clone();
  shop.getEngine().getRenderingCanvas()!.dispatchEvent(new PointerEvent("pointermove",{
    bubbles:true,pointerType:"mouse",pointerId:1,isPrimary:true,button:-1,
    clientX:350,clientY:250,movementX:85,movementY:25,
  }));
  return {x:player.cameraRotation.x-before.x,y:player.cameraRotation.y-before.y,
    inertia:player.inertia,sensitivity:player.angularSensibility};
}

export function inspectThreshold(){
  const shop=currentTestScene()!;
  const walk=shop.getEngine().scenes.find(s=>s.activeCamera?.name==="cursed-walk");
  const player=shop.activeCamera as UniversalCamera;
  const view=(walk?.activeCamera??player) as UniversalCamera;
  return {yaw:view.rotation.y,pitch:view.rotation.x,fov:view.fov,playerYaw:player.rotation.y,playerPitch:player.rotation.x,
    playerZ:player.position.z,speed:player.speed,slide:shop.getTransformNodeByName("shop-threshold-leaf-1")?.position.x,
    walkZ:walk?.activeCamera?.position.z??null,walkX:walk?.activeCamera?.position.x??null,
    scenes:shop.getEngine().scenes.length};
}

/** Pose the same input camera that drives the walk, even with no pointer lock. */
export function poseThreshold(x:number,z:number,yaw=0,pitch=0){
  const shop=currentTestScene()!,player=shop.activeCamera as UniversalCamera;
  const walk=shop.getEngine().scenes.find(s=>s.activeCamera?.name==="cursed-walk")!;
  player.rotation.set(pitch,yaw,0);
  player.movement.resetPanVelocity();player.movement.resetRotationVelocity();
  walk.activeCamera!.position.set(x,1.7,z);
}

export function inspectPassages(){
  const shop=currentTestScene()!;
  const walk=shop.getEngine().scenes.find(s=>s.activeCamera?.name==="cursed-walk");
  return {
    active:shop.activeCamera?.name,
    eyes:shop.cameras.filter(c=>c.name.endsWith("-eye")).map(c=>c.name),
    windows:walk?.meshes.filter(m=>m.name.endsWith("-view")&&m.isEnabled()).map(m=>m.name)??[],
    secret:walk?.getMeshByName("RESIGNATION")?.isEnabled()??false,
    counters:walk?.meshes.filter(m=>m.name==="checkout-counter").length??0,
    targets:shop.textures.filter(t=>t.isRenderTarget&&t.name.endsWith("-shop")).length,
  };
}
