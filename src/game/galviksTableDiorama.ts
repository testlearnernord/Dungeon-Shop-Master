import {WORLD_TICK_SECONDS} from "./worldClock.ts";
import {createChamberAtmosphere} from "./chamberAtmosphere.ts";
import {galleryLightingPlan} from "./galleryLightingPlan.ts";
import {createTerrainBiomeRoomArt} from "./terrainBiomeArt.ts";
import {shadeWallCrown,createRoomStones,createGalleryLanterns} from "./dungeonMasonry.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Matrix,Vector3} from "@babylonjs/core/Maths/math.vector";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Material} from "@babylonjs/core/Materials/material";
import {ShaderMaterial} from "@babylonjs/core/Materials/shaderMaterial";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {LinesMesh} from "@babylonjs/core/Meshes/linesMesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import type {GameState} from "./gameState.ts";
import {tableDioramaFit,tableDioramaPosition,TABLE_DIORAMA_WELL,
  type TableDioramaFit} from "./tableDioramaGeometry.ts";
import {liveExpeditionLayout,dungeonShortestPath,
  type DungeonLayout,type DungeonPoint} from "./dungeonLayout.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import {createDungeonFeaturePalette,createReadableDungeonChest,
  createReadableDungeonTrap,setDungeonSiteSpent,createDungeonRemains} from "./dungeonFeatureProps.ts";
import {dungeonFloorStairways} from "./dungeonStairways.ts";
import {createDungeonStairwayProp} from "./dungeonStairProps.ts";
import {createDungeonRoomArt,createDungeonPassageArt} from "./ghoulCryptArt.ts";
import {dungeonRoomArtPlan,dungeonPassageArtPlan,dungeonRoomTileThemes,ROOM_THEMES,type DungeonRoomTheme} from "./dungeonRoomArtPlan.ts";
import {presentRemainsSearch} from "./heroRemainsPresentation.ts";
import {HqTableMiniatures,hqTableNear} from "./hqTableMiniatures.ts";
import type {HqHeroPresentationScene} from "./hqHeroPresentation.ts";
import {createHeroVisual,setHeroVisualEquipment,
  type HeroVisual} from "./heroVisual.ts";
import {GhoulMapInstances,type GhoulMapSite}
  from "./dungeonGhoulMapInstances.ts";
import {createGhoulMapIconMaterial} from "./dungeonGhoulMapIcon.ts";
import {selectLiveFloorSpectatorFrame,LIVE_SPECTATOR_FLOORS,
  type LiveFloorSpectatorFrame} from "./liveFloorSpectator.ts";
import {liveFloorFeatureIdentity,dungeonSiteDisplay} from "./liveFloorFeatureIdentity.ts";
import type {DungeonMonsterState} from "./dungeonMonsterWorld.ts";
import {isObservedMonsterStep,monsterObservationStepProgress}
  from "./monsterObservationMotion.ts";
import type {SpatialDungeonFloor} from "./spatialDungeonExploration.ts";
import {TABLE_OBSERVATION_LOCAL_YAW,dungeonTileWorldCenter}
  from "./dungeonObservationOrientation.ts";

function material(scene:Scene,id:string,color:Color3):StandardMaterial{
  const mat=new StandardMaterial("table-diorama-"+id,scene);
  // Unlit Babylon StandardMaterial requires actual emissive colour.
  // Diffuse-only with disableLighting made every 3D miniature mesh black.
  mat.diffuseColor=Color3.Black();
  mat.emissiveColor=color;
  mat.specularColor=Color3.Black();
  mat.disableLighting=true;
  mat.backFaceCulling=false;
  return mat;
}

type Figure={readonly visual:HeroVisual;readonly ring:Mesh};

/**
 * Visual-only miniature of the SAME LIVE floor. Meshes belong to the shop's
 * Babylon Scene, not to the spectator's Scene. No RenderTarget/second camera,
 * gameplay tick, combat AI, pathfinding or mutation of the GameStore.
 *
 * Static masonry is batched via thin instances. Dynamic figures are updated
 * from selectLiveFloorSpectatorFrame, which also feeds the full LIVE viewer.
 */
export class GalviksTableDiorama{
  readonly root:TransformNode;
  private readonly floorText:DynamicTexture;
  private readonly floorPlaque:Mesh;
  private readonly floorMat:ShaderMaterial;
  private readonly palette:{
    stoneA:StandardMaterial;stoneB:StandardMaterial;
    seal:StandardMaterial;
    corridor:StandardMaterial;
    platform:StandardMaterial;entrance:StandardMaterial;
  };
  private atmosphere?:ReturnType<typeof createChamberAtmosphere>;
  private gallery:ReturnType<typeof galleryLightingPlan>=new Map();
  private readonly roomPalette:ReadonlyMap<DungeonRoomTheme,StandardMaterial>;
  private floorRoot:TransformNode|null=null;
  private miniatureWorldRoot:TransformNode|null=null;
  private readonly featurePaint:ReturnType<typeof createDungeonFeaturePalette>;
  private readonly ghoulFallback:StandardMaterial;
  private ghoulMap:GhoulMapInstances|null=null;
  private floorArtMaterials:StandardMaterial[]=[];
  private actorRoot:TransformNode|null=null;
  private featureRoot:TransformNode|null=null;
  private readonly monsterAnchors=new Map<string,TransformNode>();
  /** Only presentation endpoints. Gameplay positions remain in the LIVE world. */
  private readonly priorMonsterTiles=new Map<string,Pick<DungeonMonsterState,
    "x"|"z"|"siteCycle"|"lastMoveTick">>();
  private readonly monsterTravel=new Map<string,{
    from:Vector3;to:Vector3;seconds:number;
  }>();
  private lastGhoulPresentationAt:number|null=null;
  private monsterObservedTick:number|null=null;
  private monsterObservedDay:number|null=null;
  private readonly monsterHints=new Map<string,{mesh:LinesMesh;signature:string}>();
  private heroes=new Map<string,Figure>();
  private readonly miniatures=new HqTableMiniatures();
  private miniatureNear=false;
  private activeFloor:SpatialDungeonFloor|null=null;
  private activeSeed:number|null=null;
  private activeGeometry="";
  private layout:DungeonLayout|null=null;
  private lastResolved="~";
  private lastUpdateAt=-Infinity;
  private modelReady=false;

  private readonly scene:Scene;

  constructor(scene:Scene,tableRoot:TransformNode){
    this.scene=scene;
    this.root=new TransformNode("cellar-table-diorama-root",scene);
    this.root.parent=tableRoot;
    // The table is approached from local +Z; the LIVE map is seen from -Z.
    // Align their observer frames independently of the movable table parent.
    this.root.rotation.y=TABLE_OBSERVATION_LOCAL_YAW;
    this.root.position.z=TABLE_DIORAMA_WELL.centerZ;
    this.root.setEnabled(false); // GLB must be loaded before placing geometry
    this.root.onDisposeObservable.addOnce(()=>this.miniatures.clear());
    // Use the viewer's colour AND relief maps on the actual 3D tiles.
    // Keep the miniature independent of moving shop lamps.
    const live=getDungeonSurfaces(scene);
    const scaledSurface=(name:string,source:StandardMaterial,tint:number)=>{
      const mat=new StandardMaterial("table-diorama-live-"+name,scene);
      mat.diffuseTexture=source.diffuseTexture;
      mat.bumpTexture=source.bumpTexture;
      mat.diffuseColor=source.diffuseColor.scale(tint);
      mat.specularColor=source.specularColor.scale(.5);
      mat.specularPower=source.specularPower;
      mat.emissiveColor=source===live.floor
        ?new Color3(.34,.32,.28):new Color3(.17,.17,.19);
      mat.maxSimultaneousLights=1;
      return mat;
    };
    this.palette={
      stoneA:scaledSurface("stone",live.stone,1),
      stoneB:scaledSurface("stone-accent",live.stone,1),
      seal:material(scene,"pilot-seal",new Color3(.91,.67,.40)),
      corridor:scaledSurface("flagstones",live.floor,1.08),
      platform:material(scene,"platform",new Color3(.11,.14,.15)),
      entrance:material(scene,"entrance",new Color3(.24,.96,.74)),
    };
    this.roomPalette=createRoomStones(scene,live.floor,"table-diorama-live-room-flagstones-");
    for(const mat of this.roomPalette.values()){
      mat.maxSimultaneousLights=1;
      mat.emissiveColor=mat.diffuseColor.scale(.23);
    }
    this.featurePaint=createDungeonFeaturePalette(scene);
    for(const mat of Object.values(this.featurePaint))
      mat.emissiveColor=mat.diffuseColor.scale(.26);
    this.ghoulFallback=createGhoulMapIconMaterial(scene);

    this.floorText=new DynamicTexture("cellar-table-floor-label-text",
      {width:512,height:128},scene,false);
    // Gold glyphs on a physically mounted sign. An explicit same-scene
    // shader makes the dynamic label readable independent of cellar lights.
    this.floorMat=new ShaderMaterial("table-diorama-floor-sign",scene,{
      vertexSource:`precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(void){
  // Correct the placard's mirrored U mapping while respecting the
  // DynamicTexture's already inverted V upload orientation.
  vUV=vec2(1.0-uv.x,uv.y);
  gl_Position=worldViewProjection*vec4(position,1.0);
}`,
      fragmentSource:`precision highp float;
varying vec2 vUV;
uniform sampler2D labelSampler;
void main(void){
  gl_FragColor=vec4(texture2D(labelSampler,vUV).rgb,1.0);
}`,
    },{attributes:["position","uv"],uniforms:["worldViewProjection"],
      samplers:["labelSampler"]});
    this.floorMat.backFaceCulling=false;
    this.floorMat.setTexture("labelSampler",this.floorText);
    const plaque=MeshBuilder.CreatePlane("cellar-table-floor-label",{
      width:.40,height:.085,
    },scene);
    // Sign belongs to the physical furniture, NOT the 180° rotated
    // observation root. Otherwise FLOOR 01 reads mirrored from Galvik. 
    plaque.parent=tableRoot;
    plaque.position.set(0,1.020,TABLE_DIORAMA_WELL.centerZ-.355);
    this.floorPlaque=plaque;
    plaque.isPickable=false;plaque.checkCollisions=false;
    plaque.material=this.floorMat;
    this.setFloorLabel(1);
  }

  setModelReady():void{
    this.modelReady=true;
    this.root.setEnabled(true);
  }

  setHqOwner(owner:HqHeroPresentationScene|undefined):void{this.miniatures.setOwner(owner);}
  suspendHq():void{
    if(!this.miniatureNear)return;
    this.miniatureNear=false;this.miniatures.clear();
    if(this.root.metadata)this.root.metadata.hqMiniatures=this.miniatures.snapshot();
  }
  /** The two threshold walks need any selected floor, including non-pilot maps. */
  get walkStage(){
    const {layout,root,miniatureWorldRoot:art,floorPlaque:label}=this;
    return layout&&art?{layout,root,art,label}:null;
  }
  /** The prologue lens lives in the same scene as the physical table. */
  get filmStage(){
    const layout=this.layout,root=this.miniatureWorldRoot;
    if(!layout||!root)return null;
    const room=layout.rooms.find(r=>r.id==="pilot-crypt");
    return room?{room,layout,root}:null;
  }
  update(selected:number,state:GameState,shopCamera:Vector3,filmTime?:number):void{
    if(!this.modelReady||!state.liveDungeon.enabled){this.suspendHq();return;}
    const table=state.cellarTable;
    // A fixed world-Y cutoff blocked real close-up observation from above
    // the furniture (including the E2E/Step-2 camera match pose). Only
    // reject cameras far above/below the PHYSICAL table, independently of
    // cellar depth, mounting height and future room adjustments.
    const tableY=this.root.getAbsolutePosition().y;
    const vertical=Math.abs(shopCamera.y-tableY),horizontal=Math.hypot(shopCamera.x-table.x,shopCamera.z-table.z);
    const near=hqTableNear(this.miniatureNear,horizontal,vertical);
    if(!near)this.suspendHq();else this.miniatureNear=true;
    if(vertical>3.5||horizontal>11)return;
    const floor=LIVE_SPECTATOR_FLOORS.includes(selected as SpatialDungeonFloor)
      ?selected as SpatialDungeonFloor:1;
    const ebb=floor===2&&state.galvik.ebbUntil>state.worldClock.tick;
    const luminous=floor===3&&state.galvik.lumenUntil>state.worldClock.tick;
    const world=state.dungeonWorlds.find(w=>w.floor===floor)?.world;
    const geometry=state.seed+":"+floor+":"+ebb+":"+luminous+":"+(world?.openedWalls??[]).join(",")+":"+(world?.terrain??[]).map(e=>e.cell+"="+e.value).join(",");
    if(this.activeFloor!==floor||this.activeSeed!==state.seed||this.activeGeometry!==geometry){
      this.activeGeometry=geometry;
      this.buildFloor(liveExpeditionLayout(state,floor),floor);
      this.activeSeed=state.seed;
      this.activeFloor=floor;
      this.lastResolved="~";
      this.lastUpdateAt=-Infinity;
    }
    this.atmosphere?.sample(filmTime??state.worldClock.tick*WORLD_TICK_SECONDS,null);
    if(filmTime!==undefined)return;
    const now=performance.now();
    // Smooth authored movement runs at render cadence. Expensive route/fog
    // projection remains throttled and never advances the world simulation.
    this.advanceGhoulPresentation(now);
    // Presentation-only throttle. World time and autonomous heroes never pause.
    if(now-this.lastUpdateAt<160)return;
    this.lastUpdateAt=now;
    const frame=selectLiveFloorSpectatorFrame(state,floor);
    if(!frame)return;
    this.syncActors(frame);
    // Rebuild only when actual feature entities appear/disappear or cycle;
    // never on an ordinary position update (which moves an existing mesh).
    const featureIdentity=liveFloorFeatureIdentity(frame);
    if(featureIdentity!==this.lastResolved){
      this.lastResolved=featureIdentity;
      this.syncFeatures(frame);
    }
    this.syncMonsters(frame);
    this.advanceGhoulPresentation(now);
  }

  private setFloorLabel(floor:number):void{
    this.floorText.drawText("FLOOR "+String(floor).padStart(2,"0"),
      null,88,"bold 66px Georgia","#e5bd78","#151714",true,true);
  }

  private tileInstances(
    name:string,layout:DungeonLayout,kind:(x:number,z:number,tile:string)=>boolean,
    size:{width:number;height:number;depth:number;y:number},
    mat:Material,
  ):void{
    const transforms:number[]=[],tints:number[]=[];
    for(let z=0;z<layout.height;z++){
      for(let x=0;x<layout.width;x++){
        if(!kind(x,z,layout.tiles[z*layout.width+x]!))continue;
        const pos=tableDioramaPosition(layout,{x,z});
        transforms.push(...Matrix.Translation(pos.x,size.y,pos.z).asArray());
        if(layout.gallery){
          // Reuse connected emitter reach, including warm light on the
          // adjacent wall. No unbounded point lights in the shop scene.
          const sources=this.gallery.get(z*layout.width+x)??[];
          const spill=sources.reduce((sum,id)=>sum+Math.max(0,1-Math.hypot(
            id%layout.width-x,Math.floor(id/layout.width)-z)/4.5),0);
          const glow=layout.gallery.luminous?1:Math.min(1,spill);
          tints.push(.24+glow*1.35,.32+glow*.84,.51+glow*.25,1);
        }
      }
    }
    if(!transforms.length)return;
    const mesh=MeshBuilder.CreateBox(name,{
      width:size.width,height:size.height,depth:size.depth,
    },this.scene);
    if(mat===this.palette.stoneA||mat===this.palette.stoneB)shadeWallCrown(mesh,layout.floor);
    if(tints.length)mesh.thinInstanceSetBuffer("color",new Float32Array(tints),4,true);
    mesh.parent=this.floorRoot;
    mesh.material=mat;
    mesh.isPickable=false;mesh.checkCollisions=false;
    mesh.thinInstanceSetBuffer("matrix",new Float32Array(transforms),16,true);
  }

  /** The LIVE map itself keeps near-square tiles. The extra width of the
   * real rectangular well becomes sculpted, fully textured bedrock at both
   * sides, not stretched corridors, black strips or a false dungeon level.
   * All meshes are presentation-only children disposed on floor rebuild.
   */
  private createBedrockBanks(fit:TableDioramaFit):number{
    const well=TABLE_DIORAMA_WELL;
    const plates:{name:string;x:number;z:number;width:number;depth:number}[]=[];
    if(fit.borderX>.001)for(const side of [-1,1])
      plates.push({
        name:"side-"+(side<0?"left":"right"),
        x:side*(fit.coreWidth/2+fit.borderX/2),z:0,
        width:fit.borderX,depth:well.depth,
      });
    if(fit.borderZ>.001)for(const side of [-1,1])
      plates.push({
        name:"end-"+(side<0?"rear":"front"),
        x:0,z:side*(fit.coreDepth/2+fit.borderZ/2),
        width:fit.coreWidth,depth:fit.borderZ,
      });

    // The actual GLB well has a deep black undertray. A thin floor slab was
    // BELOW its visually occluding lip and left conspicuous black bands.
    // Raised, solid bedrock escarpments instead reach up beside the masonry,
    // with real textured vertical cutaway faces all the way to the underlay.
    const bankBottom=well.baseY+.006;
    const bankTop=well.wallY+.017;
    for(const plate of plates){
      const mesh=MeshBuilder.CreateBox(
        "cellar-table-diorama-bedrock-"+plate.name,{
          width:plate.width+.002,depth:plate.depth+.002,
          height:bankTop-bankBottom,
        },this.scene);
      mesh.parent=this.floorRoot;
      mesh.position.set(plate.x,(bankTop+bankBottom)/2,plate.z);
      mesh.material=this.palette.stoneB;
      mesh.isPickable=false;mesh.checkCollisions=false;
    }

    // Art-directed terraces along the cutaway: two staggered stone courses
    // with bounded heights. Repeated facets are drawn with TWO thin-instance
    // batches, never hundreds of independently simulated scene objects.
    const facets:[number[],number[]]=[[],[]];
    const push=(x:number,z:number,w:number,d:number,h:number,shade:number)=>{
      const y=bankTop+h/2;
      facets[shade].push(...Matrix.Scaling(w,h,d).multiply(
        Matrix.Translation(x,y,z)).asArray());
    };
    if(fit.borderX>.001){
      const segments=Math.max(10,Math.ceil(well.depth/.035));
      const step=well.depth/segments;
      for(const side of [-1,1])for(let i=0;i<segments;i++){
        const z=-well.depth/2+(i+.5)*step;
        const wave=.5+.5*Math.sin(i*2.17+side*1.31);
        for(let lane=0;lane<2;lane++){
          const t=lane===0?.26:.73;
          const w=fit.borderX*(lane===0?.42:.38);
          const x=side*(fit.coreWidth/2+fit.borderX*t);
          const h=.012+wave*.024+(lane===1?.009:0);
          push(x,z,w,step*.90,h,(i+lane+(side===1?1:0))%2);
        }
      }
    }
    if(fit.borderZ>.001){
      const segments=Math.max(10,Math.ceil(well.width/.035));
      const step=fit.coreWidth/segments;
      for(const side of [-1,1])for(let i=0;i<segments;i++){
        const x=-fit.coreWidth/2+(i+.5)*step;
        const wave=.5+.5*Math.sin(i*2.17+side*1.31);
        for(let lane=0;lane<2;lane++){
          const t=lane===0?.26:.73;
          const d=fit.borderZ*(lane===0?.42:.38);
          const z=side*(fit.coreDepth/2+fit.borderZ*t);
          const h=.012+wave*.024+(lane===1?.009:0);
          push(x,z,step*.90,d,h,(i+lane+(side===1?1:0))%2);
        }
      }
    }
    for(let shade=0;shade<2;shade++){
      if(!facets[shade].length)continue;
      const mesh=MeshBuilder.CreateBox(
        "cellar-table-diorama-bedrock-facets-"+shade,{
          width:1,height:1,depth:1,
        },this.scene);
      mesh.parent=this.floorRoot;
      mesh.material=shade===0?this.palette.stoneA:this.palette.stoneB;
      mesh.isPickable=false;mesh.checkCollisions=false;
      mesh.thinInstanceSetBuffer("matrix",
        new Float32Array(facets[shade]),16,true);
    }
    return plates.length;
  }

  /** Same 2.5 m tile coordinate space as DungeonViewer, displayed at scale
   * inside the physical furniture. All authored props use this one adapter. */
  private worldPoint(p:DungeonPoint):Vector3{
    const map=this.layout!;
    const at=dungeonTileWorldCenter(map,p);
    return new Vector3(at.x,0,at.z);
  }

  private disposeFigure(figure:Figure):void{
    const ownedMaterials=new Set(figure.visual.root.getChildMeshes(false)
      .map(mesh=>mesh.material).filter(mat=>mat!==null));
    figure.visual.root.dispose();
    figure.ring.dispose();
    for(const mat of ownedMaterials)mat?.dispose();
  }

  private buildFloor(layout:DungeonLayout,floor:SpatialDungeonFloor):void{
    this.miniatures.clear();
    for(const figure of this.heroes.values())this.disposeFigure(figure);
    this.floorRoot?.dispose();
    this.miniatureWorldRoot?.dispose();
    for(const mat of this.floorArtMaterials)mat.dispose();
    this.floorArtMaterials=[];
    this.heroes.clear();
    this.priorMonsterTiles.clear();
    this.monsterTravel.clear();
    this.lastGhoulPresentationAt=null;
    this.monsterObservedTick=null;
    this.monsterObservedDay=null;
    this.layout=layout;
    this.gallery=galleryLightingPlan(layout);

    this.floorRoot=new TransformNode("cellar-table-diorama-floor-"+floor,this.scene);
    this.floorRoot.parent=this.root;
    this.miniatureWorldRoot=new TransformNode(
      "cellar-table-diorama-live-art-scale",this.scene);
    this.miniatureWorldRoot.parent=this.root;
    this.miniatureWorldRoot.position.y=TABLE_DIORAMA_WELL.floorY;
    // Same tile coordinates as the LIVE viewer; fit controls only the
    // physical art adapter, not saved topology or hero movement.
    const fit=tableDioramaFit(layout);
    const artScaleY=.034,roomThickness=artScaleY*.10;
    this.miniatureWorldRoot.scaling.set(
      fit.coreWidth/(layout.width*2.5),artScaleY,
      fit.coreDepth/(layout.height*2.5));

    this.actorRoot=new TransformNode("cellar-table-diorama-actors",this.scene);
    this.actorRoot.parent=this.miniatureWorldRoot;
    this.featureRoot=new TransformNode("cellar-table-diorama-features",this.scene);
    this.featureRoot.parent=this.miniatureWorldRoot;
    this.setFloorLabel(floor);
    this.root.metadata={floor,layoutWidth:layout.width,layoutHeight:layout.height,
      featureCount:0,actorCount:0,renderKind:"shared-live-dungeon-art",
      coreWidth:fit.coreWidth,coreDepth:fit.coreDepth,
      borderX:fit.borderX,borderZ:fit.borderZ,
      bankTop:TABLE_DIORAMA_WELL.wallY+.017,
      wellCoverage:(fit.coreWidth+2*fit.borderX)*
        (fit.coreDepth+2*fit.borderZ)/
        (TABLE_DIORAMA_WELL.width*TABLE_DIORAMA_WELL.depth)};
    const xStep=fit.tileWidth;
    const zStep=fit.tileDepth;

    const base=MeshBuilder.CreateBox("cellar-table-diorama-base",{
      width:TABLE_DIORAMA_WELL.width+.012,
      depth:TABLE_DIORAMA_WELL.depth+.012,height:.012,
    },this.scene);
    base.parent=this.floorRoot;
    base.position.y=TABLE_DIORAMA_WELL.baseY;
    base.material=this.palette.platform;
    base.isPickable=false;base.checkCollisions=false;
    this.root.metadata.bedrockPlates=this.createBedrockBanks(fit);

    const thin=(name:string,
      predicate:(x:number,z:number,tile:string)=>boolean,
      y:number,h:number,mat:Material)=>
      this.tileInstances(name,layout,predicate,{
        width:xStep*(name.includes("wall")?.99:1),height:h,depth:zStep*(name.includes("wall")?.99:1),y,
      },mat);

    // The very same stone and flagstone procedural textures used in the
    // fullscreen LIVE viewer; only the geometry transform is miniature.
    thin("cellar-table-diorama-corridors",(_,__,tile)=>tile==="corridor",
      TABLE_DIORAMA_WELL.floorY,.09*artScaleY,this.palette.corridor);
    const roomArt=dungeonRoomArtPlan(layout);
    const roomThemes=dungeonRoomTileThemes(layout,roomArt);
    for(const theme of ROOM_THEMES)
      thin(theme==="hall"?"cellar-table-diorama-rooms":"cellar-table-diorama-rooms-"+theme,
        (x,z,tile)=>tile==="room"&&(roomThemes.get(z*layout.width+x)??"hall")===theme,
        TABLE_DIORAMA_WELL.floorY,roomThickness,this.roomPalette.get(theme)!);
    if(layout.pilot?.walls.length){
      this.tileInstances("cellar-table-pilot-seals",layout,
        (x,z,tile)=>tile==="wall"&&layout.pilot!.walls.some(w=>w.x===x&&w.z===z),
        {width:xStep*.76,depth:zStep*.76,height:.002,
          y:TABLE_DIORAMA_WELL.wallY+TABLE_DIORAMA_WELL.wallHeight/2+.0015},this.palette.seal);
    }
    const biome=floor===2||floor===3;
    this.atmosphere=createChamberAtmosphere(this.scene,layout,roomArt,this.miniatureWorldRoot);
    if(layout.gallery?.sources?.length){
      const start=this.scene.materials.length;
      const lantern=createGalleryLanterns(this.scene);
      for(const cell of layout.gallery.sources){
        lantern(cell,this.worldPoint({x:cell%layout.width,z:Math.floor(cell/layout.width)}),
          mesh=>{mesh.parent=this.miniatureWorldRoot;});
      }
      for(const mat of this.scene.materials.slice(start))
        if(mat instanceof StandardMaterial)this.floorArtMaterials.push(mat);
    }
    // After the documented 180° table observation alignment, the LOCAL
    // front (+Z) sees the original grid -Z edge, not its +Z edge.
    thin("cellar-table-diorama-front-cutaway",(_,z,tile)=>
      tile==="wall"&&z<=1,
      TABLE_DIORAMA_WELL.floorY+.015,.028,this.palette.stoneB);
    // Frame the actual passages in lighter stone. A checkerboard of
    // alternating finishes obscures the tiny routes at standing distance.
    const exposed=(x:number,z:number)=>{
      const open=(x:number,z:number)=>x>=0&&x<layout.width&&z>=0&&z<layout.height&&
        layout.tiles[z*layout.width+x]!=="wall";
      return open(x-1,z)||open(x+1,z)||open(x,z-1)||open(x,z+1);
    };
    thin("cellar-table-diorama-walls-a",(x,z,tile)=>
      tile==="wall"&&z>1&&exposed(x,z),
      TABLE_DIORAMA_WELL.wallY,TABLE_DIORAMA_WELL.wallHeight,
      this.palette.stoneA);
    thin("cellar-table-diorama-walls-b",(x,z,tile)=>
      tile==="wall"&&z>1&&!exposed(x,z),
      TABLE_DIORAMA_WELL.wallY,TABLE_DIORAMA_WELL.wallHeight,
      this.palette.stoneB);

    // Seat inlays on the actual miniature floor.
    for(const plan of roomArt){
      const materialStart=this.scene.materials.length;
      const art=biome?createTerrainBiomeRoomArt(this.scene,plan,this.worldPoint(plan.room),floor):
        createDungeonRoomArt(this.scene,plan,this.worldPoint(plan.room),
        roomThickness/(2*artScaleY),true);
      art.mesh.parent=this.miniatureWorldRoot;
      art.mesh.name="cellar-table-diorama-room-art-"+plan.room.id;
      this.floorArtMaterials.push(...this.scene.materials.slice(materialStart)
        .filter((mat):mat is StandardMaterial=>mat instanceof StandardMaterial));
      // Small ambient support for the same materials in the dark cellar.
      for(const mat of this.scene.materials.slice(materialStart))
        if(mat instanceof StandardMaterial)
          mat.emissiveColor=mat.emissiveColor.add(mat.diffuseColor.scale(.19));
    }

    if(!biome)for(const plan of dungeonPassageArtPlan(layout)){
      const materialStart=this.scene.materials.length;
      const art=createDungeonPassageArt(this.scene,plan,this.worldPoint(plan.cell));
      art.mesh.parent=this.miniatureWorldRoot;
      for(const mat of this.scene.materials.slice(materialStart))
        if(mat instanceof StandardMaterial){
          this.floorArtMaterials.push(mat);
          mat.emissiveColor=mat.emissiveColor.add(mat.diffuseColor.scale(.19));
        }
    }

    // Reuse the FULL viewer's authored staircase props and route semantics.
    for(const stair of dungeonFloorStairways(layout)){
      const materialStart=this.scene.materials.length;
      const mesh=createDungeonStairwayProp(
        this.scene,stair,this.worldPoint(stair));
      mesh.parent=this.miniatureWorldRoot;
      mesh.name="cellar-table-diorama-stair-"+stair.id;
      mesh.isPickable=false;
      this.floorArtMaterials.push(...this.scene.materials.slice(materialStart)
        .filter((mat):mat is StandardMaterial=>mat instanceof StandardMaterial));
      for(const mat of this.scene.materials.slice(materialStart))
        if(mat instanceof StandardMaterial)
          mat.emissiveColor=mat.emissiveColor.add(mat.diffuseColor.scale(.23));
    }
    this.ensureAuthoredGhouls();
  }

  private ensureAuthoredGhouls():void{
    if(this.ghoulMap)return;
    this.ghoulMap=new GhoulMapInstances(this.scene,[],{
      visualHeight:2.05,
      instancePrefix:"cellar-table-diorama-authored-ghoul-",
      onReady:()=>{
        // Rebuild the same already selected floor's cosmetic instances once
        // the single shared two-pose asset is loaded. Never touch GameStore.
        if(!this.root.isDisposed())this.lastResolved="~";
      },
    });
  }

  private syncFeatures(frame:LiveFloorSpectatorFrame):void{
    this.featureRoot?.dispose();
    this.monsterAnchors.clear();
    this.monsterHints.clear();
    this.monsterTravel.clear();
    this.priorMonsterTiles.clear();
    this.monsterObservedTick=null;
    this.featureRoot=new TransformNode("cellar-table-diorama-features",this.scene);
    this.featureRoot.parent=this.miniatureWorldRoot;
    const resolved=new Set(frame.resolved);
    let visible=0,authoredProps=0;
    const ghoulSites:GhoulMapSite[]=[];
    for(const feature of this.layout!.features){
      const display=dungeonSiteDisplay(feature.kind,resolved.has(feature.id));
      if(display==="hidden")continue;
      const pack=feature.kind==="monster"
        ?frame.monsters?.find(m=>m.id===feature.id):null;
      if(feature.kind==="monster"&&frame.monsters&&!pack)continue;
      visible++;
      const p=this.worldPoint(pack??feature);
      if(feature.kind==="treasure"||feature.kind==="trap"){
        const mesh=feature.kind==="treasure"?
          createReadableDungeonChest(this.scene,feature,p,this.featurePaint):
          createReadableDungeonTrap(this.scene,feature,p,this.featurePaint);
        mesh.parent=this.featureRoot;
        setDungeonSiteSpent(mesh,display==="spent");
        mesh.name="cellar-table-diorama-"+feature.kind+"-"+feature.id;
        mesh.isPickable=false;mesh.checkCollisions=false;
        authoredProps++;
      }else{
        const anchor=MeshBuilder.CreateBox(
          "cellar-table-diorama-ghoul-anchor-"+feature.id,{
            width:1.65,height:.07,depth:1.65,
          },this.scene);
        anchor.parent=this.featureRoot;
        anchor.position.set(p.x,.33,p.z);
        this.monsterAnchors.set(feature.id,anchor);
        anchor.visibility=0;anchor.isPickable=false;
        anchor.checkCollisions=false;
        // An illustrated fallback stays visible until both authored pose
        // rigs are ready. The shared owner disables it when instances exist.
        const fallback=MeshBuilder.CreatePlane(
          "cellar-table-diorama-ghoul-loading-"+feature.id,
          {width:1.65,height:1.65},this.scene);
        fallback.parent=anchor;
        fallback.position.y=.04;
        fallback.rotation.x=-Math.PI/2;
        fallback.material=this.ghoulFallback;
        fallback.isPickable=false;fallback.checkCollisions=false;
        ghoulSites.push({id:feature.id,root:anchor,fallback});
      }
    }
    for(const body of frame.fallen??[]){
      const mesh=createDungeonRemains(this.scene,body.heroId,this.worldPoint(body));
      mesh.parent=this.featureRoot;
    }
    this.root.metadata.fallenCount=frame.fallen?.length??0;
    this.ghoulMap?.setSites(ghoulSites);
    this.root.metadata.featureCount=visible;
    this.root.metadata.authoredProps=authoredProps;
    this.root.metadata.authoredGhouls=this.ghoulMap?.authoredCount??0;
  }

  /** Update existing instances only. The same LIVE world drives both
   * projections; table updates never choose a path or advance a monster. */
  private syncMonsters(frame:LiveFloorSpectatorFrame):void{
    if(!this.layout)return;
    // Each tile change is checked against the SAME saved-step requirements
    // as the full LIVE viewer. No route extrapolation while offscreen.
    for(const [id,anchor] of this.monsterAnchors){
      const monster=frame.monsters?.find(m=>m.id===id);
      if(frame.monsters&&!monster){
        anchor.setEnabled(false);
        this.monsterTravel.delete(id);
        this.priorMonsterTiles.delete(id);
      }else{
        anchor.setEnabled(monster?.mode!=="ENGAGED");
        if(monster){
          const point=this.worldPoint(monster);
          const destination=new Vector3(point.x,.33,point.z);
          const old=this.priorMonsterTiles.get(id);
          const changed=!!old&&(old.x!==monster.x||old.z!==monster.z);
          const allowed=changed&&this.monsterObservedDay!==null&&
            this.monsterObservedTick!==null&&
            isObservedMonsterStep({
              ...old!,day:this.monsterObservedDay,floor:frame.floor,
              worldTick:this.monsterObservedTick,
            },{...monster,day:frame.day,floor:frame.floor,
              worldTick:frame.worldTick});
          if(allowed){
            this.monsterTravel.set(id,{
              from:anchor.position.clone(),to:destination,seconds:0,
            });
          }else if(changed||!old){
            this.monsterTravel.delete(id);
          }
          this.priorMonsterTiles.set(id,{
            x:monster.x,z:monster.z,siteCycle:monster.siteCycle,
            lastMoveTick:monster.lastMoveTick,
          });
          if(!this.monsterTravel.has(id))
            anchor.position.copyFrom(destination);
        }
      }
      const next=monster?.target&&monster.mode!=="ENGAGED"
        ?dungeonShortestPath(this.layout,monster,monster.target)[1]:null;
      const signature=next&&monster
        ?monster.x+","+monster.z+":"+next.x+","+next.z:"";
      const old=this.monsterHints.get(id);
      if(old?.signature===signature)continue;
      old?.mesh.dispose();this.monsterHints.delete(id);
      if(!next||!monster||!this.featureRoot)continue;
      const start=this.worldPoint(monster),end=this.worldPoint(next);
      start.y=.55;end.y=.55;
      const vx=end.x-start.x,vz=end.z-start.z;
      const length=Math.hypot(vx,vz)||1;
      const ux=vx/length,uz=vz/length;
      const left=new Vector3(end.x-ux*.47-uz*.28,.55,
        end.z-uz*.47+ux*.28);
      const right=new Vector3(end.x-ux*.47+uz*.28,.55,
        end.z-uz*.47-ux*.28);
      const hint=MeshBuilder.CreateLines(
        "cellar-table-monster-next-"+id,{
          points:[start,end,left,end,right],
        },this.scene);
      hint.parent=this.featureRoot;
      hint.color=Color3.FromHexString("#f44f50");
      hint.isPickable=false;hint.checkCollisions=false;
      hint.metadata={previewOnly:true,monsterId:id};
      this.monsterHints.set(id,{mesh:hint,signature});
    }
    this.monsterObservedTick=frame.worldTick;
    this.monsterObservedDay=frame.day;
  }

  /** Full render cadence for a saved 1.2s travel burst, independent of the
   * 160ms floor projection refresh. No pathfinding, AI or extra time source. */
  private advanceGhoulPresentation(now:number):void{
    // Match the full LIVE viewer: rendering advances in bounded delta steps,
    // not raw elapsed wall time. A costly world tick/asset upload may block
    // frames longer than a 1.2s walk; the first visible frame must still
    // display the movement instead of silently skipping it.
    const dt=this.lastGhoulPresentationAt===null?0:Math.min(.1,
      Math.max(0,(now-this.lastGhoulPresentationAt)/1000));
    this.lastGhoulPresentationAt=now;
    for(const [id,anchor] of this.monsterAnchors){
      const journey=this.monsterTravel.get(id);
      if(journey){
        journey.seconds+=dt;
        const progress=monsterObservationStepProgress(journey.seconds);
        anchor.position.copyFrom(Vector3.Lerp(
          journey.from,journey.to,progress));
        const heading=Math.atan2(
          journey.to.x-journey.from.x,journey.to.z-journey.from.z);
        this.ghoulMap?.pose(id,progress<1,heading,progress);
        if(progress>=1)this.monsterTravel.delete(id);
      }else this.ghoulMap?.pose(id,false,null,1);
    }
    this.ghoulMap?.tick(now/1000);
  }

  private syncActors(frame:LiveFloorSpectatorFrame):void{
    const alive=new Set(frame.heroes.map(h=>h.id));
    for(const [id,figure] of this.heroes){
      if(alive.has(id))continue;
      this.disposeFigure(figure);
      this.heroes.delete(id);
    }
    for(const hero of frame.heroes){
      let figure=this.heroes.get(hero.id);
      if(!figure){
        // Exactly the same role/equipment/appearance factory as the fullscreen
        // LIVE Dungeon and Galvik's physical shop visitors.
        const visual=createHeroVisual(this.scene,{
          id:hero.id,role:hero.role,equipment:hero.equipment,
        },"cellar-table-diorama-hero-"+hero.id);
        // Readable 3D miniatures, not flat HUD markers. Silhouettes need to
        // clear the small masonry relief at the normal shop view distance.
        visual.root.scaling.setAll(1.3);
        visual.root.parent=this.actorRoot;
        // Slight ambient glow at miniature size, never a flat class cylinder.
        for(const mesh of visual.root.getChildMeshes(false)){
          mesh.isPickable=false;mesh.checkCollisions=false;
          const mat=mesh.material;
          if(mat instanceof StandardMaterial)
            mat.emissiveColor=mat.diffuseColor.scale(.24);
        }
        const ring=MeshBuilder.CreateTorus(
          "cellar-table-diorama-party-"+hero.id,{
            diameter:1.85,thickness:.12,tessellation:12,
          },this.scene);
        ring.parent=this.actorRoot;
        ring.material=this.palette.entrance;
        ring.isPickable=false;ring.checkCollisions=false;
        figure={visual,ring};
        this.heroes.set(hero.id,figure);
      }
      const at=this.worldPoint(hero);
      figure.visual.root.position.copyFrom(at);
      setHeroVisualEquipment(figure.visual,hero.equipment);
      for(const limb of [...figure.visual.legs,...figure.visual.arms])limb.rotation.x=0;
      presentRemainsSearch(figure.visual,hero.activity==="looting"?hero.lootProgress??0:null);
      figure.ring.position.set(at.x,.10,at.z);
      figure.ring.isVisible=!!hero.partyId;
    }
    // Combat/portal/search retain their existing cheap, truthful depiction.
    // HQ is a bounded static LOD for nearby ordinary walking/idle figures.
    this.miniatures.sync(this.miniatureNear?frame.heroes.flatMap(hero=>{
      const figure=this.heroes.get(hero.id);
      return figure&&!hero.inCombat&&hero.activity!=="portal"&&hero.activity!=="looting"?[{
        model:figure.visual,identity:{id:hero.id,name:hero.name,role:hero.role,equipment:hero.equipment},
      }]:[];
    }):[]);
    this.root.metadata.hqMiniatures=this.miniatures.snapshot();
    this.root.metadata.actorCount=this.heroes.size;
  }

  get observedFloor():number|null{return this.activeFloor;}
  get miniatureActorCount():number{return this.heroes.size;}
  dispose():void{
    this.miniatures.clear();
    for(const figure of this.heroes.values())this.disposeFigure(figure);
    this.heroes.clear();
    this.root.dispose();
    this.floorPlaque.dispose();
    this.ghoulMap?.dispose();
    for(const mat of this.floorArtMaterials)mat.dispose();
    this.floorText.dispose();
    this.floorMat.dispose();
    this.ghoulFallback.dispose();
    for(const mat of Object.values(this.featurePaint))mat.dispose();
    for(const mat of this.roomPalette.values())mat.dispose();
    for(const mat of Object.values(this.palette))mat.dispose();
  }
}
