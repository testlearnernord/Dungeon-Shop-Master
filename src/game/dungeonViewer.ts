import {createTerrainBiomeRoomArt} from "./terrainBiomeArt.ts";
import {terrainIntervention,type TerrainBrush,type TerrainAction} from "./terrainIntervention.ts";
import {spawnTerrainEffect} from "./terrainFx.ts";
import {galleryLightingPlan,GALLERY_OBSERVER_AMBIENT} from "./galleryLightingPlan.ts";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {galleryTint,dungeonRoomContains} from "./dungeonLayout.ts";
import {waterTint} from "./floodedHalls.ts";
import {battleAction,battleClock,paintBattleTitle} from "../combatInterface.ts";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import "@babylonjs/core/Meshes/instancedMesh"; // Registers createInstance for Babylon ES modules.
import { Scene } from "@babylonjs/core/scene";
import type { GameStore } from "./gameStore.ts";
import type {GameSfx} from "../gameSfx.ts";
import type {GameState} from "./gameState.ts";
import { createHeroVisual } from "./heroVisual.ts";
import {setupTutorialDungeonVisuals} from "./corpseRecoveryVisuals.ts";
import {mountDossier} from "../profileDeck.ts";
import {renderCorpseCard} from "../corpseCard.ts";
import {recoveryInDungeon} from "./corpseRecovery.ts";
import {spawnWallbreakerEffect,type WallbreakerEffect} from "./wallbreakerFx.ts";
import type { HeroVisual } from "./heroVisual.ts";
import { DungeonReplayScene, type DungeonTileMesh, type DungeonMarkerMesh, type DungeonRoomDecoration } from "./dungeonReplayScene.ts";
import {buildDungeonPlayback} from "./dungeonReplayPlayback.ts";
import type { SpatialDungeonReplay,SpatialDungeonFloor } from "./spatialDungeonExploration.ts";
import {selectLiveSpectatorFrame,type LiveSpectatorFrame} from "./liveSpectator.ts";
import {
  selectLiveFloorSpectatorFrame,LIVE_SPECTATOR_FLOORS,
  type LiveFloorSpectatorFrame,type LiveFloorFight,
} from "./liveFloorSpectator.ts";
import {LiveGroupCombatArena,type CombatArenaView} from "./liveGroupCombatArena.ts";
import { heroDisplayNames } from "./heroIdentity.ts";
import {selectHeroFloorPerception} from "./heroPerception.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import {WORLD_TICK_SECONDS} from "./worldClock.ts";
import {createChamberAtmosphere} from "./chamberAtmosphere.ts";
import {createDungeonRoomArt,createDungeonPassageArt} from "./ghoulCryptArt.ts";
import {dungeonRoomArtPlan,dungeonPassageArtPlan,dungeonRoomTileThemes,ROOM_SURFACE_TINTS,ROOM_THEMES,ROOM_THEME_NAMES,dungeonOverviewTileColor,dungeonOverviewRoomLabel,type DungeonRoomTheme} from "./dungeonRoomArtPlan.ts";
import {projectMonsterCards,type MonsterCardView} from "./monsterCardView.ts";
import {renderMonsterCard} from "../monsterCard.ts";
import {createGhoulMapIconMaterial} from "./dungeonGhoulMapIcon.ts";
import {ghoulSiteCombatProfile,observedGhoulPackSize,isEliteGhoulSite} from "./ghoulPack.ts";
import {canGroupChallengeVisiblePacks} from "./dungeonThreatDecisions.ts";
import {equipmentEffects} from "./gearCatalog.ts";
import {heroProgression} from "./heroProgression.ts";
import {dungeonFloorStairways} from "./dungeonStairways.ts";
import {createDungeonStairwayProp} from "./dungeonStairProps.ts";
import {createDungeonFeaturePalette,createReadableDungeonChest,
  createReadableDungeonTrap} from "./dungeonFeatureProps.ts";
import {GhoulMapInstances,type GhoulMapSite}
  from "./dungeonGhoulMapInstances.ts";
import {dungeonPreviewExplanation} from "./dungeonIntentPreview.ts";
import {liveHeroCard,recordedHeroCard} from "./heroCardView.ts";
import {renderHeroCard,renderHeroPortrait,renderHeroTraitStrip} from "../heroCard.ts";
import {uiIcon,type InterfaceIcon} from "../uiIcons.ts";
import {createFloatingRewardFeedback} from "./floatingRewardFeedback.ts";
import type {WorldFeedEntry,FloorRewardFeedback} from "./worldFeedProjection.ts";
import {supplementalDungeonRewards} from "./dungeonSupplementalRewards.ts";
import {hoverHeroId,hideHeroHover,inspectHeroId,closeInspectedHero} from "../worldHeroCards.ts";
import {minimapPointFromClient,isKnownMinimapCell}
  from "./dungeonMinimapNavigation.ts";
import {DUNGEON_WORLD_TILE_SIZE,DUNGEON_DEFAULT_PITCH,
  DUNGEON_DEFAULT_DISTANCE,dungeonTileWorldCenter,orientNorthUpMinimap}
  from "./dungeonObservationOrientation.ts";
import {floorHeroLocatorOptions,floorFightLocatorOptions}
  from "./liveDungeonInspector.ts";
import {mapPoseFromCamera,mapCameraPosition,mapCameraTarget,
  orbitDungeonMap,panDungeonMap,zoomDungeonMap,DUNGEON_NORTH_YAW,
  dungeonNorthNeedleDegrees,dungeonCameraFootprint,
  type DungeonMapPose} from "./dungeonMapCamera.ts";
import {
  generateExpeditionLayout, liveExpeditionLayout,dungeonGeometryKey,tileAt, type DungeonLayout,
  type DungeonFeature, type DungeonPoint,
} from "./dungeonLayout.ts";

const TILE_SIZE = DUNGEON_WORLD_TILE_SIZE;
const WALL_HEIGHT = 4.5;
const getWorld = (map: DungeonLayout, p: DungeonPoint) => {
  const at=dungeonTileWorldCenter(map,p);
  return new Vector3(at.x,0,at.z);
};
const isInteractiveTarget=(target:EventTarget|null):boolean=>
  target instanceof Element&&(!!target.closest("#music-panel, #dungeon-hud, #world-event-feed")||
    target.matches("button,input,select,textarea,summary,a[href],[contenteditable='true']"));

/**
 * A strictly read-only map inspection scene. No fake AI/replay, no merchant
 * state mutations. A later milestone will populate the same geometry with
 * authoritative hero routes and group encounters.
 */
export class DungeonViewer {
  private scene: Scene | null = null;
  private wallbreakerEffects:WallbreakerEffect[]=[];
  private terrainBrush:TerrainBrush|null=null;
  private terrainCursor:Mesh|null=null;
  private terrainCursorMaterial:StandardMaterial|null=null;
  private terrainHoverKey="";
  private pendingTerrainFx:{floor:number;point:DungeonPoint;action:TerrainAction}[]=[];
  setTerrainBrush(brush:TerrainBrush|null):void{
    this.terrainBrush=brush;this.terrainHoverKey="";
    this.terrainCursor?.setEnabled(false);this.hoverTooltip.hidden=true;
    this.hoverTooltip.classList.remove("terrain-brush-caption");
    this.canvas.style.cursor=brush?"crosshair":"";
    // Full divine sight for the brush; retain the inspected dossier.
    this.replayScene?.setSelectedFloorHero(brush?null:this.selectedFloorHeroId);
  }
  private get paintingTerrain(){return !!this.terrainBrush&&this.liveMapFloor!==null&&this.panel.classList.contains("galvik-intervention")&&!this.liveArena.isActive;}
  private terrainPoint(clientX:number,clientY:number):DungeonPoint|null{
    if(!this.scene||!this.layout)return null;
    const rect=this.canvas.getBoundingClientRect();
    const pick=this.scene.pick(clientX-rect.left,clientY-rect.top,mesh=>mesh.isEnabled()&&mesh.isVisible&&!!mesh.metadata?.terrainCell);
    return pick?.hit?pick.pickedMesh?.metadata?.terrainCell??null:null;
  }
  private paintTerrainHover(clientX:number,clientY:number){
    const floor=this.liveMapFloor,brush=this.terrainBrush,point=this.terrainPoint(clientX,clientY);
    if(!point||!brush||floor===null||!this.layout||!this.scene){
      this.terrainCursor?.setEnabled(false);this.hoverTooltip.hidden=true;return;
    }
    const key=brush+":"+floor+":"+point.x+":"+point.z+":"+this.store.state.galvik.spent+":"+dungeonGeometryKey(this.layout);
    if(key!==this.terrainHoverKey){
      this.terrainHoverKey=key;
      const left=terrainIntervention(this.store.state,floor,brush,point,false),right=terrainIntervention(this.store.state,floor,brush,point,true);
      if(!this.terrainCursor){
        this.terrainCursor=MeshBuilder.CreateTorus("galvik-terrain-cursor",{diameter:TILE_SIZE*.86,thickness:.065,tessellation:48},this.scene);
        this.terrainCursorMaterial=new StandardMaterial("galvik-terrain-cursor-mat",this.scene);
        this.terrainCursorMaterial.disableLighting=true;this.terrainCursor.material=this.terrainCursorMaterial;this.terrainCursor.isPickable=false;
      }
      this.terrainCursorMaterial!.emissiveColor=Color3.FromHexString(left.action||right.action?"#e6bbff":"#b95d58");
      this.terrainCursor.position.copyFrom(getWorld(this.layout,point));
      this.terrainCursor.position.y=tileAt(this.layout,point.x,point.z)==="wall"?WALL_HEIGHT+.12:.17;
      this.terrainCursor.setEnabled(true);
      this.hoverTooltip.textContent="LMB · "+left.message+(left.cost?" ("+left.cost+" mana)":"")+"     ◆     RMB · "+right.message+(right.cost?" ("+right.cost+" mana)":"");
    }
    this.terrainCursor?.setEnabled(true);this.hoverTooltip.classList.remove("live-room-caption","monster-tooltip");this.hoverTooltip.classList.add("terrain-brush-caption");this.hoverTooltip.hidden=false;
  }
  private commitTerrain(clientX:number,clientY:number,reverse:boolean):void{
    const brush=this.terrainBrush,floor=this.liveMapFloor,point=this.terrainPoint(clientX,clientY);
    if(!point||!brush||floor===null)return;
    const result=this.store.castTerrain(floor,brush,point,reverse);
    this.panel.dispatchEvent(new CustomEvent("galvik-terrain-result",{detail:result.message}));
    this.terrainHoverKey="";
    if(result.action){
      this.pendingTerrainFx.push({floor,point,action:result.action});
      this.sfx?.play(result.action==="wall-break"?"wallbreaker":result.action);
    }
  }
  private tutorialVisuals:ReturnType<typeof setupTutorialDungeonVisuals>|null=null;
  private rewardFeedback:ReturnType<typeof createFloatingRewardFeedback>|null=null;
  private camera: UniversalCamera | null = null;
  private layout: DungeonLayout | null = null;
  private roomThemes:ReadonlyMap<number,DungeonRoomTheme>=new Map();
  private active = false;
  private readonly keys = new Set<string>();
  private orbitPointer:null|{
    button:0|2;lastX:number;lastY:number;startX:number;startY:number;moved:boolean;
  }=null;
  private suppressNextMapClick=false;
  private readonly hoverTooltip=document.querySelector<HTMLElement>(
    "#dungeon-hover-tooltip")!;
  private readonly mapStatus=document.querySelector<HTMLElement>(
    "#dungeon-map-status")!;
  private readonly mapCounts=document.querySelector<HTMLElement>(
    "#dungeon-map-counts")!;
  private readonly panel = document.querySelector<HTMLElement>("#dungeon-hud")!;
  private readonly toolbar = this.panel.querySelector<HTMLElement>(".dungeon-toolbar")!;
  private readonly summary = document.querySelector<HTMLElement>("#dungeon-summary")!;
  private readonly focusLabel = document.querySelector<HTMLElement>("#dungeon-focus")!;
  private readonly seedLabel = document.querySelector<HTMLElement>("#dungeon-seed")!;
  private readonly minimap = document.querySelector<HTMLCanvasElement>("#dungeon-minimap")!;
  private readonly compassNeedle=document.querySelector<HTMLElement>("#dungeon-compass-needle")!;
  private readonly compassButton=document.querySelector<HTMLButtonElement>("#dungeon-compass-reset")!;
  private landmarks: { name: string; point: DungeonPoint }[] = [];
  private focus = 0;
  private replayScene: DungeonReplayScene | null = null;
  private readonly liveArena:LiveGroupCombatArena;
  private playing = false;
  private playbackTime = 0;
  private playbackSpeed = 1;
  private archivePlayingBeforeIntro=false;
  /** Read-only Level-10 party tape. It has no live GameStore combat owner. */
  private archivedPartyBoss:{view:CombatArenaView;time:number}|null=null;
  private followActor: string | null = null;
  private liveHeroId: string | null = null;
  private liveFloor:SpatialDungeonFloor|null=null;
  private nextDrip=0;
  private liveFloorFightId:string|null=null;
  private selectedFloorHeroId:string|null=null;
  private selectedFloorMonsterKey:string|null=null;
  private selectedCorpseId:string|null=null;
  focusLiveRecovery():boolean{
    const r=this.store.state.corpseRecovery;if(!r||!recoveryInDungeon(r)||this.liveMapFloor===null)return false;
    if(this.liveMapFloor!==r.floor&&!this.startFloor(r.floor))return false;
    if(!this.layout)return false;const pose=this.mapPose();if(!pose)return false;
    this.selectFloorHero(null);const at=getWorld(this.layout,r);this.setMapPose({...pose,x:at.x,z:at.z});return true;
  }
  private monsterCardFrame:LiveFloorSpectatorFrame|null=null;
  private monsterCardsCache:MonsterCardView[]=[];
  get liveMonsterSelection(){return this.selectedFloorMonsterKey;}
  private monsterCards(view:LiveFloorSpectatorFrame):MonsterCardView[]{
    if(!this.layout)return [];
    if(this.monsterCardFrame!==view){this.monsterCardFrame=view;this.monsterCardsCache=projectMonsterCards(this.layout,view,this.store.state.caveTrollXp??0);}
    return this.monsterCardsCache;
  }
  get liveMonsterCards():readonly MonsterCardView[]{const view=this.liveMapFrame;return view?this.monsterCards(view):[];}
  focusLiveMapMonster(key:string):boolean{
    if(this.liveMapFloor===null||!this.layout)return false;
    const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveMapFloor);
    const card=view&&this.monsterCards(view).find(c=>c.key===key);
    if(!view||!card)return false;
    this.selectFloorHero(null);this.selectedFloorMonsterKey=key;this.heroSelectionRevision++;
    this.renderFloorHeroDetail(view);const pose=this.mapPose(),point=getWorld(this.layout,card);
    if(pose)this.setMapPose({...pose,x:point.x,z:point.z});
    this.focusLabel.textContent="TAB focus: "+card.name+" · Floor "+card.floor;
    return true;
  }
  private hoverSignature="";
  private placeMapHover(x:number,y:number){
    const w=this.hoverTooltip.offsetWidth,h=this.hoverTooltip.offsetHeight;
    this.hoverTooltip.style.left=Math.max(8,Math.min(innerWidth-w-8,x+w+15>innerWidth?x-w-12:x+15))+"px";
    this.hoverTooltip.style.top=Math.max(8,Math.min(innerHeight-h-8,y+h+15>innerHeight?y-h-12:y+15))+"px";
  }
  private showInspectorHover(key:string,render:()=>HTMLElement|null,x:number,y:number):boolean{
    hideHeroHover();
    if(this.hoverSignature!==key||!this.hoverTooltip.classList.contains("monster-tooltip")){
      const card=render();if(!card)return false;
      this.hoverSignature=key;this.hoverTooltip.replaceChildren(card);
    }
    this.hoverTooltip.classList.remove("live-room-caption","terrain-brush-caption");
    this.hoverTooltip.classList.add("monster-tooltip");this.hoverTooltip.hidden=false;this.placeMapHover(x,y);return true;
  }
  private showMonsterCardHover(card:MonsterCardView,x:number,y:number){
    this.showInspectorHover("monster:"+JSON.stringify(card),()=>renderMonsterCard(card,"mini"),x,y);
  }
  private liveFloorProjectionCache:null|{
    readonly floor:SpatialDungeonFloor;
    readonly adventurers:GameState["adventurers"];
    readonly liveDungeon:GameState["liveDungeon"];
    readonly dungeonWorlds:GameState["dungeonWorlds"];
    readonly dungeonParties:GameState["dungeonParties"];
    readonly view:LiveFloorSpectatorFrame;
  }=null;
  private liveWorldTick=-1;
  private liveProjectionCache:null|{
    readonly heroId:string;
    readonly adventurers:GameState["adventurers"];
    readonly liveDungeon:GameState["liveDungeon"];
    readonly dungeonWorlds:GameState["dungeonWorlds"];
    readonly dungeonParties:GameState["dungeonParties"];
    readonly view:LiveSpectatorFrame;
  }=null;
  private readonly replaySelector = document.querySelector<HTMLSelectElement>("#dungeon-replay-select")!;
  private readonly floorSelector=document.querySelector<HTMLSelectElement>("#dungeon-floor-select")!;
  private readonly floorControls=document.querySelector<HTMLElement>("#dungeon-floor-controls")!;
  private readonly wholeFloorButton=document.querySelector<HTMLButtonElement>("#dungeon-whole-floor")!;
  private readonly cameraFootprint=document.querySelector<SVGSVGElement>("#dungeon-camera-footprint")!;
  private readonly heroStrip=document.querySelector<HTMLElement>("#dungeon-hero-strip")!;
  private stripSignature="";
  private cameraFootprintSignature="";
  private floorCountsSignature="";
  private stripInspectedHero:string|null=null;
  private readonly fightLocatorLabel=document.querySelector<HTMLElement>("#dungeon-fight-locator-label")!;
  private readonly fightLocator=document.querySelector<HTMLSelectElement>("#dungeon-fight-locator")!;
  private fightLocatorSignature="";
  private readonly archiveControls=document.querySelector<HTMLElement>("#dungeon-archive-controls")!;
  private readonly archiveButton=document.querySelector<HTMLButtonElement>("#dungeon-open-archive")!;
  private readonly heroDetailPanel=document.querySelector<HTMLElement>("#dungeon-hero-detail")!;
  private recordedCardSignature="";
  private readonly profileToggle=document.querySelector<HTMLButtonElement>("#dungeon-replay-profile")!;
  private liveCardSignature="";
  private heroSelectionRevision=0;
  get liveHeroSelectionRevision():number{return this.heroSelectionRevision;}
  private readonly heroDetailTitle=document.querySelector<HTMLElement>("#dungeon-hero-detail-title")!;
  private readonly heroDetailValues=document.querySelector<HTMLElement>("#dungeon-hero-detail-values")!;
  private readonly clearHeroButton=document.querySelector<HTMLButtonElement>("#dungeon-clear-hero")!;
  private readonly backLiveButton=document.querySelector<HTMLButtonElement>("#dungeon-back-live")!;
  private readonly playbackControls = document.querySelector<HTMLElement>("#dungeon-playback-controls")!;
  private readonly watchCombatButton=document.querySelector<HTMLButtonElement>("#dungeon-watch-live-combat")!;
  private readonly returnCombatButton=document.querySelector<HTMLButtonElement>("#dungeon-return-from-combat")!;
  private readonly liveCombatPanel=document.querySelector<HTMLElement>("#dungeon-live-combat-summary")!;
  private readonly liveCombatDetails=document.querySelector<HTMLElement>("#dungeon-live-combat-actors")!;
  private readonly fightIntroPanel=document.querySelector<HTMLElement>("#dungeon-fight-cinematic")!;
  private readonly fightIntroCaption=document.querySelector<HTMLElement>("#dungeon-fight-intro-caption")!;
  private readonly fightIntroProgress=document.querySelector<HTMLElement>("#dungeon-fight-intro-progress")!;
  private readonly fightIntroSkipButton=document.querySelector<HTMLButtonElement>("#dungeon-skip-intro")!;
  private readonly playbackButton = document.querySelector<HTMLButtonElement>("#dungeon-play")!;
  private readonly timeSlider = document.querySelector<HTMLInputElement>("#dungeon-timeline")!;
  private readonly elapsedLabel = document.querySelector<HTMLElement>("#dungeon-elapsed")!;
  private readonly battleTitle = document.querySelector<HTMLElement>("#dungeon-hud .battle-title")!;
  private readonly timeLabel = document.querySelector<HTMLElement>("#dungeon-clock")!;
  private readonly playbackStatus = document.querySelector<HTMLElement>("#dungeon-playback-status")!;
  private readonly modeDescription = document.querySelector<HTMLElement>("#dungeon-mode-description")!;
  private readonly minimapTitle = document.querySelector<HTMLElement>("#dungeon-minimap-heading")!;
  private readonly minimapNote = document.querySelector<HTMLElement>("#dungeon-minimap-note")!;
  private readonly musicToggle = document.querySelector<HTMLButtonElement>("#music-toggle")!;
  private readonly temporaryPartyPanel = document.querySelector<HTMLElement>("#dungeon-temporary-party")!;
  private readonly temporaryPartyHeading = document.querySelector<HTMLElement>("#dungeon-temporary-party-heading")!;
  private readonly temporaryPartyMembers = document.querySelector<HTMLUListElement>("#dungeon-temporary-party-members")!;

  constructor(
    private readonly engine: Engine,
    private readonly canvas: HTMLCanvasElement,
    private readonly shopCamera: UniversalCamera,
    private readonly store: GameStore,
    private readonly sceneChanged: (active: boolean) => void,
    private readonly fightSoundtrackChanged:
      (active:boolean,boss:boolean,live?:boolean)=>void=()=>{},
    private readonly skipCombatScoreTo:(seconds:number)=>void=()=>{},
    private readonly sfx?:GameSfx,
  ) {
    // The hero/fight locators can add rows after LIVE data arrives.
    // Observe the real header height instead of stacking the overview at
    // a hard-coded offset that overlaps an interactive select.
    new ResizeObserver(()=>this.alignHudPanels()).observe(this.toolbar);
    window.addEventListener("resize",()=>this.alignHudPanels());
    this.liveArena=new LiveGroupCombatArena(engine,canvas,this.panel,this.sfx,store);
    const action=(id:string)=>this.panel.querySelector<HTMLButtonElement>("#"+id)!;
    battleAction(action("dungeon-restart"),"rotate","Restart","Replay from start",true);
    battleAction(action("dungeon-reset-camera"),"rotate","Reset","Reset camera (R)",true);
    battleAction(action("close-dungeon"),"shop","Shop","Return to shop (G / Esc)");
    this.profileToggle.addEventListener("click",()=>{
      this.profileToggle.setAttribute("aria-expanded",String(this.profileToggle.getAttribute("aria-expanded")!=="true"));
      this.paintPlayback();
    });
    battleAction(this.backLiveButton,"map","Live","Return to LIVE floors");
    battleAction(this.fightIntroSkipButton,"arrow-right","Skip intro","Skip intro (Space / Enter)");
    this.watchCombatButton.addEventListener("click",()=>{
      if(this.liveFloor!==null)this.watchFloorCombat();
      else if(this.liveHeroId)this.watchLiveCombat();
      else this.watchRecordedCombat();
    });
    this.returnCombatButton.addEventListener("click",()=>this.returnToDungeonMap());
    this.fightIntroSkipButton.addEventListener("click",()=>
      this.skipFightIntro());
    this.clearHeroButton.addEventListener("click",()=>{
      if(!this.archiveControls.hidden&&this.replayScene?.currentReplay){
        this.profileToggle.setAttribute("aria-expanded","false");
        this.heroDetailPanel.hidden=true;
        this.profileToggle.focus();
        return;
      }
      this.selectFloorHero(null);
      this.canvas.focus();
    });
    // Clicking the encounter beacon opts in; toolbar remains keyboard accessible.
    this.canvas.addEventListener("click",event=>{
      if(!this.active||!this.scene||this.liveArena.isActive)return;
      if(this.suppressNextMapClick){
        this.suppressNextMapClick=false;
        return; // A drag must never also select an unrelated hero.
      }
      const rect=this.canvas.getBoundingClientRect();
      if(this.paintingTerrain)return;
      const picked=this.scene.pick(event.clientX-rect.left,
        event.clientY-rect.top,mesh=>mesh.metadata?.abstractBattle===true);
      if(picked?.hit){
        if(this.liveFloor!==null){
          const id=picked.pickedMesh?.metadata?.fightId as string|undefined;
          if(this.panel.classList.contains("galvik-intervention")){if(id)this.focusLiveMapEncounter(this.liveFloor,id);}
          else this.watchFloorCombat(id);
        }
        else if(this.liveHeroId)this.watchLiveCombat();
        else this.watchRecordedCombat();
        return;
      }
      // Hero picking is a read-only map interaction. A clear floor click
      // deselects; combat beacons above always take priority.
      if(this.liveFloor!==null){
        const heroPick=this.scene.pick(event.clientX-rect.left,
          event.clientY-rect.top,mesh=>typeof mesh.metadata?.floorHeroId==="string");
        if(heroPick?.hit){this.selectFloorHero(heroPick.pickedMesh?.metadata?.floorHeroId as string);return;}
        const corpsePick=this.scene.pick(event.clientX-rect.left,event.clientY-rect.top,mesh=>mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&typeof mesh.metadata?.fallenHeroId==="string");
        if(corpsePick?.hit){const id=corpsePick.pickedMesh?.metadata?.fallenHeroId;const body=this.store.state.fallenHeroes.find(b=>b.heroId===id&&b.floor===this.liveMapFloor);
          if(body){this.selectFloorHero(null);this.selectedCorpseId=id;this.heroSelectionRevision++;const view=this.liveMapFrame;if(view)this.renderFloorHeroDetail(view);return;}}
        const monsterPick=this.scene.pick(event.clientX-rect.left,event.clientY-rect.top,mesh=>
          mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&typeof mesh.metadata?.spectatorFeatureId==="string");
        const card=this.liveMonsterCards.find(c=>c.siteId===monsterPick?.pickedMesh?.metadata?.spectatorFeatureId);
        if(card){this.focusLiveMapMonster(card.key);return;}
        this.selectFloorHero(null);
      }
    });
    document.querySelector("#open-dungeon")!.addEventListener("click", () => this.open());
    document.querySelector("#close-dungeon")!.addEventListener("click", () => this.close());
    document.querySelector("#dungeon-reset-camera")!.addEventListener("click", () => this.resetCamera());
    this.compassButton.addEventListener("click",()=>{
      if(!this.active||this.liveArena.isActive)return;
      const pose=this.mapPose();
      if(pose)this.setMapPose({...pose,yaw:DUNGEON_NORTH_YAW});
      this.canvas.focus();
    });
    this.replaySelector.addEventListener("change",()=>{
      const id=this.replaySelector.value;
      if(id.startsWith("live:"))this.startLive(id.slice(5));
      else this.selectReplay(id);
    });
    for(const floor of LIVE_SPECTATOR_FLOORS){
      const button=document.createElement("button");
      button.type="button";button.dataset.floor=String(floor);
      button.textContent=String(floor);
      button.title=floor===10?"Floor 10 · Cave Troll":"Floor "+floor;
      button.setAttribute("aria-label",button.title);
      button.addEventListener("click",()=>this.startFloor(floor));
      this.floorControls.append(button);
    }
    this.wholeFloorButton.prepend(uiIcon("map"));
    this.wholeFloorButton.addEventListener("click",()=>{
      if(this.liveArena.isActive)this.leaveLiveCombat();
      this.selectFloorHero(null);this.canvas.focus();
    });
    this.floorSelector.addEventListener("change",()=>{
      const floor=Number(this.floorSelector.value);
      if(LIVE_SPECTATOR_FLOORS.some(candidate=>candidate===floor))
        this.startFloor(floor as SpatialDungeonFloor);
    });
    this.minimap.addEventListener("click",event=>{
      if(!this.active||this.liveFloor===null||this.liveArena.isActive||
         !this.layout)return;
      const rect=this.minimap.getBoundingClientRect();
      const known=this.minimapKnownTiles();
      if(known===null)return;
      const cell=minimapPointFromClient(event.clientX,event.clientY,rect,
        this.layout.width,this.layout.height,known);
      if(cell)this.focusMinimapTile(cell,known);
    });
    this.minimap.addEventListener("keydown",event=>{
      if(!this.active||this.liveFloor===null||this.liveArena.isActive||
         !this.layout)return;
      const offset=event.code==="ArrowLeft"?{x:-1,z:0}:
        event.code==="ArrowRight"?{x:1,z:0}:
        event.code==="ArrowUp"?{x:0,z:1}:
        event.code==="ArrowDown"?{x:0,z:-1}:null;
      if(!offset)return;
      event.preventDefault();event.stopPropagation();
      const pose=this.mapPose();
      if(!pose)return;
      const cell={x:Math.round(pose.x/TILE_SIZE+(this.layout.width-1)/2)+offset.x,
        z:Math.round(pose.z/TILE_SIZE+(this.layout.height-1)/2)+offset.z};
      this.focusMinimapTile(cell,this.minimapKnownTiles());
    });
    this.fightLocator.addEventListener("change",()=>{
      if(!this.active||this.liveFloor===null||this.liveArena.isActive||
        !this.layout)return;
      const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
      const fight=view?.fights.find(item=>item.id===this.fightLocator.value);
      if(!fight)return;
      // Focusing a fight switches back to the spectator's full-floor
      // overview. Do not project one hero's private vision onto the map.
      this.selectFloorHero(null);
      this.liveFloorFightId=fight.id;
      const target=getWorld(this.layout,fight),pose=this.mapPose();
      if(pose)this.setMapPose({...pose,x:target.x,z:target.z});
      this.focusLabel.textContent="Focused LIVE encounter · ("+
        fight.x+", "+fight.z+")";
      this.canvas.focus();
    });
    this.archiveButton.addEventListener("click",()=>{
      const first=this.availableReplays()[0]?.id??"preview";
      this.selectReplay(first);
      this.replaySelector.focus();
    });
    this.backLiveButton.addEventListener("click",()=>{
      const floor=Number(this.floorSelector.value);
      this.startFloor(LIVE_SPECTATOR_FLOORS.some(f=>f===floor)
        ?floor as SpatialDungeonFloor:1);
      this.floorControls.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    });
    this.playbackButton.addEventListener("click",()=>this.togglePlayback());
    document.querySelector("#dungeon-restart")!.addEventListener("click",()=>this.restartReplay());
    document.querySelector<HTMLSelectElement>("#dungeon-speed")!.addEventListener("change",event=>{
      const speed=Number((event.target as HTMLSelectElement).value);
      this.playbackSpeed=[0.5,1,2,4].includes(speed)?speed:1;
    });
    this.timeSlider.addEventListener("input",()=>{
      if(this.archivedPartyBoss){
        this.archivedPartyBoss.time=this.bossDuration()*Number(this.timeSlider.value)/1000;
        this.paintBossTape();
        return;
      }
      if(!this.replayScene?.currentReplay)return;
      this.playbackTime=this.replayScene.duration*Number(this.timeSlider.value)/1000;
      this.paintPlayback();
    });
    window.addEventListener("keydown", event => {
      // Cinematic input belongs to ObservationTransitionDirector. This
      // listener was installed first, so it must not act on G / Escape.
      if(document.body.classList.contains("observation-transitioning")||document.querySelector("dialog[open]"))return;
      // Give the shared hero inspector first refusal on Escape; do not
      // accidentally close the entire spectator arena behind its card.
      if(!document.querySelector<HTMLElement>("#world-hero-card")?.hidden)
        return;
      if (!this.active) {
        if (event.code === "KeyG" && !event.repeat &&
          !document.querySelector("dialog[open]") &&
          !document.body.classList.contains("arena-active")) {
          event.preventDefault();
          event.stopImmediatePropagation();
          this.open();
        }
        return;
      }
      // Dismiss optional UI before leaving the view or resuming world time.
      if(event.code==="Escape"&&document.body.classList.contains("live-audio-open")){
        event.preventDefault();event.stopImmediatePropagation();
        this.panel.querySelector<HTMLButtonElement>(".live-audio-button")?.click();return;
      }
      if(event.code==="Escape"&&this.panel.classList.contains("galvik-intervention")){
        event.preventDefault();event.stopImmediatePropagation();
        this.panel.querySelector<HTMLButtonElement>(".live-dungeon-mode-toggle")?.click();return;
      }
      // Esc must leave the opted-in arena even when its Return button has
      // keyboard focus; the normal dungeon toolbar remains interactive.
      if(event.code==="Escape"&&this.liveArena.isActive){
        event.preventDefault();event.stopImmediatePropagation();
        this.returnToDungeonMap();
        return;
      }
      // Native World Echoes disclosure/filter controls own their keys,
      // including while an optional recorded combat introduction plays.
      if(event.target instanceof Element&&event.target.closest("#world-event-feed"))return;
      if(this.liveArena.isIntroActive &&
         (event.code==="Space"||event.code==="Enter")&&!event.repeat){
        event.preventDefault();event.stopImmediatePropagation();
        this.skipFightIntro();
        return;
      }
      if(event.code==="Tab"&&isInteractiveTarget(event.target))return;
      if(event.code==="Tab"&&this.liveArena.isIntroActive&&!event.repeat){
        event.preventDefault();event.stopImmediatePropagation();
        this.fightIntroSkipButton.focus();
        return;
      }
      if(event.code==="Tab"&&this.liveArena.isActive&&!event.repeat){
        event.preventDefault();event.stopImmediatePropagation();
        const actorId=this.liveArena.nextFocus();
        this.focusLabel.textContent="TAB focus: "+(actorId??"free camera");
        return;
      }
      if(isInteractiveTarget(event.target))return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if(event.code==="Escape"&&this.liveArena.isActive)this.returnToDungeonMap();
      else if (event.code === "KeyG" || event.code === "Escape") this.close();
      else if (event.code === "Tab" && !event.repeat) {
        if(this.replayScene&&(this.replayScene.currentReplay||this.liveHeroId||
           this.liveFloor!==null)){
          const order=[...this.replayScene.visibleFocusIds,...(this.liveFloor!==null?this.liveMonsterCards.map(c=>c.key):[]),null];
          const previous=order.indexOf(this.selectedFloorMonsterKey??this.followActor);
          const next=order[(previous+1)%order.length]??null;
          if(this.liveFloor!==null&&next&&this.liveMonsterCards.some(c=>c.key===next)){
            this.focusLiveMapMonster(next);
          }else if(this.liveFloor!==null){
            this.selectFloorHero(next);
          }else if(this.liveHeroId){
            this.followActor=next;
            const view=selectLiveSpectatorFrame(this.store.state,this.liveHeroId);
            if(view)this.paintLive(view);
          }else {this.followActor=next;this.paintPlayback();}
        }else this.centerOn(this.focus+1);
      }
      else if (event.code === "KeyR" && !event.repeat) this.resetCamera();
      else if (event.code === "Space" && !event.repeat) this.togglePlayback();
      else if (event.code === "KeyM" && !event.repeat){
        const button=this.panel.querySelector<HTMLButtonElement>(".live-audio-button");
        if(button&&!button.hidden){if(!document.body.classList.contains("live-audio-open"))button.click();this.musicToggle.focus();}
        else this.musicToggle.focus();
      }
      else {
        this.keys.add(event.code);
        if(["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE"].includes(event.code))
          this.followActor=null;
      }
    }, true);
    window.addEventListener("keyup", event => {
      if (!this.active) return;
      this.keys.delete(event.code);
      if(isInteractiveTarget(event.target))return;
      event.preventDefault(); event.stopImmediatePropagation();
    }, true);
    window.addEventListener("blur", () => this.keys.clear());
    // Both mouse buttons can orbit and tilt the floor map by dragging.
    // A stationary left click still picks a hero/combat marker as before.
    canvas.addEventListener("pointerdown",event=>{
      if(!this.active||!this.camera||this.liveArena.isActive||
        (event.button!==0&&event.button!==2))return;
      this.orbitPointer={button:event.button as 0|2,
        startX:event.clientX,startY:event.clientY,
        lastX:event.clientX,lastY:event.clientY,moved:false};
      if(event.button===2)event.preventDefault();
    },true);
    window.addEventListener("pointermove",event=>{
      if(!this.active||!this.scene||!this.camera||this.liveArena.isActive)
        return;
      const drag=this.orbitPointer;
      if(drag&&(event.buttons&(drag.button===0?1:2))){
        const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;
        drag.lastX=event.clientX;drag.lastY=event.clientY;
        if(Math.hypot(event.clientX-drag.startX,
          event.clientY-drag.startY)>4)drag.moved=true;
        if(drag.moved){
          event.preventDefault();
          const pose=this.mapPose();
          if(pose&&this.layout){
            // Mouse orbit is unrestricted; the compass preserves bearing.
            this.setMapPose(orbitDungeonMap(pose,dx,dy));
          }
          this.followActor=null;
          this.hoverTooltip.hidden=true;
        }
        return;
      }
      if(this.paintingTerrain&&event.target===this.canvas){this.paintTerrainHover(event.clientX,event.clientY);return;}
      this.terrainCursor?.setEnabled(false);
      this.showMapHover(event.clientX,event.clientY,event.target);
    },true);
    window.addEventListener("pointerup",event=>{
      const drag=this.orbitPointer;
      if(drag&&event.button===drag.button){
        if(drag.moved&&drag.button===0)this.suppressNextMapClick=true;
        if(!drag.moved&&this.paintingTerrain&&event.target===this.canvas){
          this.commitTerrain(event.clientX,event.clientY,event.button===2);
        }
        this.orbitPointer=null;
      }
    },true);
    window.addEventListener("blur",()=>{this.orbitPointer=null;});
    canvas.addEventListener("contextmenu",event=>{
      if(this.active&&!this.liveArena.isActive)event.preventDefault();
    },true);
    canvas.addEventListener("pointerleave",()=>{
      this.hoverTooltip.hidden=true;hideHeroHover();this.terrainCursor?.setEnabled(false);this.terrainHoverKey="";
    });
    // Use the same spectator mouse-flight contract as Level-6, but only
    // after opting into the actual 3D fight. Map picking stays untouched.
    canvas.addEventListener("pointerdown",()=>{
      if(!this.active||!this.liveArena.isActive||
         this.liveArena.isIntroActive)return;
      if(document.pointerLockElement!==canvas)void canvas.requestPointerLock();
    },true);
    document.addEventListener("mousemove",event=>{
      if(!this.active||!this.liveArena.isActive||
         document.pointerLockElement!==canvas)return;
      this.liveArena.turnCamera(event.movementX,event.movementY);
    },true);
    window.addEventListener("wheel", event => {
      if (!this.active || !this.camera || this.liveArena.isActive) return;
      if(isInteractiveTarget(event.target))return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const pose=this.mapPose();
      if(pose)this.setMapPose(zoomDungeonMap(pose,event.deltaY));
      this.followActor=null;
    }, {capture:true,passive:false});
  }

  get isActive() { return this.active; }
  get isWatchingLive() { return this.active&&(this.liveFloor!==null||this.liveHeroId!==null); }
  /** One shared LIVE map surface. Archive and combat arena are separate viewers. */
  get liveMapFloor():SpatialDungeonFloor|null {
    return this.active&&!this.liveArena.isActive?this.liveFloor:null;
  }
  get liveMapFrame():LiveFloorSpectatorFrame|null{
    const cached=this.liveFloorProjectionCache;
    return cached&&cached.floor===this.liveMapFloor?cached.view:null;
  }
  /** Both modules share one explicit wide reset; changing mode never calls it. */
  private fitLiveMap():void{
    const from=this.mapPose();
    if(this.liveMapFloor===null||!this.layout||!from)return;
    this.selectFloorHero(null);
    const distance=Math.min(115,Math.max(this.layout.width,this.layout.height)*TILE_SIZE*1.39);
    this.setMapPose({x:0,z:0,yaw:DUNGEON_NORTH_YAW,pitch:DUNGEON_DEFAULT_PITCH,distance});
  }
  /** Locate a committed encounter without opening a new arena or issuing orders. */
  focusLiveMapEncounter(floor:SpatialDungeonFloor,id:string):boolean{
    if(this.liveMapFloor===null)return false;
    if(this.liveFloor!==floor&&!this.startFloor(floor))return false;
    const view=selectLiveFloorSpectatorFrame(this.store.state,floor);
    const fight=view?.fights.find(entry=>entry.id===id);
    const pose=this.mapPose();
    if(!fight||!this.layout||!pose)return false;
    this.selectFloorHero(null);
    this.liveFloorFightId=id;this.fightLocator.value=id;
    const target=getWorld(this.layout,fight);
    this.setMapPose({...pose,x:target.x,z:target.z});
    this.focusLabel.textContent="Focused LIVE encounter · ("+fight.x+", "+fight.z+")";
    return true;
  }
  get currentScene(): Scene | null {
    return this.active?(this.liveArena.currentScene??this.scene):null;
  }
  get map(): DungeonLayout | null { return this.layout; }
  /** Isolated preview diagnostics: no new observer state or gameplay writes. */
  inspectHqPreview(){
    const scene=this.scene;
    return {active:this.active,floor:this.liveFloor,worldTick:this.store.state.worldClock.tick,
      candidates:this.replayScene?.inspectHqFloorCandidates()??[],detail:this.replayScene?.inspectHqDetail()??null,
      mapResources:scene?{meshes:scene.meshes.length,skeletons:scene.skeletons.length,
        transforms:scene.transformNodes.length,groups:scene.animationGroups.length,
        activeHqAnchors:scene.transformNodes.filter(n=>/^dungeon-hq-[0-9]+:anchor$/.test(n.name)).length}:null,
      arena:this.liveArena.isActive?this.liveArena.inspectHqPreview():[]};
  }

  /** Authoritative UI floor selection shared with Galvik's physical
   * table. The diorama consumes the same LIVE projection contract, but owns
   * neither spectator cameras nor gameplay state. */
  get selectedLiveFloor():SpatialDungeonFloor{
    const selected=Number(this.floorSelector.value);
    return LIVE_SPECTATOR_FLOORS.find(floor=>floor===selected)??1;
  }

  /** Position the read-only floor rail/minimap below the actual toolbar,
   * including when the hero locator wraps, fonts change or the window resizes.
   * This is presentation only; no game-world simulation work is scheduled. */
  private alignHudPanels():void {
    if(this.panel.hidden)return;
    const bottom=this.toolbar.getBoundingClientRect().bottom;
    if(bottom>0){
      const top=Math.ceil(bottom+12)+"px";
      this.panel.style.setProperty("--dungeon-panels-top",top);
      document.body.style.setProperty("--world-hero-dungeon-top",top);
    }
  }

  open(initialReplayId?:string,entryFloor:SpatialDungeonFloor=1): void {
    if (this.active || document.querySelector("dialog[open]") ||
      document.body.classList.contains("arena-active")) return;
    this.shopCamera.detachControl();
    if (document.pointerLockElement) void document.exitPointerLock();
    this.active = true;
    this.keys.clear();
    document.body.classList.add("dungeon-active");
    this.panel.hidden = false;
    this.alignHudPanels();
    // Build the final floor immediately. Creating a throwaway Floor 7
    // scene here would stall the single cinematic handoff for no reason.
    this.layout = liveExpeditionLayout(this.store.state,initialReplayId?7:entryFloor);
    this.createScene(this.layout);
    this.refreshReplaySelector(initialReplayId,entryFloor);
    // LIVE floor overview is the default. Archive opens only intentionally.
    if (this.replayScene?.currentReplay) this.replaySelector.focus();
    else this.floorControls.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    this.sceneChanged(true);
  }

  /** Exact match-frame entry: no default-floor frame is ever rendered.
   * Keep this distinct from replay, hero and world-event navigation. */
  openTableObservation(
    floor:SpatialDungeonFloor,pose:DungeonMapPose,
  ):boolean{
    if(this.active||!LIVE_SPECTATOR_FLOORS.includes(floor))return false;
    this.open(undefined,floor);
    if(!this.active||this.liveFloor!==floor)return false;
    this.followActor=null;
    this.setMapPose(pose);
    this.focusLabel.textContent="GALVIK'S TABLE · LIVE Floor "+floor;
    return true;
  }

  /** During the short scene handoff only the read-only map camera moves.
   * All world actor positions, floor selections and game state stay fixed. */
  setTableObservationPose(pose:DungeonMapPose):void{
    if(this.active&&this.liveFloor!==null&&!this.liveArena.isActive)
      this.setMapPose(pose);
  }

  /** Enter through an explicit Board choice. Do not make remote hero
   * vitality or location available to the ordinary shop HUD. */
  openLive(heroId:string):boolean {
    const view=selectLiveSpectatorFrame(this.store.state,heroId);
    if(!view)return false;
    if(!this.active)this.open();
    return this.active&&this.startFloor(view.floor,heroId);
  }

  /** World Echoes jumps to the ACTUAL event tile, not wherever that
   * adventurer may have wandered by the time the toast is clicked. */
  openFloorSite(floor:number,x:number,z:number):boolean{
    if(!LIVE_SPECTATOR_FLOORS.some(value=>value===floor))return false;
    const layout=liveExpeditionLayout(this.store.state,floor);
    if(!Number.isInteger(x)||!Number.isInteger(z)||
       x<0||z<0||x>=layout.width||z>=layout.height||
       tileAt(layout,x,z)==="wall")return false;
    if(!this.active)this.open();
    if(!this.active||!this.startFloor(floor as SpatialDungeonFloor))return false;
    const pose=this.mapPose();
    if(!pose)return false;
    const target=getWorld(layout,{x,z});
    this.setMapPose({...pose,x:target.x,z:target.z});
    this.followActor=null;
    this.focusLabel.textContent="WORLD ECHO · Floor "+floor+
      " · tile ("+x+", "+z+")";
    return true;
  }

  /** A global feed click opens precisely the active recorded combat
   * authority. It never spawns a new Ghoul or re-simulates a completed fight. */
  openLiveEncounter(fightId:string):boolean {
    const encounter=this.store.state.liveDungeon.combats.find(f=>f.id===fightId);
    const boss=this.store.state.liveDungeon.partyBossCombat;
    const floor=encounter?.encounter.floor??(boss?.id===fightId?10:null);
    if(floor===null)return false;
    if(!this.active)this.open();
    if(!this.active||!this.startFloor(floor))return false;
    this.watchFloorCombat(fightId);
    return this.liveArena.isActive&&this.liveArena.observedFightId===fightId;
  }

  /** Reopen the actual committed multi-hero Cave Troll fight. No reroll,
   * no invented survivor or present-day party equipment leakage.
   * Playback samples saved 60Hz frames in the existing 3D group arena.
   */
  openRecordedPartyBoss(eventId:string):boolean{
    const event=this.store.state.events.find(e=>e.id===eventId);
    const tape=event?.partyBossReplay;
    if(!tape?.frames.length)return false;
    if(!this.active)this.open();
    if(!this.active||!this.startFloor(10))return false;
    const view:CombatArenaView={
      heroes:tape.actors.filter(actor=>actor.team==="heroes").map(actor=>({
        id:actor.id,
        role:actor.role==="monster"?"DPS":actor.role,
        equipment:actor.equipment??{weapon:null,armor:null},
        health:actor.hp,
      })),
      combat:{
        id:"archived-party-boss:"+eventId,
        featureId:"cave-troll",x:0,z:0,
        actors:tape.actors,frame:tape.frames[0],
        frames:tape.frames,cues:tape.cues,outcome:tape.outcome,
      },
    };
    if(!this.liveArena.watch(view,"recorded"))return false;
    // A completed recording is not affected by the changing LIVE floor.
    this.clearHeroStrip();
    this.liveFloor=null;this.liveHeroId=null;
    this.liveFloorFightId=null;this.liveFloorProjectionCache=null;
    this.archivedPartyBoss={view,time:0};
    this.playbackControls.hidden=false;
    this.playbackStatus.textContent="Recorded party encounter";
    this.battleHeader("recorded",10);
    this.paintTransport(0,this.bossDuration());
    this.playing=true;
    this.enterFightSoundtrack(tape.actors);
    this.paintCombatIntro();
    this.watchCombatButton.hidden=true;
    this.returnCombatButton.hidden=false;
    this.panel.dataset.liveCombatMode="arena";
    this.modeDescription.textContent="ARCHIVED FLOOR 10 · CAVE TROLL PARTY · "+
      "true committed combat footage (read-only)";
    this.returnCombatButton.focus();
    return true;
  }

  /** A won fight in World Echoes opens the actual, immutable saved
   * encounter at its FIRST recorded frame. Do not simulate it a second time
   * or open a now-unrelated live fight at the same dungeon location. */
  openRecordedCombat(eventId:string,featureId:string,siteCycle=0):boolean{
    const tape=this.availableReplays().find(entry=>entry.id===eventId)?.record;
    if(!tape)return false;
    const timeline=buildDungeonPlayback(tape);
    const segment=timeline.segments.find(item=>item.kind==="combat"&&
      item.encounter?.featureId===featureId&&
      (item.encounter.siteCycle??0)===siteCycle&&
      item.encounter.combat.outcome==="heroes"&&
      item.encounter.combat.frames.length>0);
    if(!segment)return false;
    const start=segment.start+Math.min(.001,(segment.end-segment.start)/2);
    if(!this.openReplayAt(eventId,start))return false;
    this.playing=true;
    this.watchRecordedCombat();
    return this.liveArena.isActive;
  }

  /** An explicit death notice opens the REAL fatal battle from its first
   * saved frame. Trap-only deaths show the real recorded expedition instead.
   * No dungeon clock, fight state, RNG or hero is ever replay-simulated. */
  openDeathReplay(eventId:string,heroId:string):boolean{
    const tape=this.availableReplays().find(entry=>entry.id===eventId)?.record;
    if(!tape||tape.heroId!==heroId)return false;
    const timeline=buildDungeonPlayback(tape);
    const fatal=timeline.segments.find(segment=>segment.kind==="combat"&&
      segment.encounter?.combat.frames.some(frame=>
        frame.actors.some(actor=>actor.id===heroId&&actor.hp<=0)));
    const start=fatal?Math.min(fatal.end-.001,fatal.start+.001):0;
    if(!this.openReplayAt(eventId,start))return false;
    this.playing=true;
    if(fatal){
      this.watchRecordedCombat();
      return this.liveArena.isActive;
    }
    this.paintPlayback();
    return true;
  }

  /** Open exactly one already committed tape and seek solely its LOCAL
   * playback clock. This is deliberately independent of shared world time. */
  openReplayAt(id:string,seconds=0):boolean {
    if(!this.availableReplays().some(entry=>entry.id===id))return false;
    if(!this.active)this.open(id);
    else this.selectReplay(id);
    if(!this.active||this.replaySelector.value!==id||
       !this.replayScene?.currentReplay)return false;
    this.playbackTime=Math.max(0,Math.min(this.replayScene.duration,seconds));
    this.playing=false;
    this.paintPlayback();
    return true;
  }

  close(): void {
    if (!this.active) return;
    this.active = false;
    this.clearHeroStrip();
    this.keys.clear();
    this.orbitPointer=null;
    this.hoverTooltip.hidden=true;
    this.mapStatus.hidden=true;
    document.body.classList.remove("dungeon-active","live-audio-open");
    this.panel.querySelector(".live-audio-button")?.setAttribute("aria-expanded","false");
    this.panel.hidden = true;
    this.replayScene?.dispose();
    this.replayScene=null;
    this.playing=false;
    this.archivePlayingBeforeIntro=false;
    this.archivedPartyBoss=null;
    this.followActor=null;
    this.liveHeroId=null;
    this.liveFloor=null;this.liveFloorFightId=null;
    this.mapStatus.hidden=true;
    this.selectedFloorHeroId=null;this.heroDetailPanel.hidden=true;
    this.minimap.tabIndex=-1;
    this.fightLocatorLabel.hidden=true;
    this.fightLocator.value="";
    this.fightLocatorSignature="";
    this.liveFloorProjectionCache=null;
    this.liveWorldTick=-1;
    this.liveProjectionCache=null;
    this.leaveLiveCombat(false);
    this.liveCombatPanel.hidden=true;
    this.scene?.dispose();
    this.scene = null;
    this.rewardFeedback=null;
    this.camera = null;
    this.layout = null;
    this.landmarks = [];
    this.sceneChanged(false);
    this.shopCamera.attachControl(this.canvas,true);
    this.canvas.focus();
  }

  private paintCameraFootprint():void{
    if(this.liveFloor===null||this.liveArena.isActive||!this.camera||!this.layout){
      this.cameraFootprint.style.display="none";return;
    }
    const pose=this.mapPose();if(!pose)return;
    const layout=this.layout,aspect=this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight());
    const signature=JSON.stringify([layout.width,layout.height,pose,this.camera.fov,aspect]);
    this.cameraFootprint.style.display="block";
    if(signature===this.cameraFootprintSignature)return;
    this.cameraFootprintSignature=signature;
    const footprint=dungeonCameraFootprint(pose,this.camera.fov,aspect,
      4*Math.max(layout.width,layout.height)*TILE_SIZE);
    const pixel=(p:{x:number;z:number})=>({
      x:p.x/TILE_SIZE+layout.width/2,y:layout.height/2-p.z/TILE_SIZE});
    const camera=pixel(footprint.camera);
    this.cameraFootprint.setAttribute("viewBox","0 0 "+layout.width+" "+layout.height);
    this.cameraFootprint.querySelector("polygon")!.setAttribute("points",
      footprint.corners.map(p=>{const c=pixel(p);return c.x+","+c.y;}).join(" "));
    const marker=this.cameraFootprint.querySelector("circle")!;
    marker.setAttribute("cx",String(camera.x));marker.setAttribute("cy",String(camera.y));
  }
  private mapPose():DungeonMapPose|null {
    return this.camera?mapPoseFromCamera(this.camera.position,
      this.camera.getTarget()):null;
  }
  private setMapPose(pose:DungeonMapPose):void{
    if(!this.camera)return;
    const p=mapCameraPosition(pose),t=mapCameraTarget(pose);
    this.camera.position.set(p.x,p.y,p.z);
    this.camera.setTarget(new Vector3(t.x,t.y,t.z));
    this.updateCompass();
    this.paintCameraFootprint();
  }
  private updateCompass():void {
    const pose=this.mapPose();
    if(!pose)return;
    this.compassNeedle.style.transform=
      "rotate("+dungeonNorthNeedleDegrees(pose.yaw)+"deg)";
    const heading=((pose.yaw*180/Math.PI)%360+360)%360;
    this.compassButton.title="North bearing · camera "+Math.round(heading)+
      "° · Click to face north · R resets full view";
  }
  /** Minimap controls are spectator camera actions only. Personal fog
   * cannot be bypassed by moving the camera to an unseen cell. */
  private minimapKnownTiles():ReadonlySet<number>|undefined|null{
    if(!this.layout||this.liveFloor===null)return null;
    if(!this.selectedFloorHeroId)return undefined;
    const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
    if(!view||!view.heroes.some(h=>h.id===this.selectedFloorHeroId))
      return null;
    return selectHeroFloorPerception(this.layout,view,
      this.selectedFloorHeroId)?.explored??null;
  }

  private focusMinimapTile(
    cell:DungeonPoint,known:ReadonlySet<number>|undefined|null,
  ):void{
    if(!this.active||this.liveFloor===null||this.liveArena.isActive||
       !this.layout||known===null||
       !isKnownMinimapCell(cell,this.layout.width,this.layout.height,known))
      return;
    const pose=this.mapPose();
    if(!pose)return;
    const target=getWorld(this.layout,cell);
    this.setMapPose({...pose,x:target.x,z:target.z});
    this.followActor=null;
    this.focusLabel.textContent="Minimap camera · Floor "+this.liveFloor+
      " · tile ("+cell.x+", "+cell.z+")";
  }

  private showMapHover(clientX:number,clientY:number,target:EventTarget|null):void{
    if(target instanceof Element&&target.closest("#dungeon-hero-strip")){
      this.hoverTooltip.hidden=true;return;
    }
    if(!this.scene||this.liveFloor===null||
       (target!==this.canvas&&target!==this.minimap)){
      this.hoverTooltip.hidden=true;hideHeroHover();return;
    }
    const layout=this.layout;
    // Room purposes are merchant overview information, never additional
    // knowledge for a selected hero or a historical tape.
    const roomLabel=(p:DungeonPoint)=>{
      if(!layout||this.selectedFloorHeroId)return "";
      const theme=this.roomThemes.get(p.z*layout.width+p.x);
      if(this.layout&&(this.layout.floor===2||this.layout.floor===3)){
        const room=this.layout.rooms.find(r=>dungeonRoomContains(layout,r,p));
        if(room)return room.id.split("-").map(s=>s[0].toUpperCase()+s.slice(1)).join(" ");
      }
      return theme?dungeonOverviewRoomLabel(theme):"";
    };
    if(target===this.minimap){
      const cell=layout&&!this.selectedFloorHeroId?minimapPointFromClient(
        clientX,clientY,this.minimap.getBoundingClientRect(),layout.width,layout.height):null;
      this.showMapTooltip(cell?roomLabel(cell):"",clientX,clientY);
      return;
    }
    const rect=this.canvas.getBoundingClientRect();
    const hit=this.scene.pick(clientX-rect.left,clientY-rect.top,mesh=>
      mesh.isEnabled()&&mesh.isVisible&&mesh.isPickable&&(
        typeof mesh.metadata?.floorHeroId==="string"||
        typeof mesh.metadata?.fallenHeroId==="string"||
        typeof mesh.metadata?.spectatorFeatureId==="string"||
        typeof mesh.metadata?.dungeonStairwayId==="string"||
        mesh.metadata?.abstractBattle===true));
    const meta=hit?.pickedMesh?.metadata;
    const view=this.liveFloorProjectionCache?.view;
    let label="";
    if(typeof meta?.fallenHeroId==="string"){
      const id=meta.fallenHeroId as string,state=this.store.state;
      const hero=state.adventurers.find(h=>h.id===id),body=state.fallenHeroes.find(b=>b.heroId===id);
      if(body&&hero&&this.showInspectorHover("corpse:"+JSON.stringify([id,hero.gold,hero.inventory,hero.equipment,state.uniqueRelics,state.corpseRecovery?.heroId]),()=>renderCorpseCard(state,id),clientX,clientY))return;
    }else if(typeof meta?.floorHeroId==="string"){
      const hero=view?.heroes.find(h=>h.id===meta.floorHeroId);
      if(hero)hoverHeroId(hero.id,clientX,clientY);
      this.hoverTooltip.hidden=true;
      return;
    }else if(typeof meta?.dungeonStairwayId==="string"){
      label=String(meta.label);
    }else if(typeof meta?.spectatorFeatureId==="string"&&this.layout){
      const feature=this.layout.features.find(f=>f.id===meta.spectatorFeatureId);
      const spent=view?.resolved.includes(feature?.id??"")??false;
      if(feature&&(!spent||feature.kind!=="monster")){
        const context=feature.kind==="treasure"&&!spent?roomLabel(feature):"";
        const card=feature.kind==="monster"&&!this.selectedFloorHeroId?this.liveMonsterCards.find(c=>c.siteId===feature.id):undefined;
        if(card){this.showMonsterCardHover(card,clientX,clientY);return;}
        label=(feature.subtype==="unique-relic"?(spent?"RELIC · Recovered":"THE FORGOTTEN CRYSTAL"):feature.kind==="treasure"?(spent?"CHEST · Empty":"CHEST · Unlooted"):
          feature.kind==="trap"?(spent?"TRAP · Triggered":"TRAP · Armed"):
          "GHOUL · Spawn Site")+" · Tile "+feature.x+", "+feature.z+
          (context?" · "+context:"");
        if(feature.kind==="monster"&&view){
          const monster=view.monsters?.find(m=>m.id===feature.id);
          const fight=view.fights.find(f=>f.featureId===feature.id);
          if(monster&&this.layout.floor<10){
            const source={x:monster.homeX,z:monster.homeZ};
            const profile=ghoulSiteCombatProfile(this.layout,source,monster.siteCycle);
            const count=monster.packHp?.filter(hp=>hp>0).length??observedGhoulPackSize(this.layout,source,monster.siteCycle);
            const actual=fight?.actors.filter(a=>a.team==="monsters"&&(fight.frame.actors.find(f=>f.id===a.id)?.hp??a.hp)>0);
            const remainingHp=actual?.map(a=>fight!.frame.actors.find(f=>f.id===a.id)?.hp??a.hp)??monster.packHp?.filter(hp=>hp>0);
            const selected=view.heroes.find(h=>h.id===this.selectedFloorHeroId);
            const ids=selected?.partyMemberIds.length?selected.partyMemberIds:selected?[selected.id]:[];
            const group=this.store.state.adventurers.filter(h=>ids.includes(h.id)&&h.health>0);
            const assessment=group.length&&!fight?"\nAI · "+(canGroupChallengeVisiblePacks(group,this.layout,[monster])?"Willing to engage":"Risk too high")+
              " · "+group.length+" hero"+(group.length===1?"":"es")+" / "+
              group.filter(h=>!!equipmentEffects(h.role,h.equipment).weapon).length+" armed"+
              " · Lowest HP "+Math.round(100*Math.min(...group.map(h=>h.health/heroProgression(h).maxHealth)))+"%"+
              (group.some(h=>h.traits.includes("careful"))?" · Careful member":"")+
              (group.some(h=>h.traits.includes("reckless"))?" · Reckless member":""):"";
            label=(isEliteGhoulSite(this.layout,source,monster.siteCycle)?"ELITE GHOUL":"GHOUL PACK")+
              " · "+(actual?.length??count)+((actual?.length??count)===1?" enemy":" enemies")+
              " · "+monster.mode+"\\n"+(actual?"Living arena actors":monster.packHp?"Persistent surviving pack":"Authored pack (arena space may reduce count)")+
              " · "+(actual?.[0]?.maxHp??profile.maxHp)+" max HP each"+(remainingHp?" · Current HP "+remainingHp.map(hp=>Math.round(hp)).join(" / "):"")+" · "+(actual?.[0]?.damage??profile.damage)+
              " DMG · "+(actual?.[0]?.armor??profile.armor)+" ARM"+assessment;
          }
        }
      }
    }else if(meta?.abstractBattle===true){
      const fight=view?.fights.find(f=>f.featureId===meta.spectatorFeatureId||f.id===meta.fightId);
      const foes=fight?.actors.filter(a=>a.team==="monsters");
      label=foes?.length?"LIVE FIGHT · "+foes.length+" enemies\n"+foes.map(a=>{
        const current=fight!.frame.actors.find(f=>f.id===a.id);
        return (current?.hp??a.hp)+"/"+a.maxHp+" HP · "+a.damage+" DMG · "+a.armor+" ARM";
      }).join("\n")+"\nClick to watch the actual arena":"LIVE FIGHT · Click to watch the actual arena";
    }else if(!this.selectedFloorHeroId){
      // Feature/hero picks retain precedence; terrain is a fallback only.
      const terrain=this.scene.pick(clientX-rect.left,clientY-rect.top,mesh=>
        mesh.isVisible&&mesh.isEnabled()&&mesh.metadata?.overviewRoomTile===true);
      const cell=terrain?.pickedMesh?.metadata?.roomCell as DungeonPoint|undefined;
      if(cell){this.showMapTooltip(roomLabel(cell),clientX,clientY,true);return;}
    }
    this.showMapTooltip(label,clientX,clientY);
  }

  private showMapTooltip(label:string,clientX:number,clientY:number,terrain=false):void{
    // Bare tiles use a stable caption above the dock so they never cover actors under the cursor.
    this.hoverTooltip.classList.toggle("live-room-caption",terrain);
    this.hoverTooltip.classList.remove("monster-tooltip","terrain-brush-caption");
    hideHeroHover();
    this.hoverTooltip.hidden=!label;
    if(!label)return;
    if(this.hoverTooltip.textContent!==label)this.hoverTooltip.textContent=label;
    if(!terrain)this.placeMapHover(clientX,clientY);
  }

  private createScene(layout: DungeonLayout): void {
    this.replayScene?.dispose();
    this.replayScene=null;
    this.scene?.dispose();
    const scene = new Scene(this.engine);
    this.scene = scene;
    this.wallbreakerEffects=[];this.terrainCursor=null;this.terrainCursorMaterial=null;this.terrainHoverKey="";
    this.tutorialVisuals=setupTutorialDungeonVisuals(scene,layout.floor,p=>getWorld(layout,p),()=>{this.sfx?.play("relic-lightning");this.sfx?.play("hero-death");});
    this.rewardFeedback=createFloatingRewardFeedback(scene);
    scene.clearColor = new Color4(0.025,0.033,0.030,1);
    const camera = new UniversalCamera("dungeon-camera",
      new Vector3(0,66,-22), scene);
    this.camera = camera;
    camera.minZ = 0.1;
    camera.maxZ = 500;
    camera.fov = 0.92;
    camera.setTarget(Vector3.Zero());
    scene.activeCamera = camera;
    this.updateCompass();

    const ambient = new HemisphericLight("dungeon-ambient",new Vector3(0,1,0),scene);
    ambient.intensity = layout.floor===3?GALLERY_OBSERVER_AMBIENT:layout.floor===2?.55:.72;
    ambient.groundColor=layout.floor===3?new Color3(.29,.34,.43):new Color3(.17,.21,.23);
    if(layout.floor===3)ambient.diffuse=new Color3(.62,.77,1);
    const makeMat=(id:string,hex:string,emissive=false) => {
      const mat=new StandardMaterial(id,scene);
      mat.diffuseColor=Color3.FromHexString(hex);
      mat.specularColor=new Color3(0.055,0.055,0.065);
      if(emissive) mat.emissiveColor=Color3.FromHexString(hex).scale(0.55);
      return mat;
    };
    // Spectator geometry uses the SAME authored stone/flagstone textures as
    // Galvik's main cave, cellar and excavated passages. Room tint preserves
    // the existing room/corridor readability without an alternate stone art.
    const cave=getDungeonSurfaces(scene);
    const rock=cave.stone;
    const floor=cave.floor;
    // DynamicTexture.clone does not guarantee copying its painted canvas.
    // Use the same baked texture as corridors and Galvik's Table.
    const roomArt=dungeonRoomArtPlan(layout);
    const roomThemes=dungeonRoomTileThemes(layout,roomArt);
    this.roomThemes=roomThemes;
    const roomStone=new Map(ROOM_THEMES.map(theme=>{
      const mat=new StandardMaterial("dungeon-room-flagstone-"+theme,scene);
      mat.diffuseTexture=floor.diffuseTexture;
      mat.bumpTexture=floor.bumpTexture;
      mat.diffuseColor=new Color3(...ROOM_SURFACE_TINTS[theme]);
      mat.specularColor=floor.specularColor.clone();
      mat.specularPower=floor.specularPower;
      mat.ambientColor=floor.ambientColor.clone();
      return [theme,mat] as const;
    }));
    const featurePaint=createDungeonFeaturePalette(scene);
    const ghoulIcon=createGhoulMapIconMaterial(scene);
    const ghoulMarkerMat=makeMat("dungeon-3d-ghoul-site-hitbox","#442d26");
    ghoulMarkerMat.alpha=0;
    const underlay=MeshBuilder.CreateBox("dungeon-foundation",{
      width:layout.width*TILE_SIZE,height:0.35,depth:layout.height*TILE_SIZE,
    },scene);
    underlay.position.y=-0.25;
    underlay.material=makeMat("dungeon-underlay","#171b20");

    // Instances share GPU buffers. Each layout cell is an actual rendered tile,
    // while the exact same tile map can later drive physical navigation.
    const wallPrefab=MeshBuilder.CreateBox("dungeon-wall-template",{
      width:TILE_SIZE-0.025,height:WALL_HEIGHT,depth:TILE_SIZE-0.025,
    },scene);
    // Recede the cut surface into shadow. Colour only the upward face of
    // the instanced source so the exposed wall keeps its shared stone relief.
    const normals=wallPrefab.getVerticesData(VertexBuffer.NormalKind)!;
    const colours:number[]=[];
    for(let i=1;i<normals.length;i+=3)
      if(normals[i]>.9)colours.push(...(layout.floor===3?[.41,.43,.50,1]:[.32,.33,.40,1]));
      else colours.push(1,1,1,1);
    wallPrefab.setVerticesData(VertexBuffer.ColorKind,colours);
    wallPrefab.material=rock;
    wallPrefab.isPickable=false;
    const floorPrefab=MeshBuilder.CreateBox("dungeon-floor-template",{
      width:TILE_SIZE,height:0.09,depth:TILE_SIZE,
    },scene);
    floorPrefab.material=floor;
    const roomPrefabs=new Map(ROOM_THEMES.map(theme=>{
      const mesh=MeshBuilder.CreateBox(theme==="hall"?"dungeon-room-template":"dungeon-room-template-"+theme,{
        width:TILE_SIZE,height:0.10,depth:TILE_SIZE,
      },scene);
      mesh.material=roomStone.get(theme)!;
      mesh.position.y=-900;
      return [theme,mesh] as const;
    }));
    const replayTiles:DungeonTileMesh[]=[];
    const replayMarkers:DungeonMarkerMesh[]=[];
    const replayDecorations:DungeonRoomDecoration[]=[];
    // Keep source geometry enabled off-map: Babylon instances depend on
    // their source mesh remaining visible even when individual tiles are fogged.
    wallPrefab.position.y=-900;
    floorPrefab.position.y=-900;
    const lighting=galleryLightingPlan(layout);
    const lightGroups=new Map<string,Mesh>(),sourceMembers=new Map<number,import("@babylonjs/core/Meshes/abstractMesh").AbstractMesh[]>();
    // Only groups with identical light lists share one instanced draw. The
    // scene-local prototype (not only the instances) must receive its lights.
    const createTile=(prefab:Mesh,name:string,cell:number)=>{
      const sources=lighting.get(cell)??[];
      let source=prefab;
      if(sources.length){
        const key=prefab.name+":"+sources.join("-");
        source=lightGroups.get(key)!;
        if(!source){
          source=prefab.clone("gallery-batch-"+key)!;
          source.position.y=-900;source.isPickable=false;
          lightGroups.set(key,source);
          for(const id of sources){
            const members=sourceMembers.get(id)??[];members.push(source);sourceMembers.set(id,members);
          }
        }
      }
      const mesh=source.createInstance(name);
      for(const id of sources)sourceMembers.get(id)!.push(mesh);
      return mesh;
    };
    let walls=0,corridors=0,roomTiles=0;
    for(let z=0;z<layout.height;z++)for(let x=0;x<layout.width;x++) {
      const kind=tileAt(layout,x,z);
      const pos=getWorld(layout,{x,z});
      if(kind==="wall") {
        const mesh=createTile(wallPrefab,"dungeon-wall-"+x+"-"+z,z*layout.width+x);
        mesh.position.set(pos.x,WALL_HEIGHT/2,pos.z);mesh.isPickable=true;mesh.metadata={terrainCell:{x,z}};
        const seal=layout.pilot?.walls.find(w=>w.x===x&&w.z===z);
        if(seal){
          const glyph=MeshBuilder.CreateBox("pilot-wall-"+seal.id,{width:TILE_SIZE*.76,height:.12,depth:TILE_SIZE*.76},scene);
          glyph.position.set(pos.x,WALL_HEIGHT+.08,pos.z);glyph.material=makeMat("seal-"+seal.id,"#b58a57",true);
          glyph.metadata={pilotWallId:seal.id,terrainCell:{x,z}};glyph.isPickable=true;
          replayTiles.push({x,z,mesh:glyph});
        }
        replayTiles.push({x,z,mesh});
        walls++;
      } else {
        const useRoom=kind==="room";
        const prefab=useRoom?roomPrefabs.get(roomThemes.get(z*layout.width+x)??"hall")!:floorPrefab;
        const mesh=createTile(prefab,
          "dungeon-"+(useRoom?"room":"corridor")+"-tile-"+x+"-"+z,z*layout.width+x);
        if(useRoom){
          roomTiles++;
          mesh.metadata={overviewRoomTile:true,roomCell:{x,z}};
        }else corridors++;
        mesh.position.set(pos.x,0,pos.z);mesh.isPickable=true;mesh.metadata={...mesh.metadata,terrainCell:{x,z}};
        replayTiles.push({x,z,mesh});
      }
    }
    // Actual supernatural lanterns and scoped warm point lights. Ambient
    // applies only to the spectator, never to hero sight or saved knowledge.
    if(layout.gallery?.sources){
      const gold=makeMat("gallery-light-orb","#ffd38a",true);gold.disableLighting=true;
      gold.emissiveColor=new Color3(1,.66,.23);
      const brass=makeMat("gallery-lantern-brass","#b89151");brass.specularColor=new Color3(.3,.22,.11);
      for(const cell of layout.gallery.sources){
        const x=cell%layout.width,z=Math.floor(cell/layout.width),p=getWorld(layout,{x,z});
        const part=(mesh:Mesh,y:number,mat:StandardMaterial)=>{
          mesh.position.copyFrom(p);mesh.position.y=y;mesh.material=mat;mesh.isPickable=false;
          replayTiles.push({x,z,mesh});return mesh;
        };
        const orb=part(MeshBuilder.CreateSphere("gallery-light-source-"+cell,{diameter:.58,segments:12},scene),1.45,gold);
        // A small floating cage, not an invisible point or black floor decal.
        for(const [suffix,y] of [["base",1.14],["crown",1.76]] as const)
          part(MeshBuilder.CreateCylinder("gallery-lantern-"+suffix+"-"+cell,{diameter:.75,height:.12,tessellation:10},scene),y,brass);
        for(let i=0;i<4;i++){
          const rail=part(MeshBuilder.CreateBox("gallery-lantern-rib-"+cell+"-"+i,{width:.066,height:.63,depth:.066},scene),1.45,brass);
          rail.position.x+=Math.cos(i*Math.PI/2)*.34;rail.position.z+=Math.sin(i*Math.PI/2)*.34;
        }
        const light=new PointLight("gallery-source-light-"+cell,orb.position.clone(),scene);
        light.diffuse=new Color3(1,.67,.29);light.intensity=3.1;light.range=TILE_SIZE*3.85;
        light.includedOnlyMeshes=sourceMembers.get(cell)??[];
        // An emitter whose neighbors are all covered by closer lights must
        // not become a globally scoped light (Babylon empty-list semantics).
        if(!light.includedOnlyMeshes.length)light.setEnabled(false);
      }
    }
    // Shared presentation plan; feature markers and geometry remain canonical.
    for(const plan of roomArt)
      replayDecorations.push(layout.floor===2||layout.floor===3?
        createTerrainBiomeRoomArt(scene,plan,getWorld(layout,plan.room),layout.floor):
        createDungeonRoomArt(scene,plan,getWorld(layout,plan.room)));
    if(layout.floor!==2&&layout.floor!==3)for(const plan of dungeonPassageArtPlan(layout))
      replayDecorations.push(createDungeonPassageArt(scene,plan,getWorld(layout,plan.cell)));
    const ghoulSites:GhoulMapSite[]=[];
    for(const feature of layout.features){
      const pos=getWorld(layout,feature);
      if(feature.kind==="treasure"){
        const chest=createReadableDungeonChest(
          scene,feature,pos,featurePaint);
        replayMarkers.push({id:feature.id,x:feature.x,z:feature.z,
          kind:feature.kind,mesh:chest});
      } else if(feature.kind==="trap"){
        const plate=createReadableDungeonTrap(
          scene,feature,pos,featurePaint);
        replayMarkers.push({id:feature.id,x:feature.x,z:feature.z,
          kind:feature.kind,mesh:plate});
      } else {
        // A genuinely three-dimensional Tripo Ghoul replaces the illustrated
        // fallback when the single shared scene GLB is ready. The root keeps
        // the SAME saved feature ID, picks and subjective fog semantics.
        const root=MeshBuilder.CreateBox("dungeon-monster-"+feature.id,
          {width:1.65,height:.07,depth:1.65},scene);
        root.position.set(pos.x,.33,pos.z);
        root.material=ghoulMarkerMat;
        root.isPickable=true;root.checkCollisions=false;
        root.metadata={spectatorFeatureId:feature.id,
          spectatorFeatureKind:"monster",subtype:feature.subtype,
          visualKind:"loading-authored-ghoul",
          label:"Ghoul spawn · shared authored 3D model"};
        const fallback=MeshBuilder.CreatePlane("ghoul-fallback-"+feature.id,
          {width:1.75,height:1.75},scene);
        fallback.parent=root;
        fallback.rotation.x=-Math.PI/2;
        fallback.position.y=.025;
        fallback.material=ghoulIcon;
        fallback.isPickable=false;
        fallback.checkCollisions=false;
        replayMarkers.push({id:feature.id,x:feature.x,z:feature.z,
          kind:feature.kind,mesh:root});
        ghoulSites.push({id:feature.id,root,fallback});
      }
    }
    // Real entrance and staircase sites share the EXISTING dungeon tile
    // coordinates and the replay scene's personal fog-of-war handling.
    const stairs=dungeonFloorStairways(layout);
    for(const stair of stairs){
      const mesh=createDungeonStairwayProp(scene,stair,getWorld(layout,stair));
      replayMarkers.push({id:stair.id,x:stair.x,z:stair.z,
        kind:"stair-"+stair.kind,mesh});
    }
    // This is purely presentation. No GLB load advances world time or
    // instantiates a second combat AI; the existing marker roots still own
    // LIVE visibility, saved site resolution and player tooltips.
    const ghoulMap=new GhoulMapInstances(scene,ghoulSites);
    // A recognizable hero at the entrance is strictly a static reference model.
    // Only authored map poses move; dungeon steps remain saved and authoritative.
    const hero=this.store.state.adventurers.find(h=>h.status==="at-shop"&&h.health>0)
      ?? this.store.state.adventurers.find(h=>h.health>0);
    let reference:HeroVisual|null=null;
    if(hero) {
      const model=createHeroVisual(scene,{
        id:hero.id,role:hero.role,equipment:hero.equipment,
      },"dungeon-reference-"+hero.id);
      const pos=getWorld(layout,layout.entrance);
      model.root.position.set(pos.x,0.10,pos.z);
      model.root.metadata={...model.root.metadata,previewOnly:true};
      reference=model;
    }
    this.landmarks=[
      ...stairs.map(stair=>({name:stair.label,point:stair})),
      ...roomArt.map(plan=>({name:layout.floor===2||layout.floor===3?plan.room.id.split("-").map(s=>s[0].toUpperCase()+s.slice(1)).join(" "):ROOM_THEME_NAMES[plan.theme],point:plan.room})),
      ...layout.features.map(f=>({name:f.kind+" ("+f.subtype+")",point:f})),
    ];
    this.focus=0;
    this.seedLabel.textContent="Layout seed: "+layout.seed.toString(16).padStart(8,"0");
    this.summary.textContent=layout.rooms.length+" rooms · "+walls+" walls · "+
      corridors+" corridors · "+roomTiles+" room tiles · "+
      layout.features.filter(f=>f.kind==="monster").length+" monster spawns · "+
      layout.features.filter(f=>f.kind==="treasure").length+" treasures · "+
      layout.features.filter(f=>f.kind==="trap").length+" traps";
    this.replayScene=new DungeonReplayScene(scene,camera,layout,
      replayTiles,replayMarkers,replayDecorations,reference,this.minimap,
      ghoulMap,roomThemes,import.meta.env.VITE_HQ_SHOP_PREVIEW==="1",
      createChamberAtmosphere(scene,layout,roomArt));
    this.drawMinimap(layout);
    this.centerOn(0);
  }

  private availableReplays(): {id:string;record:SpatialDungeonReplay;name:string}[] {
    // Both early floors and Floor 7 are recorded by the SAME spatial engine.
    // Outcomes remain sealed in this selection list.
    return this.store.state.events.filter(e=>
      e.type==="dungeon-live"&&!!e.dungeonReplay)
      .reverse().map(e=>({
        id:e.id,record:e.dungeonReplay!,
        name:this.store.state.adventurers.find(h=>h.id===e.adventurerId)?.name ??
          e.adventurerId ?? "Unknown hero",
      }));
  }
  private refreshReplaySelector(
    initialReplayId?:string,entryFloor:SpatialDungeonFloor=1,
  ):void {
    const replays=this.availableReplays();
    this.replaySelector.replaceChildren();
    const preview=new Option("Layout preview (full development map)","preview");
    this.replaySelector.add(preview);
 // LIVE actor choices belong to the floor map, not the archive selector.
    for(const entry of replays){
      this.replaySelector.add(new Option(
        "Day "+entry.record.day+" · F"+entry.record.floor+" · "+entry.name+
        (entry.record.partyMemberIds?.length
          ?" · Temporary Party ("+entry.record.partyMemberIds.length+")":"")+
        " · expedition footage",entry.id));
    }
    // Opening the dungeon never silently opens yesterday's tapes.
    if(initialReplayId&&replays.some(entry=>entry.id===initialReplayId))
      this.selectReplay(initialReplayId);
    else this.startFloor(entryFloor);
  }
  private selectReplay(id:string):void {
    this.clearHeroStrip();
    this.leaveLiveCombat();
    this.liveCombatPanel.hidden=true;
    this.liveCombatDetails.textContent="";
    this.liveHeroId=null;
    this.liveFloor=null;this.liveFloorFightId=null;
    this.selectedFloorHeroId=null;this.heroDetailPanel.hidden=true;
    this.recordedCardSignature="";
    this.minimap.tabIndex=-1;
    this.fightLocatorLabel.hidden=true;
    this.fightLocator.value="";
    this.liveFloorProjectionCache=null;
    this.archiveControls.hidden=false;
    this.liveWorldTick=-1;
    this.liveProjectionCache=null;
    const record=this.availableReplays().find(e=>e.id===id)?.record??null;
    this.replaySelector.value=record?id:"preview";
    this.profileToggle.hidden=!record;
    this.profileToggle.setAttribute("aria-expanded","false");
    if(record){
      const name=this.store.state.adventurers.find(h=>h.id===record.heroId)?.name??"hero";
      battleAction(this.profileToggle,"search","Profile","Recorded profile of "+name);
    }
    // A historical early-floor recording needs its own saved floor geometry,
    // never the Level 7 layout that the original viewer previewed.
    const requestedFloor=record?.floor??7;
    const historicalLayout=generateExpeditionLayout(this.store.state.seed,requestedFloor,record?.openedWalls,false,false,record?.terrain);
    if(!this.layout||dungeonGeometryKey(this.layout)!==dungeonGeometryKey(historicalLayout)){
      this.replayScene?.dispose();
      this.layout=historicalLayout;
      this.createScene(this.layout);
    }
    // ID/name are immutable campaign identity; all role/gear comes from the tape.
    const names=new Map(this.store.state.adventurers.map(hero=>[hero.id,hero.name] as const));
    this.replayScene?.setReplay(record,names);
    this.playbackTime=0;
    this.playing=!!record;
    this.followActor=record?record.heroId:null;
    this.playbackControls.hidden=!record;
    this.battleHeader(record?"recorded":"preview",record?.floor);
    this.renderTemporaryParty(record);
    this.modeDescription.textContent=record
      ?"Recorded Floor "+record.floor+" expedition · abstract map; combat arena only on request."
      :"Full development map preview · no replay selected.";
    this.minimapTitle.textContent=record?"Fog of War":
      "Dungeon layout · development preview";
    this.minimapNote.textContent=record
      ?"Discovered at this point in the recording."
      :"Green: entrance · Orange: monsters · Gold: chests · Red: traps";
    if(record){
      this.paintPlayback();
      this.replayScene?.follow(record.heroId);
    }else{
      this.playbackStatus.textContent="No expedition replay selected.";
      this.centerOn(0);
    }
  }

  /** The default view: one real physical floor, every committed hero and party. */
  private startFloor(floor:SpatialDungeonFloor,focusHeroId:string|null=null):boolean {
    const view=selectLiveFloorSpectatorFrame(this.store.state,floor);
    if(!view)return false;
    this.leaveLiveCombat();
    this.clearHeroStrip();
    this.liveFloor=floor;
    this.mapStatus.hidden=false;
    this.liveFloorFightId=null;
    this.archivedPartyBoss=null;
    this.selectedFloorHeroId=focusHeroId;
    this.heroSelectionRevision++;this.liveCardSignature="";
    this.liveFloorProjectionCache=null;
    this.liveHeroId=null;this.liveProjectionCache=null;
    this.liveWorldTick=-1;
    this.archiveControls.hidden=true;
    this.floorSelector.value=String(floor);
    for(const button of this.floorControls.querySelectorAll<HTMLButtonElement>("button"))
      button.setAttribute("aria-pressed",String(button.dataset.floor===String(floor)));
    this.playing=false;
    this.playbackControls.hidden=true;
    this.followActor=focusHeroId;
    const activeLayout=liveExpeditionLayout(this.store.state,floor);
    if(!this.layout||dungeonGeometryKey(this.layout)!==dungeonGeometryKey(activeLayout)){
      this.replayScene?.dispose();
      this.layout=activeLayout;
      this.createScene(this.layout);
    }
    this.minimapTitle.textContent="LIVE · Full Floor "+floor+" Overview";
    this.minimapNote.textContent=
      "All confirmed adventurers on this floor. Hero-specific fog is separate.";
    this.paintFloor(view);
    // Initial setup targets the entry stair. Frame the whole floor when
    // opening an overview. Table handoff and explicit focus then set their pose.
    if(!focusHeroId)this.fitLiveMap();
    return true;
  }

  /** Read-only combat payload, never reroll from the spectator. */
  private floorCombatView(fight:LiveFloorFight):CombatArenaView {
    return {
      heroes:fight.actors.filter(actor=>actor.team==="heroes").map(actor=>{
        const saved=this.store.state.adventurers.find(h=>h.id===actor.id);
        return {id:actor.id,name:saved?.name,traits:saved?.traits,
          role:saved?.role??(actor.role==="monster"?"DPS":actor.role),
          equipment:saved?.equipment??actor.equipment??{weapon:null,armor:null},
          health:fight.frame.actors.find(frame=>frame.id===actor.id)?.hp??
            saved?.health??actor.hp};
      }),
      combat:fight,
    };
  }

  private watchFloorCombat(id?:string):void {
    if(this.liveFloor===null)return;
    const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
    const fight=view?.fights.find(entry=>entry.id===(id??this.liveFloorFightId))
      ??view?.fights[0];
    if(!fight)return;
    this.liveFloorFightId=fight.id;
    if(!this.liveArena.watch(this.floorCombatView(fight),"live"))return;
    this.enterFightSoundtrack(fight.actors,true);
    this.paintFloor(view!);
    this.paintCombatIntro();
    this.returnCombatButton.focus();
  }

  /** Entire floor stays observable while the *same* autonomous game runs. */
  /** Explicit selection never issues hero orders or world-clock events. */
  private selectFloorHero(heroId:string|null):void {
    if(this.liveFloor===null)return;
    const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
    if(!view)return;
    this.selectedFloorMonsterKey=null;this.selectedCorpseId=null;
    const confirmed=heroId&&view.heroes.some(h=>h.id===heroId)?heroId:null;
    // Floor selection always uses the contextual, live dungeon profile.
    // The global inspector belongs to explicit arena/shop inspection.
    if(this.stripInspectedHero){
      closeInspectedHero(this.stripInspectedHero);this.stripInspectedHero=null;
    }
    hideHeroHover();
    if(this.selectedFloorHeroId!==confirmed)this.rewardFeedback?.clear();
    this.selectedFloorHeroId=confirmed;
    this.heroSelectionRevision++;
    this.followActor=confirmed;
    this.replayScene?.setSelectedFloorHero(this.terrainBrush?null:confirmed);
    this.renderFloorHeroDetail(view);
    this.paintFloorVisionLabel(view);
    if(confirmed)this.replayScene?.follow(confirmed);
    this.focusLabel.textContent="TAB focus: "+
      (confirmed??"all adventurers")+" · Floor "+view.floor;
    this.updateTemporaryPartyFocus();
    this.syncHeroStrip(view);
  }

  private paintFloorVisionLabel(view:LiveFloorSpectatorFrame):void {
    const hero=view.heroes.find(h=>h.id===this.selectedFloorHeroId);
    this.minimap.tabIndex=this.liveArena.isActive?-1:0;
    this.minimapTitle.textContent=hero
      ?hero.name+" · Vision"
      :"Floor "+String(view.floor).padStart(2,"0");
    this.minimapNote.textContent=hero?"Visible · explored · unknown":"Click map to navigate";
    this.minimapNote.title=hero?"Bright: visible · Dim: explored · Black: unknown. Unknown tiles cannot be focused.":"Room colors identify chambers. Hover a room for its name. Select a hero for personal fog. Click a tile or use arrow keys to focus the camera.";
  }

  private renderFloorHeroDetail(view:LiveFloorSpectatorFrame):void {
    const inspectedMonster=this.selectedFloorMonsterKey
      ?this.monsterCards(view).find(c=>c.key===this.selectedFloorMonsterKey):undefined;
    this.replayScene?.setFloorInspection(inspectedMonster?.siteId??null,this.selectedCorpseId);
    if(this.selectedCorpseId){
      const corpse=this.store.state.fallenHeroes.find(b=>b.heroId===this.selectedCorpseId&&b.floor===view.floor);
      if(corpse&&!this.liveArena.isActive){
        this.heroDetailPanel.hidden=false;this.heroDetailTitle.textContent="FALLEN ADVENTURER";
        const key="corpse:"+corpse.heroId+":"+this.store.state.corpseRecovery?.phase;
        if(this.liveCardSignature!==key){const card=renderCorpseCard(this.store.state,corpse.heroId);if(card){this.heroDetailValues.replaceChildren(card);this.liveCardSignature=key;}}
        return;
      }this.selectedCorpseId=null;this.heroSelectionRevision++;
    }
    if(this.selectedFloorMonsterKey){
      const card=inspectedMonster;
      if(card&&!this.liveArena.isActive){
        this.heroDetailPanel.hidden=false;this.heroDetailTitle.textContent="MONSTER PROFILE";
        const key=JSON.stringify(card);
        if(this.liveCardSignature!==key){this.liveCardSignature=key;mountDossier(this.heroDetailValues,renderMonsterCard(card),"monster:"+card.key);}
        return;
      }
      this.selectedFloorMonsterKey=null;this.heroSelectionRevision++;
    }
    const hero=view.heroes.find(h=>h.id===this.selectedFloorHeroId);
    this.heroDetailPanel.hidden=!hero||this.liveArena.isActive;
    if(!hero){this.liveCardSignature="";if(this.heroDetailValues.childElementCount)this.heroDetailValues.replaceChildren();return;}
    // The same worldwide card used by Shop, World Echoes, Roster and
    // combat. Dungeon-specific observations are read-only and depend on
    // this hero's actual visible geometry; never reveal other explorers'
    // unseen treasure or private routes.
    const perception=this.layout?
      selectHeroFloorPerception(this.layout,view,hero.id):null;
    const ongoing=hero.inCombat?"LIVE combat":
      hero.activity==="looting"?"Looting remains · "+Math.round((hero.lootProgress??0)*100)+"%":
      hero.activity==="backtracking"?"Walking to portal":
      hero.activity==="portal"?"Portal transit":
      hero.threatAction?hero.threatAction.replaceAll("_"," "):"Exploring";
    const source=liveHeroCard(this.store.state,hero.id,{
      health:hero.health,activity:ongoing,goal:hero.goal,
      action:hero.plannedAction,
    });
    if(!source)return;
    const observations:NonNullable<typeof source.observations>=[
      {icon:"map",text:"Tile ("+hero.x+", "+hero.z+")"},
      {icon:"map",text:hero.threatNextStep
        ?"Next tactical step · ("+hero.threatNextStep.x+", "+
          hero.threatNextStep.z+") · "+hero.threatAction
        :"Next two steps · "+
          (this.layout?dungeonPreviewExplanation(this.layout,hero,view.resolved,view):
            "No dungeon geometry")},
      ...(perception?[{icon:"search" as const,
        text:perception.visible.size+" visible · "+
          perception.explored.size+" explored tiles"},
        {icon:"swords" as const,
          text:perception.visibleMonsterIds.length+
            " visible monsters"},
        {icon:"users" as const,
          text:perception.visibleHeroIds.length+" heroes seen"},
      ]:[]),
    ];
    const data={...source,observations};
    // Keep the readable dossier stable between identical committed projections.
    // The shared renderer is still the sole source of all card content.
    const key=JSON.stringify(data);
    if(key===this.liveCardSignature&&this.heroDetailValues.querySelector(".hero-card[data-source='live']"))return;
    this.liveCardSignature=key;
    const card=renderHeroCard(data,"expanded");
    this.heroDetailTitle.textContent="HERO PROFILE";
    mountDossier(this.heroDetailValues,card,"hero:"+hero.id);
  }

  /** Existing committed World Echo stream, not another event scanner. */
  showWorldRewards(entries:readonly WorldFeedEntry[]):void{
    const rewards=entries.flatMap(entry=>(entry.rewards??[]).map(reward=>({...reward,
      label:reward.label??(entry.category==="treasure"?"LOOT":entry.category==="levelup"?"LEVEL UP":"VICTORY")})));
    this.showFloorRewards(rewards);
  }

  showSupplementalRewards(before:GameState,after:GameState):void{
    if(!this.active||this.liveFloor===null)return;
    this.showFloorRewards(supplementalDungeonRewards(before,after));
  }

  private showFloorRewards(rewards:readonly FloorRewardFeedback[]):void{
    if(!this.active||this.liveFloor===null||!this.layout||!this.rewardFeedback)return;
    const slots=new Map<string,number>();
    for(const reward of rewards){
      if(reward.floor!==this.liveFloor)continue;
      // A personal view must not reveal loot in another hero\x27s hidden tiles.
      if(this.selectedFloorHeroId&&reward.heroId!==this.selectedFloorHeroId)continue;
      const at=getWorld(this.layout,{x:reward.x,z:reward.z});
      const tile=reward.x+":"+reward.z;
      const index=slots.get(tile)??0;slots.set(tile,index+1);
      const name=this.store.state.adventurers.find(h=>h.id===reward.heroId)?.name??"Hero";
      const label=name+" · "+(reward.label??"REWARD");
      this.rewardFeedback.show(new Vector3(at.x+(index%2)*1.5,2.4+index*.8,at.z-index*.7),label,reward.tokens);
    }
  }

  private clearHeroStrip():void{
    this.selectedFloorMonsterKey=null;this.selectedCorpseId=null;this.monsterCardFrame=null;this.monsterCardsCache=[];
    this.rewardFeedback?.clear();
    if(this.stripInspectedHero)closeInspectedHero(this.stripInspectedHero);
    this.stripInspectedHero=null;this.stripSignature="";
    this.wholeFloorButton.hidden=true;
    this.cameraFootprint.style.display="none";
    this.cameraFootprintSignature="";
    this.mapStatus.hidden=true;
    this.heroStrip.hidden=true;this.heroStrip.replaceChildren();
  }

  /** All physically present heroes on the LIVE floor; no inferred actors.
   * Keep stable buttons when the world clock advances, including keyboard
   * focus and hover. The global inspector remains the only popup opened here. */
  private syncHeroStrip(view:LiveFloorSpectatorFrame):void{
    this.heroStrip.hidden=false;
    this.wholeFloorButton.hidden=false;
    this.wholeFloorButton.setAttribute("aria-pressed",String(this.selectedFloorHeroId===null));
    const names=new Map(floorHeroLocatorOptions(view.heroes).map(o=>[o.id,o.label]));
    const heroes=[...view.heroes].sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));
    const signature=JSON.stringify(heroes.map(h=>[h.id,h.name,h.role,h.level,h.partyId,h.traits]));
    if(signature!==this.stripSignature){
      this.stripSignature=signature;
      const existing=new Map([...this.heroStrip.querySelectorAll<HTMLButtonElement>("button[data-hero-id]")]
        .map(button=>[button.dataset.heroId,button]));
      const nodes=heroes.map(hero=>{
        const old=existing.get(hero.id),key=JSON.stringify([hero.name,hero.role,hero.level,hero.traits]);
        if(old?.dataset.identity===key)return old;
        const button=document.createElement("button");button.type="button";
        button.className="dungeon-hero-portrait-button";button.dataset.heroId=hero.id;
        button.dataset.identity=key;button.dataset.role=hero.role;
        button.title=names.get(hero.id)??hero.name;
        button.setAttribute("aria-label","Focus and inspect "+hero.name+" · Level "+hero.level+" · "+hero.role);
        const level=document.createElement("small");level.className="dungeon-hero-portrait-level";
        level.textContent=String(hero.level);
        button.append(renderHeroPortrait(hero),level);
        // Same stable selector serves both LIVE modules and the compact arena fallback.
        const dot=document.createElement("span");dot.className="live-roster-dot";
        const info=document.createElement("span");info.className="live-roster-info";
        const name=document.createElement("strong");name.className="live-roster-name";name.textContent=hero.name;
        const activity=document.createElement("small");activity.className="live-roster-activity";
        const role=uiIcon(hero.role==="tank"?"shield":hero.role==="healer"?"heart":"swords");role.setAttribute("aria-label",hero.role);role.setAttribute("role","img");role.removeAttribute("aria-hidden");
        activity.append(role,document.createElement("span"));
        const hp=document.createElement("progress");hp.className="live-roster-hp";hp.setAttribute("aria-label",hero.name+" health");
        const health=document.createElement("small");health.className="live-roster-health";
        info.append(name,activity,hp,health);button.prepend(dot);button.append(info);
        if(hero.traits.length)button.append(renderHeroTraitStrip(hero.traits,true));
        button.addEventListener("click",event=>this.focusStripHero(hero.id,event.detail>0));
        button.addEventListener("pointerenter",e=>hoverHeroId(hero.id,e.clientX,e.clientY));
        button.addEventListener("pointerleave",hideHeroHover);
        button.addEventListener("focus",()=>{const r=button.getBoundingClientRect();hoverHeroId(hero.id,r.right,r.top);});
        button.addEventListener("blur",hideHeroHover);
        return button;
      });
      const groups=new Map<string,HTMLButtonElement[]>();
      heroes.forEach((hero,i)=>{
        const id=hero.partyId??"solo";
        const members=groups.get(id)??[];members.push(nodes[i]);groups.set(id,members);
      });
      const containers=new Map([...this.heroStrip.querySelectorAll<HTMLElement>("[data-party-group]")]
        .map(el=>[el.dataset.partyGroup,el]));
      const wanted:HTMLElement[]=[];
      let ordinal=0;
      for(const [id,members] of [...groups].sort(([a],[b])=>Number(a==="solo")-Number(b==="solo")||a.localeCompare(b))){
        const section=containers.get(id)??document.createElement("div");
        section.className="dungeon-portrait-group";section.dataset.partyGroup=id;
        const caption=section.querySelector<HTMLElement>(".dungeon-portrait-group-label")??document.createElement("small");
        caption.className="dungeon-portrait-group-label";
        caption.textContent=id==="solo"?"SOLO":"PARTY "+(++ordinal);
        section.setAttribute("role","group");section.setAttribute("aria-label",caption.textContent);
        const row=section.querySelector<HTMLElement>(".dungeon-portrait-group-members")??document.createElement("div");
        row.className="dungeon-portrait-group-members";
        if(!caption.parentElement)section.append(caption);
        if(!row.parentElement)section.append(row);
        const keep=new Set(members);
        for(const child of [...row.children])if(!keep.has(child as HTMLButtonElement))child.remove();
        members.forEach((member,i)=>{if(row.children[i]!==member)row.insertBefore(member,row.children[i]??null);});
        wanted.push(section);
      }
      if(!nodes.length){const empty=document.createElement("span");empty.textContent="No adventurers on this floor";wanted.push(empty);}
      const keep=new Set(wanted);
      for(const child of [...this.heroStrip.children])if(!keep.has(child as HTMLElement))child.remove();
      wanted.forEach((node,i)=>{if(this.heroStrip.children[i]!==node)this.heroStrip.insertBefore(node,this.heroStrip.children[i]??null);});
    }
    for(const button of this.heroStrip.querySelectorAll<HTMLButtonElement>("button[data-hero-id]")){
      const hero=heroes.find(h=>h.id===button.dataset.heroId);
      button.setAttribute("aria-pressed",String(hero?.id===this.selectedFloorHeroId));
      button.dataset.combat=String(!!hero?.inCombat);
      if(hero){
        const max=Math.max(1,heroProgression(hero).maxHealth),hp=Math.max(0,Math.min(max,hero.health));
        const meter=button.querySelector<HTMLProgressElement>(".live-roster-hp")!;
        if(meter.max!==max)meter.max=max;if(meter.value!==hp)meter.value=hp;
        const activity=button.querySelector<HTMLElement>(".live-roster-activity")!;
        const label=hero.activity;button.title=hero.name+" · Lv "+hero.level+" · "+hero.role+" · "+hero.activity+(hero.partyId?" · Party":" · Solo")+" · "+Math.ceil(hp)+"/"+max+" HP";
        const activityText=activity.querySelector("span")!;if(activityText.textContent!==label)activityText.textContent=label;
        const health=button.querySelector<HTMLElement>(".live-roster-health")!;
        const value=Math.ceil(hp)+"/"+max;if(health.textContent!==value)health.textContent=value;
      }
    }
  }

  private focusStripHero(id:string,pointer:boolean):void{
    if(!this.active||this.liveFloor===null)return;
    const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
    if(!view?.heroes.some(h=>h.id===id))return;
    if(this.liveArena.isActive){
      const fight=view.fights.find(f=>f.id===this.liveArena.observedFightId);
      if(fight?.heroIds.includes(id)){
        this.liveArena.focusHero(id);
        if(this.stripInspectedHero&&this.stripInspectedHero!==id)closeInspectedHero(this.stripInspectedHero);
        if(this.selectedFloorHeroId!==id)this.rewardFeedback?.clear();
        this.stripInspectedHero=id;this.selectedFloorHeroId=id;this.followActor=id;inspectHeroId(id);
        this.syncHeroStrip(view);return;
      }
      // A hero elsewhere on this floor has no body in the current arena.
      // Return to the real floor rather than pointing at a nonexistent actor.
      this.leaveLiveCombat();this.paintFloor(view);
    }
    this.selectFloorHero(id);
    // Pointer selection returns to observation shortcuts; keyboard
    // activation keeps native toolbar Tab / Shift+Tab navigation.
    if(pointer)this.canvas.focus({preventScroll:true});
  }

  /** The fight picker and camera only read committed 60Hz encounters.
   * An encounter that ends disappears on the next projection update. */
  private syncFightLocator(view:LiveFloorSpectatorFrame):void {
    const options=floorFightLocatorOptions(view.fights);
    this.fightLocatorLabel.hidden=this.liveFloor===null||
      this.liveArena.isActive||options.length===0;
    const signature=options.map(option=>option.id+"="+option.label).join("|");
    if(signature!==this.fightLocatorSignature){
      this.fightLocator.replaceChildren(new Option("No active encounters",""),
        ...options.map(option=>new Option(option.label,option.id)));
      this.fightLocatorSignature=signature;
    }
    this.fightLocator.value=this.liveFloorFightId??"";
  }

  private paintFloor(view:LiveFloorSpectatorFrame):void {
    const activeLayout=liveExpeditionLayout(this.store.state,view.floor);
    if(!this.layout||dungeonGeometryKey(this.layout)!==dungeonGeometryKey(activeLayout)){
      const prior=this.layout;
      const opened=prior?.floor===activeLayout.floor&&prior.seed===activeLayout.seed&&this.panel.classList.contains("galvik-intervention")
        ?(activeLayout.pilot?.walls??[]).filter(w=>tileAt(prior,w.x,w.z)==="wall"&&tileAt(activeLayout,w.x,w.z)!=="wall"): [];
      const pose=this.mapPose();this.layout=activeLayout;this.createScene(activeLayout);
      if(pose)this.setMapPose(pose);
      if(this.scene&&opened.length&&!this.pendingTerrainFx.some(f=>f.floor===view.floor&&f.action==="wall-break")){
        for(const wall of opened)this.wallbreakerEffects.push(spawnWallbreakerEffect(this.scene,getWorld(activeLayout,wall),TILE_SIZE,WALL_HEIGHT));
        this.sfx?.play("wallbreaker");
      }
    }
    if(this.scene&&this.pendingTerrainFx.length){
      for(const fx of this.pendingTerrainFx)if(fx.floor===view.floor)this.wallbreakerEffects.push(spawnTerrainEffect(this.scene,getWorld(activeLayout,fx.point),TILE_SIZE,WALL_HEIGHT,fx.action));
      this.pendingTerrainFx=[];
    }
    if(this.layout){
      const unresolved=this.layout.features.filter(feature=>
        !view.resolved.includes(feature.id));
      const count=(kind:DungeonFeature["kind"])=>
        unresolved.filter(feature=>feature.kind===kind).length;
      const parties=new Set(view.heroes.map(hero=>hero.partyId).filter(Boolean));
      const livingGhouls=view.monsters?.reduce((sum,m)=>sum+(view.fights.find(f=>f.featureId===m.id)?.frame.actors.filter(a=>a.hp>0&&view.fights.find(f=>f.featureId===m.id)?.actors.some(spec=>spec.id===a.id&&spec.team==="monsters")).length??
          m.packHp?.filter(hp=>hp>0).length??observedGhoulPackSize(this.layout!,{x:m.homeX,z:m.homeZ},m.siteCycle)),0)??0;
      const counts:readonly [InterfaceIcon,string,number][]=[
        ["users","Adventurers",view.heroes.length],["shield","Parties",parties.size],
        ["swords","Living ghouls",livingGhouls],["skull","Fallen adventurers",this.store.state.fallenHeroes.filter(b=>b.floor===view.floor).length],
        ["treasure","Unlooted chests",unresolved.filter(f=>f.kind==="treasure"&&f.subtype!=="unique-relic").length],["warning","Active traps",count("trap")]];
      const signature=JSON.stringify(counts);
      if(signature!==this.floorCountsSignature){
        this.floorCountsSignature=signature;
        this.mapCounts.replaceChildren(...counts.map(([icon,label,value])=>{
          const el=document.createElement("span");
          el.title=value+" "+label;el.setAttribute("aria-label",el.title);el.tabIndex=0;
          el.append(uiIcon(icon),document.createTextNode(String(value)));
          return el;
        }));
      }
    }
    const selected=view.fights.find(f=>f.id===this.liveFloorFightId)??view.fights[0];
    this.liveFloorFightId=selected?.id??null;
    if(this.liveArena.isActive){
      if(!selected||selected.id!==this.liveArena.observedFightId)
        this.leaveLiveCombat();
      else this.liveArena.show(this.floorCombatView(selected));
    }
    if(this.liveArena.isActive)this.replayScene?.setHqDetailSuspended(true);
    this.replayScene?.showLiveFloor(view);
    if(this.selectedFloorHeroId&&!view.heroes.some(hero=>
       hero.id===this.selectedFloorHeroId)){
      if(this.stripInspectedHero)closeInspectedHero(this.stripInspectedHero);
      this.rewardFeedback?.clear();
      this.stripInspectedHero=null;this.selectedFloorHeroId=null;this.followActor=null;this.heroSelectionRevision++;
    }
    this.replayScene?.setSelectedFloorHero(this.terrainBrush?null:this.selectedFloorHeroId);
    this.replayScene?.setHqDetailSuspended(this.liveArena.isActive);
    this.syncHeroStrip(view);
    this.syncFightLocator(view);
    this.renderFloorHeroDetail(view);
    this.paintFloorVisionLabel(view);
    this.liveCombatPanel.hidden=view.fights.length===0;
    const watchLabel=view.fights.length>1
      ?"⚔ Watch selected LIVE fight ("+view.fights.length+" running)"
      :"⚔ Watch LIVE fight in arena";
    if(this.watchCombatButton.classList.contains("live-native-action")){
      this.watchCombatButton.setAttribute("aria-label",watchLabel);
      this.watchCombatButton.title=watchLabel;
    }else this.watchCombatButton.textContent=watchLabel;
    this.watchCombatButton.hidden=!selected||this.liveArena.isActive;
    this.returnCombatButton.hidden=!this.liveArena.isActive;
    if(this.liveArena.isActive)this.battleHeader("live",view.floor);
    this.panel.dataset.liveCombatMode=this.liveArena.isActive?"arena":
      selected?"abstract":"none";
    document.querySelector<HTMLElement>("#dungeon-combat-heading")!.textContent=
      view.fights.length+" active encounter"+(view.fights.length===1?"":"s");
    this.liveCombatDetails.textContent=view.fights.map(fight=>{
      const cast=new Map(fight.actors.map(actor=>[actor.id,actor]));
      return (fight.featureId==="cave-troll"?"Cave Troll":"Ghoul encounter")+" · "+fight.frame.actors.map(actor=>{
        const spec=cast.get(actor.id);
        const hero=this.store.state.adventurers.find(h=>h.id===actor.id);
        const name=hero?.name??(spec?.team==="monsters"?"Monster":"Adventurer");
        return name+" "+Math.max(0,Math.round(actor.hp))+"/"+
          Math.round(spec?.maxHp??actor.hp)+" HP";
      }).join(" · ");
    }).join(" | ");
    this.modeDescription.textContent="LIVE · "+(this.liveArena.isActive
      ?"3D combat arena (read-only)":"whole-floor dungeon overview")+
      " · Day "+view.day+" · Floor "+view.floor+
      " · shop and world clock continue";
    // LIVE party membership is already shown by the stable grouped strip.
    // The historical/legacy party rail remains for recorded companions.
    this.temporaryPartyPanel.hidden=true;
    this.temporaryPartyMembers.replaceChildren();
    this.mapStatus.hidden=this.liveArena.isActive;
    this.liveWorldTick=view.worldTick;
    const minute=Math.floor((view.worldTick%28800)/20);
    this.playbackStatus.textContent="LIVE · "+view.heroes.length+
      " adventurers · "+view.fights.length+" battles · "+String(
      Math.floor(minute/60)).padStart(2,"0")+":"+
      String(minute%60).padStart(2,"0");
    this.focusLabel.textContent="TAB focus: "+
      (this.monsterCards(view).find(c=>c.key===this.selectedFloorMonsterKey)?.name??this.followActor??"all adventurers")+" · Floor "+view.floor;
    if(this.followActor)this.replayScene?.follow(this.followActor);
  }

  private startLive(heroId:string):boolean {
    const view=selectLiveSpectatorFrame(this.store.state,heroId);
    if(!view)return false;
    this.leaveLiveCombat();
    this.liveFloor=null;this.liveFloorFightId=null;
    this.liveFloorProjectionCache=null;
    this.archiveControls.hidden=true;
    this.clearHeroStrip();
    this.liveHeroId=heroId;
    this.fightLocatorLabel.hidden=true;
    this.minimap.tabIndex=-1;
    this.liveWorldTick=-1;
    this.liveProjectionCache=null;
    this.playing=false;
    this.followActor=heroId;
    const activeLayout=liveExpeditionLayout(this.store.state,view.floor);
    if(!this.layout||dungeonGeometryKey(this.layout)!==dungeonGeometryKey(activeLayout)){
      this.replayScene?.dispose();
      this.layout=activeLayout;
      this.createScene(this.layout);
    }
    if(![...this.replaySelector.options].some(o=>o.value==="live:"+heroId)){
      const name=this.store.state.adventurers.find(h=>h.id===heroId)?.name??heroId;
      this.replaySelector.add(new Option("LIVE · "+name,"live:"+heroId));
    }
    this.battleHeader("live",view.floor);
    this.replaySelector.value="live:"+heroId;
    this.playbackControls.hidden=true;
    this.modeDescription.textContent="LIVE · authoritative dungeon world · Day "+view.day+
      " · Floor "+view.floor+" · shop and world clock continue";
    this.minimapTitle.textContent="LIVE · Hero knowledge";
    this.minimapNote.textContent="Only the watched hero's visited tiles and currently observed battle.";
    this.paintLive(view);
    this.replaySelector.focus();
    return true;
  }

  /** Archive view reads saved 60Hz combat frames, never replays combat AI. */
  private recordedArenaView():CombatArenaView|null{
    const scene=this.replayScene;
    const record=scene?.currentReplay;
    const frame=scene?.snapshot;
    if(!record||!frame?.encounter||!frame.frame)return null;
    const encounter=frame.encounter;
    const savedAppearances=new Map([
      ...(record.partyAppearances??[]),
      {id:record.heroId,role:record.appearance.role,
        equipment:record.appearance.equipment},
    ].map(hero=>[hero.id,hero] as const));
    return {heroes:encounter.combat.actors
      .filter(actor=>actor.team==="heroes")
      .map(actor=>({
        id:actor.id,
        traits:actor.id===record.heroId?record.appearance.traits:undefined,
        role:savedAppearances.get(actor.id)?.role??
          (actor.role==="monster"?"DPS":actor.role),
        equipment:savedAppearances.get(actor.id)?.equipment??
          actor.equipment??{weapon:null,armor:null},
        health:actor.hp,
      })),
      combat:{
      id:"record:"+this.replaySelector.value+":"+encounter.featureId+
        ":"+(encounter.siteCycle??0),
      featureId:encounter.featureId,x:encounter.x,z:encounter.z,
      actors:encounter.combat.actors,frame:frame.frame,
      frames:encounter.combat.frames,cues:encounter.combat.cues,outcome:encounter.combat.outcome,
    }};
  }

  private watchRecordedCombat():void{
    const view=this.recordedArenaView();
    if(!view||!this.liveArena.watch(view))return;
    this.enterFightSoundtrack(view.combat!.actors);
    // Historical tape time is LOCAL playback. Hold its chosen real frame for
    // the introduction so a short archived fight cannot vanish halfway
    // through the film. LIVE world/shop time is never paused by this.
    this.archivePlayingBeforeIntro=this.playing;
    this.playing=false;
    this.paintPlayback();
    this.paintCombatIntro();
    this.returnCombatButton.focus();
  }

  private watchLiveCombat():void {
    if(!this.liveHeroId)return;
    const view=selectLiveSpectatorFrame(this.store.state,this.liveHeroId);
    if(!view?.combat||!this.liveArena.watch(view,"live"))return;
    this.enterFightSoundtrack(view.combat.actors,true);
    this.paintCombatIntro();
    this.watchCombatButton.hidden=true;
    this.returnCombatButton.hidden=false;
    this.returnCombatButton.focus();
    this.paintLive(view);
  }

  private skipFightIntro():void {
    if(!this.liveArena.isIntroActive)return;
    const duration=this.liveArena.introDurationSeconds;
    this.liveArena.skipIntro();
    this.skipCombatScoreTo(duration);
    this.paintCombatIntro();
    this.canvas.focus();
  }

  private paintCombatIntro():void {
    const film=this.liveArena.introFrame;
    if(!film&&this.archivePlayingBeforeIntro){
      this.playing=true;
      this.archivePlayingBeforeIntro=false;
    }
    this.fightIntroPanel.hidden=!film;
    this.panel.dataset.fightIntro=String(!!film);
    if(film){
      this.fightIntroCaption.textContent=film.caption;
      this.fightIntroProgress.style.width=
        Math.round(film.progress*100)+"%";
    }
  }

  private enterFightSoundtrack(
    actors:readonly {specialAbility?:string}[],live=false,
  ):void {
    // Only explicit opt-in premium fights switch to combat music. The
    // abstract dungeon map keeps Beneath the Surface and no 3D stage.
    this.fightSoundtrackChanged(true,actors.some(actor=>
      actor.specialAbility==="grapple-throw"),live);
  }

  private leaveLiveCombat(backToDungeon=true):void {
    if(this.stripInspectedHero){
      closeInspectedHero(this.stripInspectedHero);this.stripInspectedHero=null;
    }
    if(backToDungeon&&this.liveArena.isActive)
      this.fightSoundtrackChanged(false,false);
    this.liveArena.dispose();
    this.paintCombatIntro();
    if(document.pointerLockElement===this.canvas)
      void document.exitPointerLock();
    this.returnCombatButton.hidden=true;
    this.watchCombatButton.hidden=true;
    this.panel.dataset.liveCombatMode="none";
  }

  private returnToDungeonMap():void{
    if(this.archivedPartyBoss){this.close();return;}
    this.leaveLiveCombat();
    if(this.liveFloor!==null){
      const view=selectLiveFloorSpectatorFrame(this.store.state,this.liveFloor);
      if(view)this.paintFloor(view);
    }else if(this.liveHeroId){
      const view=selectLiveSpectatorFrame(this.store.state,this.liveHeroId);
      if(view)this.paintLive(view);
    }else this.paintPlayback();
    if(!this.watchCombatButton.hidden)this.watchCombatButton.focus();
    else this.canvas.focus();
  }

  private paintLive(view:LiveSpectatorFrame):void {
    if(this.liveArena.isActive){
      if(!view.combat||view.combat.id!==this.liveArena.observedFightId)
        this.leaveLiveCombat(); // Fight ended or was replaced. Never replay it.
      else this.liveArena.show(view);
    }
    if(this.liveArena.isActive)this.replayScene?.setHqDetailSuspended(true);
    this.replayScene?.showLive(view);
    this.replayScene?.setHqDetailSuspended(this.liveArena.isActive);
    this.liveCombatPanel.hidden=!view.combat;
    this.battleHeader("live",view.floor);
    this.watchCombatButton.textContent="Watch live fight";
    document.querySelector<HTMLElement>("#dungeon-combat-heading")!.textContent=
      "Live encounter";
    this.watchCombatButton.hidden=!view.combat||this.liveArena.isActive;
    this.returnCombatButton.hidden=!this.liveArena.isActive;
    this.panel.dataset.liveCombatMode=this.liveArena.isActive?"arena":
      view.combat?"abstract":"none";
    if(view.combat){
      const fight=view.combat;
      const maxHp=new Map(fight.actors.map(actor=>[actor.id,actor.maxHp]));
      const roles=new Map(fight.actors.map(actor=>[actor.id,actor.team]));
      this.liveCombatDetails.textContent=fight.frame.actors.map(actor=>{
        const hero=this.store.state.adventurers.find(entry=>entry.id===actor.id);
        const name=hero?.name??(roles.get(actor.id)==="monsters"?"Monster":"Adventurer");
        return name+" "+Math.max(0,Math.round(actor.hp))+"/"+Math.round(maxHp.get(actor.id)??actor.hp)+" HP";
      }).join(" · ");
    }
    this.modeDescription.textContent="LIVE · "+(this.liveArena.isActive?
      "3D combat arena (read-only)":"abstract dungeon map")+
      " · Day "+view.day+" · Floor "+view.floor+
      " · shop and world clock continue";
    this.liveWorldTick=view.worldTick;
    const clock=view.worldTick;
    const minute=Math.floor((clock%28800)/20);
    this.playbackStatus.textContent="LIVE · Day "+view.day+" · "+
      String(Math.floor(minute/60)).padStart(2,"0")+":"+
      String(minute%60).padStart(2,"0")+
      (view.combat?" · "+view.combat.frame.actors.length+
        " real combatants · "+(this.liveArena.isActive?"3D ARENA":"abstract battle"):" · exploring");
    this.focusLabel.textContent="TAB focus: "+(this.followActor??"free camera")+
      " · "+view.heroId;
    this.temporaryPartyPanel.hidden=view.heroes.length<2;
    this.temporaryPartyHeading.textContent="LIVE Temporary Party · "+
      view.heroes.length+" adventurers";
    this.temporaryPartyMembers.replaceChildren(...view.heroes.map(hero=>{
      const li=document.createElement("li");
      li.dataset.heroId=hero.id;
      li.textContent=this.store.state.adventurers.find(h=>h.id===hero.id)?.name??hero.id;
      return li;
    }));
    this.updateTemporaryPartyFocus();
    if(this.followActor)this.replayScene?.follow(this.followActor);
  }
  /** Identity is taken from THIS saved tape, never a later party. */
  private renderTemporaryParty(record:SpatialDungeonReplay|null):void {
    const ids=record?.partyMemberIds??[];
    this.temporaryPartyPanel.hidden=ids.length<2;
    this.temporaryPartyMembers.replaceChildren();
    if(ids.length<2)return;
    this.temporaryPartyHeading.textContent=
      "Party · "+ids.length;
    const names=heroDisplayNames(this.store.state.adventurers);
    for(const id of ids){
      const item=document.createElement("li");
      item.dataset.heroId=id;
      const name=names.get(id)??"Adventurer";
      const focus=document.createElement("button");
      focus.type="button";focus.title="Follow "+name;
      focus.append(renderHeroPortrait({id,name}),name);
      focus.addEventListener("click",()=>{
        this.followActor=id;
        this.updateTemporaryPartyFocus();
        this.replayScene?.follow(id);
      });
      item.append(focus);
      this.temporaryPartyMembers.append(item);
    }
    this.updateTemporaryPartyFocus();
  }

  private updateTemporaryPartyFocus():void {
    for(const item of this.temporaryPartyMembers.querySelectorAll<HTMLElement>("[data-hero-id]")){
      if(!(item instanceof HTMLElement))continue;
      const isFocus=item.dataset.heroId===this.followActor;
      item.dataset.focused=String(isFocus);
      if(isFocus)item.setAttribute("aria-current","true");
      else item.removeAttribute("aria-current");
    }
  }

  private battleHeader(source:"live"|"recorded"|"preview",floor?:number):void{
    this.battleTitle.hidden=false;
    paintBattleTitle(this.battleTitle,source,floor);
    if(this.archivedPartyBoss)battleAction(this.returnCombatButton,"arrow-left","Back","Close recording (Esc)");
    else battleAction(this.returnCombatButton,"map","Map","Return to dungeon map (Esc)");
  }

  private paintTransport(seconds:number,duration:number):void{
    const position=duration>0?Math.round(seconds*1000/duration):0;
    const value=String(position);
    if(this.timeSlider.dataset.position!==value){
      this.timeSlider.dataset.position=value;
      this.timeSlider.style.setProperty("--elapsed",position/10+"%");
    }
    if(this.timeSlider.value!==value)this.timeSlider.value=value;
    const elapsed=battleClock(seconds),total=battleClock(duration);
    if(this.elapsedLabel.textContent!==elapsed)this.elapsedLabel.textContent=elapsed;
    if(this.timeLabel.textContent!==total)this.timeLabel.textContent=total;
    const clock=elapsed+" / "+total;
    if(this.timeSlider.getAttribute("aria-valuetext")!==clock)this.timeSlider.setAttribute("aria-valuetext",clock);
    const action=this.playing?"Pause":"Play";
    battleAction(this.playbackButton,this.playing?"pause":"play",action,action+" (Space)",true);
  }
  private bossDuration():number{
    return this.archivedPartyBoss?.view.combat?.frames.at(-1)?.t??0;
  }
  private paintBossTape():void{
    const tape=this.archivedPartyBoss;
    if(!tape)return;
    this.liveArena.show(tape.view,tape.time);
    this.paintTransport(tape.time,this.bossDuration());
  }
  private togglePlayback():void {
    if(this.archivedPartyBoss){
      if(this.archivedPartyBoss.time>=this.bossDuration())this.restartReplay();
      else{this.playing=!this.playing;this.paintBossTape();}
      return;
    }
    if(this.liveHeroId||!this.replayScene?.currentReplay)return;
    if(this.playbackTime>=this.replayScene.duration)this.playbackTime=0;
    this.playing=!this.playing;
    this.paintPlayback();
  }
  private restartReplay():void {
    if(this.archivedPartyBoss){
      this.archivedPartyBoss.time=0;this.playing=true;this.paintBossTape();
      return;
    }
    if(!this.replayScene?.currentReplay)return;
    this.playbackTime=0;
    this.playing=true;
    this.followActor=this.replayScene.currentReplay.heroId;
    this.paintPlayback();
  }
  private paintPlayback():void {
    const scene=this.replayScene;
    if(!scene?.currentReplay)return;
    const frame=scene.show(this.playbackTime);
    if(!frame)return;
    const fight=this.recordedArenaView();
    if(this.liveArena.isActive){
      if(!fight||fight.combat?.id!==this.liveArena.observedFightId)
        this.leaveLiveCombat();
      else this.liveArena.show(fight);
    }
    this.liveCombatPanel.hidden=!fight;
    document.querySelector<HTMLElement>("#dungeon-combat-heading")!.textContent=
      "Recorded encounter";
    battleAction(this.watchCombatButton,"swords","Watch fight","Watch recorded fight in arena");
    this.watchCombatButton.hidden=!fight||this.liveArena.isActive;
    this.returnCombatButton.hidden=!this.liveArena.isActive;
    this.panel.dataset.liveCombatMode=this.liveArena.isActive?"arena":
      fight?"abstract":"none";
    if(fight?.combat){
      const roles=new Map(fight.combat.actors.map(actor=>[actor.id,actor]));
      const lines=fight.combat.frame.actors.map(actor=>{
        const spec=roles.get(actor.id);
        const hero=this.store.state.adventurers.find(h=>h.id===actor.id);
        const foe=spec?.specialAbility==="grapple-throw"?"Cave Troll":"Ghoul";
        return (hero?.name??(spec?.team==="monsters"?foe:"Adventurer"))+
          "    "+Math.max(0,Math.round(actor.hp))+"/"+Math.round(spec?.maxHp??actor.hp);
      }).join("\n");
      if(this.liveCombatDetails.textContent!==lines)this.liveCombatDetails.textContent=lines;
    }
    this.modeDescription.textContent="Recorded expedition · "+
      (this.liveArena.isActive?"3D fight arena (read-only)":"abstract dungeon map")+
      " · original committed results";
    this.paintTransport(frame.time,frame.duration);
    const record=scene.currentReplay;
    if(this.liveArena.isActive||this.profileToggle.getAttribute("aria-expanded")!=="true")this.heroDetailPanel.hidden=true;
    else{
      // The historical Hero Card reads the saved tape, never present-day
      // attributes. Rebuild only after HP/action/tile actually changes.
      const x=Math.round(frame.x),z=Math.round(frame.z);
      const key=this.replaySelector.value+"|"+Math.round(frame.hp)+
        "|"+frame.action+"|"+x+"|"+z;
      if(this.recordedCardSignature!==key){
        this.recordedCardSignature=key;
        const name=this.store.state.adventurers.find(h=>h.id===record.heroId)
          ?.name??record.heroId;
        const step={...record.steps[0]!,x,z,hp:Math.round(frame.hp)};
        const card=recordedHeroCard(record,name,step);
        this.heroDetailTitle.textContent="RECORDED HERO";
        this.heroDetailValues.replaceChildren(renderHeroCard(
          {...card,activity:frame.action},"expanded"));
      }
      this.heroDetailPanel.hidden=false;
    }
    const ending=frame.finished?" · Expedition ended: "+record.outcome:"";
    this.playbackStatus.textContent="Recorded "+frame.action+
      " · HP "+Math.round(frame.hp)+
      (frame.frame?" · "+frame.frame.actors.length+" recorded fighters":"")+
      ending;
    this.focusLabel.textContent="TAB focus: "+(this.followActor??"free camera")+
      " · "+(record.heroId);
    this.updateTemporaryPartyFocus();
    if(this.followActor)scene.follow(this.followActor);
  }
  private resetCamera():void {
    if(this.liveMapFloor!==null){this.fitLiveMap();return;}
    if(this.liveArena.isActive){this.liveArena.resetCamera();return;}
    const restore=()=>{
      const pose=this.mapPose();
      if(pose)this.setMapPose({...pose,yaw:DUNGEON_NORTH_YAW,
        pitch:DUNGEON_DEFAULT_PITCH,distance:DUNGEON_DEFAULT_DISTANCE});
    };
    if(this.liveFloor!==null){
      if(this.followActor)this.replayScene?.follow(this.followActor);
      else this.centerOn(0);
    }else if(this.liveHeroId){
      this.followActor=this.liveHeroId;
      this.replayScene?.follow(this.liveHeroId);
    }else if(this.replayScene?.currentReplay){
      this.followActor=this.replayScene.currentReplay.heroId;
      this.paintPlayback();
    }else this.centerOn(0);
    restore();
  }
  private centerOn(index:number):void {
    if(!this.camera||!this.layout||!this.landmarks.length)return;
    this.focus=((index%this.landmarks.length)+this.landmarks.length)%this.landmarks.length;
    const landmark=this.landmarks[this.focus];
    const target=getWorld(this.layout,landmark.point);
    const pose=this.mapPose();
    if(pose)this.setMapPose({...pose,x:target.x,z:target.z,
      yaw:DUNGEON_NORTH_YAW,pitch:DUNGEON_DEFAULT_PITCH,
      distance:DUNGEON_DEFAULT_DISTANCE});
    this.focusLabel.textContent="Camera focus: "+landmark.name+
      " ("+landmark.point.x+", "+landmark.point.z+")";
  }
  private drawMinimap(layout:DungeonLayout):void {
    const ctx=this.minimap.getContext("2d");
    if(!ctx)return;
    const cell=6;
    this.minimap.width=layout.width*cell;
    this.minimap.height=layout.height*cell;
    orientNorthUpMinimap(ctx,this.minimap.height);
    for(let z=0;z<layout.height;z++)for(let x=0;x<layout.width;x++) {
      const kind=tileAt(layout,x,z);
      ctx.fillStyle=waterTint(layout,z*layout.width+x)??galleryTint(layout,z*layout.width+x)??dungeonOverviewTileColor(kind,this.roomThemes.get(z*layout.width+x));
      ctx.fillRect(x*cell,z*cell,cell,cell);
    }
    for(const f of layout.features){
      ctx.fillStyle=f.kind==="treasure"?"#e6b845":
        f.kind==="trap"?"#c94c42":"#e27c62";
      ctx.fillRect(f.x*cell+1,f.z*cell+1,cell-2,cell-2);
    }
    for(const stair of dungeonFloorStairways(layout)){
      ctx.fillStyle=stair.kind==="descend"?"#e7bf75":
        stair.kind==="sealed"?"#a35e5e":"#70d2b4";
      ctx.fillRect(stair.x*cell,stair.z*cell,cell,cell);
      ctx.fillStyle="#0b191c";
      ctx.fillRect(stair.x*cell+2,stair.z*cell+2,Math.max(1,cell-4),Math.max(1,cell-4));
    }
  }
  update(deltaSeconds:number,worldFraction=0):void {
    if(!this.active||!this.camera||!this.layout)return;
    const dt=Math.min(0.1,Math.max(0,deltaSeconds));
    this.wallbreakerEffects=this.wallbreakerEffects.filter(fx=>{if(fx.update(dt))return true;fx.dispose();return false;});
    if(this.liveArena.isActive){
      this.liveArena.updateCamera(dt,this.keys);
      this.paintCombatIntro();
    }else {
    const speed=dt*(this.keys.has("ShiftLeft")||this.keys.has("ShiftRight")?44:15);
    const right=Number(this.keys.has("KeyD"))-Number(this.keys.has("KeyA"));
    const forward=Number(this.keys.has("KeyW"))-Number(this.keys.has("KeyS"));
    const pose=this.mapPose();
    if(pose&&(right||forward)){
      this.setMapPose(panDungeonMap(pose,right,forward,speed,
        {halfX:this.layout.width*TILE_SIZE/2,
          halfZ:this.layout.height*TILE_SIZE/2}));
      this.followActor=null;
    }
    if(pose&&(this.keys.has("KeyQ")||this.keys.has("KeyE"))){
      this.setMapPose(zoomDungeonMap(this.mapPose()!,
        (Number(this.keys.has("KeyQ"))-Number(this.keys.has("KeyE")))*dt*380));
      this.followActor=null;
    }
    }
    if(this.liveFloor!==null){
      const state=this.store.state;
      const cached=this.liveFloorProjectionCache;
      const flood=this.liveFloor===2;
      if(flood&&state.worldClock.tick>=this.nextDrip&&!this.liveArena.isActive&&
        !this.panel.classList.contains("galvik-intervention")){
        const tick=state.worldClock.tick;
        this.sfx?.playCisternDrop(tick%7<3);
        this.nextDrip=tick+69+tick%47;
      }
      if(!cached||cached.floor!==this.liveFloor||
         flood&&this.layout?.flood?.lowered!==(state.galvik.ebbUntil>state.worldClock.tick)||
         this.liveFloor===3&&!!this.layout?.gallery?.luminous!==(state.galvik.lumenUntil>state.worldClock.tick)||
         cached.adventurers!==state.adventurers||
         cached.liveDungeon!==state.liveDungeon||
         cached.dungeonWorlds!==state.dungeonWorlds||
         cached.dungeonParties!==state.dungeonParties){
        const view=selectLiveFloorSpectatorFrame(state,this.liveFloor);
        if(!view){this.close();return;}
        this.liveFloorProjectionCache={
          floor:this.liveFloor,adventurers:state.adventurers,
          liveDungeon:state.liveDungeon,dungeonWorlds:state.dungeonWorlds,
          dungeonParties:state.dungeonParties,view,
        };
        this.paintFloor(view);
      }
      if(!this.liveArena.isActive)
        this.replayScene?.advanceLiveFloorPresentation(dt,state.worldClock.tick);
      this.paintCameraFootprint();
      const frame=this.liveFloorProjectionCache?.view,hero=this.selectedFloorHeroId;
      const seen=hero&&frame?selectHeroFloorPerception(this.layout,frame,hero)?.visible:null;
      this.tutorialVisuals?.update(state,dt,p=>!seen||seen.has(p.z*this.layout!.width+p.x),this.liveMapFloor!==null,this.panel.classList.contains("galvik-intervention"));
    }else if(this.liveHeroId){
      const state=this.store.state;
      const cached=this.liveProjectionCache;
      // The 50ms shop/world tick is NOT a new dungeon actor pose.
      // Skip seeded layout generation, fog/mesh rebuilding and DOM work
      // until an authoritative expedition/roster/party checkpoint changes.
      if(!cached||cached.heroId!==this.liveHeroId||
         this.layout.floor===3&&!!this.layout.gallery?.luminous!==(state.galvik.lumenUntil>state.worldClock.tick)||
         cached.adventurers!==state.adventurers||
         cached.liveDungeon!==state.liveDungeon||
         cached.dungeonWorlds!==state.dungeonWorlds||
         cached.dungeonParties!==state.dungeonParties){
        const view=selectLiveSpectatorFrame(state,this.liveHeroId);
        if(!view){this.close();return;}
        const activeLayout=liveExpeditionLayout(state,view.floor);
        if(dungeonGeometryKey(this.layout)!==dungeonGeometryKey(activeLayout)){
          this.leaveLiveCombat();
          this.replayScene?.dispose();
          this.layout=activeLayout;
          this.createScene(this.layout);
          this.liveWorldTick=-1;
        }
        this.liveProjectionCache={
          heroId:this.liveHeroId,
          adventurers:state.adventurers,liveDungeon:state.liveDungeon,
          dungeonWorlds:state.dungeonWorlds,
          dungeonParties:state.dungeonParties,view,
        };
        this.paintLive(view);
      }
      // Animation is presentation-only, sampled every rendered frame from
      // the two committed tile checkpoints. No per-frame map/AI projection.
      if(!this.liveArena.isActive)
        this.replayScene?.advanceLivePresentation(dt);
    }else if(this.archivedPartyBoss){
      // The campaign keeps running; replay time is LOCAL and samples
      // original fixed-step frames, not a replacement combat simulation.
      if(this.liveArena.isActive&&!this.liveArena.isIntroActive){
        const archive=this.archivedPartyBoss;
        const duration=this.bossDuration();
        if(this.playing){
          archive.time=Math.min(duration,archive.time+dt*this.playbackSpeed);
          if(archive.time>=duration)this.playing=false;
        }
        this.paintBossTape();
      }
    }else if(this.replayScene?.currentReplay){
      if(this.playing){
        this.playbackTime=Math.min(this.replayScene.duration,
          this.playbackTime+dt*this.playbackSpeed);
        if(this.playbackTime>=this.replayScene.duration)this.playing=false;
      }
      this.paintPlayback();
    }
    if(!this.liveArena.isActive){
      const seconds=(this.store.state.worldClock.tick+worldFraction)*WORLD_TICK_SECONDS;
      this.replayScene?.atmosphere?.sample(seconds,this.replayScene.currentReplay?this.playbackTime:null);
    }
  }
}
