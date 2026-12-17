import {floodedHalls,generateFloodedHalls,type FloodMap} from "./floodedHalls.ts";
import { SeededRandom, validateSeed } from "./random.ts";

/**
 * Persistent room-first geometry blueprint for the numbered dungeon. This is deliberately pure:
 * campaign seed + floor ID, never the day-tick RNG, determines the map.
 */
export type DungeonTile = "wall" | "corridor" | "room";
export type DungeonFeatureKind = "monster" | "treasure" | "trap";
export interface DungeonPoint { readonly x: number; readonly z: number }
export interface DungeonRoom extends DungeonPoint {
  readonly id: string;
  readonly width: number;
  readonly height: number;
}
export interface DungeonFeature extends DungeonPoint {
  readonly id: string;
  readonly kind: DungeonFeatureKind;
  readonly subtype: string;
}
export type PilotWallId="crypt-shortcut"|"relic-seal";
export interface PilotWall extends DungeonPoint {
  readonly id:PilotWallId;
  /** Blueprint only until the authoritative intervention command is wired. */
  readonly opens:readonly DungeonPoint[];
}
export interface PilotFloorBlueprint {
  readonly id:"forgotten-catacombs";
  readonly descent:DungeonPoint;
  readonly sanctuary:DungeonRoom;
  readonly sealedRoom:DungeonRoom;
  readonly walls:readonly PilotWall[];
}
export interface DungeonLayout {
  readonly version: 1;
  readonly floor: number;
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly DungeonTile[];
  readonly entrance: DungeonPoint;
  readonly rooms: readonly DungeonRoom[];
  readonly features: readonly DungeonFeature[];
  readonly pilot?:PilotFloorBlueprint;
  readonly flood?:FloodMap;
  readonly gallery?:{readonly dark:readonly boolean[];readonly luminous?:boolean};
}

const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const indexOf = (width: number, x: number, z: number) => z * width + x;

export function dungeonSeed(campaignSeed: number, floor: number): number {
  validateSeed(campaignSeed);
  if (!Number.isSafeInteger(floor) || floor < 1 || floor > 100) {
    throw new RangeError("Dungeon floor must be 1–100");
  }
  // Map generation does not advance or consume the campaign's RNG stream.
  return (Math.imul((campaignSeed ^ 0x9e3779b9) >>> 0, 2654435761) ^
    Math.imul(floor, 2246822519)) >>> 0;
}

export function tileAt(layout: DungeonLayout, x: number, z: number): DungeonTile {
  return x >= 0 && z >= 0 && x < layout.width && z < layout.height
    ? layout.tiles[indexOf(layout.width, x, z)] : "wall";
}

export function dungeonNeighbors(layout: DungeonLayout, p: DungeonPoint): DungeonPoint[] {
  return DIRECTIONS.map(([dx, dz]) => ({x: p.x + dx, z: p.z + dz}))
    .filter(({x,z}) => tileAt(layout, x, z) !== "wall");
}

/** A room's dimensions are its bounding box, not a promise that every
 * enclosed cell is open. The canonical tile grid owns the actual footprint. */
export function dungeonRoomContains(layout:DungeonLayout,room:DungeonRoom,p:DungeonPoint):boolean {
  return Math.abs(p.x-room.x)<room.width/2&&Math.abs(p.z-room.z)<room.height/2&&
    tileAt(layout,p.x,p.z)==="room";
}
export function dungeonRoomCells(layout:DungeonLayout,room:DungeonRoom):DungeonPoint[]{
  const cells:DungeonPoint[]=[];
  for(let z=room.z-(room.height-1)/2;z<=room.z+(room.height-1)/2;z++)
    for(let x=room.x-(room.width-1)/2;x<=room.x+(room.width-1)/2;x++)
      if(dungeonRoomContains(layout,room,{x,z}))cells.push({x,z});
  return cells;
}

/** Bounded grid BFS: a future AI can use this identical navigable geometry. */
export function dungeonShortestPath(
  layout: DungeonLayout, from: DungeonPoint, to: DungeonPoint,
): DungeonPoint[] {
  if (tileAt(layout, from.x, from.z) === "wall" ||
      tileAt(layout, to.x, to.z) === "wall") return [];
  const start = indexOf(layout.width, from.x, from.z);
  const goal = indexOf(layout.width, to.x, to.z);
  const queue = [start], previous = new Int32Array(layout.tiles.length).fill(-1);
  previous[start] = start;
  for (let cursor = 0; cursor < queue.length && previous[goal] === -1; cursor++) {
    const point = queue[cursor];
    const x = point % layout.width, z = Math.floor(point / layout.width);
    for (const next of dungeonNeighbors(layout, {x,z})) {
      const key = indexOf(layout.width, next.x, next.z);
      if (previous[key] !== -1) continue;
      previous[key] = point;
      queue.push(key);
    }
  }
  if (previous[goal] === -1) return [];
  const result: DungeonPoint[] = [];
  for (let cell = goal; ; cell = previous[cell]) {
    result.push({x: cell % layout.width, z: Math.floor(cell / layout.width)});
    if (cell === start) break;
  }
  return result.reverse();
}

function shuffle<T>(array: T[], rng: SeededRandom): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * Room-first sectors keep landmark chambers separated by real stone.
 * Connect the room graph before placing sites: a perimeter cycle guarantees
 * two independent inter-room routes; a seeded inner cross-link is optional.
 * Tile geometry remains the sole navigation/LOS/rendering authority.
 */
export function generateDungeonLayout(
  campaignSeed: number, floor = 7, width = 31, height = 31,
): DungeonLayout {
  if (width < 15 || height < 15 || width > 61 || height > 61 ||
      width % 2 !== 1 || height % 2 !== 1 ||
      !Number.isSafeInteger(width) || !Number.isSafeInteger(height)) {
    throw new RangeError("Dungeon dimensions must be odd integers 15–61");
  }
  const seed = dungeonSeed(campaignSeed, floor);
  const random = new SeededRandom(seed);
  const tiles: DungeonTile[] = Array(width * height).fill("wall");
  const entrance={x:1,z:1};
  const open=(x:number,z:number,kind:DungeonTile)=>{
    const i=indexOf(width,x,z);
    if(x<=0||z<=0||x>=width-1||z>=height-1)
      throw new RangeError("Dungeon carve crossed its boundary");
    if(tiles[i]!=="room"||kind==="room")tiles[i]=kind;
  };
  // Six sectors on large maps, four on small maps; rotate the large
  // composition with the seed instead of using one identical floor plan.
  const largeX=width>=27,largeZ=height>=27;
  const wide=largeX&&(!largeZ||random.int(2)===0);
  const columns=wide?3:2,rows=!wide&&largeZ?3:2;
  const rooms:DungeonRoom[]=[];
  const sector=(length:number,n:number,i:number)=>({
    lo:1+Math.floor((length-2)*i/n),
    hi:Math.floor((length-2)*(i+1)/n),
  });
  const oddSize=(span:number,landmark:boolean)=>{
    const max=Math.min(11,2*Math.floor((span-3)/2)+1);
    return Math.max(3,max-(landmark?0:2*random.int(2)));
  };
  const landmark=random.int(columns*rows);
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const sx=sector(width,columns,col),sz=sector(height,rows,row);
    const id=rooms.length,roomWidth=oddSize(sx.hi-sx.lo+1,id===landmark),
      roomHeight=oddSize(sz.hi-sz.lo+1,id===landmark);
    const rx=(roomWidth-1)/2,rz=(roomHeight-1)/2;
    const minX=sx.lo+1+rx,maxX=sx.hi-1-rx;
    const minZ=sz.lo+1+rz,maxZ=sz.hi-1-rz;
    const x=minX+random.int(maxX-minX+1),z=minZ+random.int(maxZ-minZ+1);
    const room={id:"room-"+id,x,z,width:roomWidth,height:roomHeight};
    rooms.push(room);
    // Large landmark halls gain a cruciform silhouette; selected smaller
    // chambers have clipped corners. The central axes remain open for
    // every existing doorway and the connected room graph.
    const shaped=rx>=2&&rz>=2&&(id===landmark||(id+seed)%3!==0);
    const cross=shaped&&rx>=3&&rz>=3&&(id===landmark||(id+seed)%2===0);
    for(let dz=-rz;dz<=rz;dz++)for(let dx=-rx;dx<=rx;dx++){
      const ax=Math.abs(dx),az=Math.abs(dz);
      if(cross&&ax>=rx-1&&az>=rz-1)continue;
      if(shaped&&!cross&&ax===rx&&az===rz)continue;
      open(x+dx,z+dz,"room");
    }
  }

  function line(a:DungeonPoint,b:DungeonPoint){
    if(a.x!==b.x&&a.z!==b.z)throw new RangeError("Corridor segment must be axial");
    const dx=Math.sign(b.x-a.x),dz=Math.sign(b.z-a.z);
    let x=a.x,z=a.z;
    for(;;){
      open(x,z,"corridor");
      if(x===b.x&&z===b.z)break;
      x+=dx;z+=dz;
    }
  }
  const roomAt=(col:number,row:number)=>rooms[row*columns+col];
  function horizontal(col:number,row:number){
    const a=roomAt(col,row),b=roomAt(col+1,row);
    const seam=sector(width,columns,col).hi;
    line(a,{x:seam,z:a.z});
    line({x:seam,z:a.z},{x:seam,z:b.z});
    line({x:seam,z:b.z},b);
  }
  function vertical(col:number,row:number){
    const a=roomAt(col,row),b=roomAt(col,row+1);
    const seam=sector(height,rows,row).hi;
    line(a,{x:a.x,z:seam});
    line({x:a.x,z:seam},{x:b.x,z:seam});
    line({x:b.x,z:seam},b);
  }
  for(let col=0;col<columns-1;col++){
    horizontal(col,0);horizontal(col,rows-1);
  }
  for(let row=0;row<rows-1;row++){
    vertical(0,row);vertical(columns-1,row);
  }
  if(columns===3&&random.int(3)!==0)vertical(1,0);
  if(rows===3&&random.int(3)!==0)horizontal(0,1);
  const first=roomAt(0,0);
  // One authentic portal approach; no decorative blind corridor branches.
  if(random.int(2)===0){
    line(entrance,{x:first.x,z:entrance.z});
    line({x:first.x,z:entrance.z},first);
  }else{
    line(entrance,{x:entrance.x,z:first.z});
    line({x:entrance.x,z:first.z},first);
  }

  // Widen selected straight corridor runs into genuine 2x3 passing bays.
  // Never carve into room bounding boxes, the border, or the portal approach.
  // Each added cell connects to a pre-existing corridor and an adjacent bay
  // cell, so this cannot introduce an unrewarded degree-one spur.
  const insideRoomBounds=(p:DungeonPoint)=>rooms.some(r=>
    Math.abs(p.x-r.x)<r.width/2&&Math.abs(p.z-r.z)<r.height/2);
  const bays:DungeonPoint[][]=[];
  const rawTile=(p:DungeonPoint)=>tiles[indexOf(width,p.x,p.z)];
  for(let z=2;z<height-2;z++)for(let x=2;x<width-2;x++){
    for(const [dx,dz] of [[1,0],[0,1]]){
      const run=[0,1,2].map(i=>({x:x+i*dx,z:z+i*dz}));
      if(run.some(p=>p.x>=width-1||p.z>=height-1||rawTile(p)!=="corridor"||
        Math.abs(p.x-entrance.x)+Math.abs(p.z-entrance.z)<5))continue;
      for(const side of [-1,1]){
        const cells=run.map(p=>({x:p.x-side*dz,z:p.z+side*dx}));
        if(cells.every(p=>p.x>0&&p.z>0&&p.x<width-1&&p.z<height-1&&
          rawTile(p)==="wall"&&!insideRoomBounds(p)))bays.push(cells);
      }
    }
  }
  let openedBays=0;
  for(const cells of shuffle(bays,random)){
    if(openedBays>=(rooms.length===4?1:2))break;
    if(!cells.every(p=>rawTile(p)==="wall"))continue;
    for(const p of cells)open(p.x,p.z,"corridor");
    openedBays++;
  }

  const draft:DungeonLayout={version:1,floor,seed,width,height,tiles,entrance,rooms,features:[]};
  const down=dungeonDownStair(draft);
  const used=new Set([indexOf(width,entrance.x,entrance.z),indexOf(width,down.x,down.z)]);
  const features:DungeonFeature[]=[];
  const eligible=(p:DungeonPoint)=>Math.abs(p.x-entrance.x)+Math.abs(p.z-entrance.z)>=6;
  const walkable=shuffle(tiles.flatMap((tile,i)=>tile==="wall"?[]:
    [{x:i%width,z:Math.floor(i/width)}]).filter(eligible),random);
  const reserve=(kind:DungeonFeatureKind,p:DungeonPoint,subtype:string)=>{
    const key=indexOf(width,p.x,p.z);
    if(used.has(key)||!eligible(p))return false;
    used.add(key);
    features.push({id:kind+"-"+features.filter(f=>f.kind===kind).length,
      kind,x:p.x,z:p.z,subtype});
    return true;
  };
  const fill=(kind:DungeonFeatureKind,subtype:string,count:number,candidates:DungeonPoint[])=>{
    let placed=features.filter(f=>f.kind===kind).length;
    for(const p of candidates){
      if(placed>=count)break;
      if(reserve(kind,p,subtype))placed++;
    }
    if(placed!==count)throw new RangeError("Insufficient dungeon sites for "+kind);
  };
  const centers=shuffle(rooms.map(({x,z})=>({x,z})),random);
  // Keep the existing site budget. Room sentries plus spaced patrol
  // origins; reserve both stairs before any feature can claim them.
  for(const p of centers)reserve("monster",p,"ghoul");
  const spaced=walkable.filter(p=>features.every(f=>
    Math.abs(f.x-p.x)+Math.abs(f.z-p.z)>=3));
  const corridors=walkable.filter(p=>tileAt(draft,p.x,p.z)==="corridor");
  const roomCells=walkable.filter(p=>tileAt(draft,p.x,p.z)==="room");
  fill("monster","ghoul",8,[...spaced.filter(p=>tileAt(draft,p.x,p.z)==="corridor"),...spaced,...walkable]);
  // One real reward per chamber where possible before using spare cells.
  // Traps favor transit corridors, but never occupy either staircase.
  const treasureCandidates=shuffle([...rooms],random).flatMap(room=>
    roomCells.filter(p=>dungeonRoomContains(draft,room,p)&&!used.has(indexOf(width,p.x,p.z))).slice(0,1));
  fill("treasure","sealed-chest",4,[...treasureCandidates,...roomCells,...walkable]);
  fill("trap","floor-spikes",4,[...corridors,...walkable]);
  return {...draft,features};
}

/** The down staircase uses a genuine connected room in the one seeded
 * floor blueprint. No new map engine, hidden teleporter or nightly roll.
 * A hero must actually discover and reach this tile before descending.
 */
export function dungeonDownStair(layout:DungeonLayout):DungeonPoint {
  if(layout.pilot)return layout.pilot.descent;
  if(layout.flood)return layout.flood.descent;
  let furthest:{point:DungeonPoint;distance:number}|null=null;
  for(const room of layout.rooms){
    const path=dungeonShortestPath(layout,layout.entrance,room);
    if(!path.length)continue;
    const distance=path.length-1;
    if(!furthest||distance>furthest.distance||
      (distance===furthest.distance&&
        (room.z<furthest.point.z||
          room.z===furthest.point.z&&room.x<furthest.point.x)))
      furthest={point:{x:room.x,z:room.z},distance};
  }
  if(!furthest)throw new RangeError("Seeded dungeon has no reachable lower staircase.");
  return furthest.point;
}

/** LEGACY Floor 01 — retained for explicit regression/archival fixtures.
 * It is never selected by the active expedition dispatcher. */
export function generateLegacyFloorOne(campaignSeed:number):DungeonLayout {
  return generateDungeonLayout(campaignSeed,1,19,19);
}

/** Floor 01: one authored, campaign-seeded blueprint; all five currently
 * accessible rooms share the normal tile graph. The sixth room is reserved
 * as sealed rock until a persistent wall-opening command exists. */
export function generateForgottenCatacombs(campaignSeed:number):DungeonLayout {
  const width=25,height=23,seed=dungeonSeed(campaignSeed,1);
  const tiles:DungeonTile[]=Array(width*height).fill("wall");
  const room=(id:string,x:number,z:number,width:number,height:number):DungeonRoom=>({id,x,z,width,height});
  const entrance=room("pilot-entrance",12,3,5,5);
  const crypt=room("pilot-crypt",5,8,7,5);
  const guard=room("pilot-guardroom",19,8,7,5);
  const treasury=room("pilot-treasury",5,17,7,5);
  const descent=room("pilot-descent",12,20,5,3);
  const sealedRoom=room("pilot-secret",18,16,5,5);
  const rooms=[entrance,crypt,guard,treasury,descent];
  const set=(x:number,z:number,kind:DungeonTile)=>{
    const i=indexOf(width,x,z);
    if(x<=0||z<=0||x>=width-1||z>=height-1)throw new RangeError("Pilot carve outside border");
    if(tiles[i]!=="room"||kind==="room")tiles[i]=kind;
  };
  for(const r of rooms)for(let dz=-(r.height-1)/2;dz<=(r.height-1)/2;dz++)
    for(let dx=-(r.width-1)/2;dx<=(r.width-1)/2;dx++)set(r.x+dx,r.z+dz,"room");
  const line=(a:DungeonPoint,b:DungeonPoint)=>{
    if(a.x!==b.x&&a.z!==b.z)throw new RangeError("Pilot corridor must be axial");
    const dx=Math.sign(b.x-a.x),dz=Math.sign(b.z-a.z);
    for(let x=a.x,z=a.z;;x+=dx,z+=dz){set(x,z,"corridor");if(x===b.x&&z===b.z)break;}
  };
  // Two independent paths from the entrance sanctuary to the fixed descent.
  line(entrance,{x:crypt.x,z:entrance.z});line({x:crypt.x,z:entrance.z},crypt);
  line(entrance,{x:guard.x,z:entrance.z});line({x:guard.x,z:entrance.z},guard);
  line(crypt,treasury);
  line(treasury,{x:treasury.x,z:descent.z});line({x:treasury.x,z:descent.z},descent);
  line(guard,{x:23,z:guard.z});line({x:23,z:guard.z},{x:23,z:descent.z});
  line({x:23,z:descent.z},descent);
  // Visible dead-end approach to each reserved breakable wall. Do not
  // open an inaccessible chamber or create a collectible until committed.
  line(crypt,{x:11,z:crypt.z});line(guard,{x:13,z:guard.z});
  line(treasury,{x:11,z:treasury.z});
  const walls:readonly PilotWall[]=[
    {id:"crypt-shortcut",x:12,z:8,opens:[{x:12,z:8}]},
    {id:"relic-seal",x:12,z:17,opens:[{x:12,z:17},{x:13,z:17},{x:14,z:17},{x:15,z:17}]},
  ];
  const features:readonly DungeonFeature[]=[
    {id:"monster-0",kind:"monster",subtype:"ghoul",x:5,z:8},
    {id:"monster-1",kind:"monster",subtype:"ghoul",x:18,z:8},
    {id:"monster-2",kind:"monster",subtype:"ghoul",x:21,z:9},
    {id:"treasure-0",kind:"treasure",subtype:"sealed-chest",x:5,z:17},
  ];
  return {version:1,floor:1,seed,width,height,tiles,entrance:{x:entrance.x,z:entrance.z},
    rooms,features,pilot:{id:"forgotten-catacombs",descent:{x:descent.x,z:descent.z},
      sanctuary:entrance,sealedRoom,walls}};
}

/** Sanctuary is actual movement policy, not a second geometry layer.
 * Only pilot monsters are excluded; heroes still use the same paths. */
export function isPilotSanctuary(layout:DungeonLayout,p:DungeonPoint):boolean {
  return layout.pilot!==undefined&&dungeonRoomContains(layout,layout.pilot.sanctuary,p);
}

/** Pure blueprint transformation for subsequent persisted Wallbreaker
 * integration. No runtime/UI calls until every consumer reads the
 * committed overlay; this must not be used as a cosmetic wall edit. */
export function previewPilotWallOpening(layout:DungeonLayout,id:PilotWallId):DungeonLayout {
  const wall=layout.pilot?.walls.find(w=>w.id===id);
  if(!wall||!layout.pilot)throw new RangeError("Unknown pilot wall");
  const tiles=[...layout.tiles];
  for(const p of wall.opens)tiles[indexOf(layout.width,p.x,p.z)]="corridor";
  const sealed=layout.pilot.sealedRoom;
  if(id==="relic-seal")for(let z=sealed.z-(sealed.height-1)/2;z<=sealed.z+(sealed.height-1)/2;z++)
    for(let x=sealed.x-(sealed.width-1)/2;x<=sealed.x+(sealed.width-1)/2;x++)
      tiles[indexOf(layout.width,x,z)]="room";
  const rooms=id==="relic-seal"&&!layout.rooms.some(r=>r.id===sealed.id)
    ?[...layout.rooms,sealed]:layout.rooms;
  const features=id==="relic-seal"&&!layout.features.some(f=>f.id==="relic-forgotten-crystal")
    ?[...layout.features,{id:"relic-forgotten-crystal",kind:"treasure" as const,subtype:"unique-relic",x:sealed.x,z:sealed.z}]:layout.features;
  return {...layout,tiles,rooms,features};
}

/** Floor 03 illumination is a deterministic projection of the existing
 * connected room ring. No new cells, feature IDs, RNG or saved state. */
export function lanternGalleryLayout(layout:DungeonLayout):DungeonLayout {
  const start=layout.rooms[0],goal=dungeonDownStair(layout);
  if(!start)return layout;
  const index=(p:DungeonPoint)=>p.z*layout.width+p.x;
  const short=dungeonShortestPath(layout,start,goal);
  // Search for a longer alternate bank by temporarily excluding a cell
  // on the shortest route. This is blueprint analysis, not a world edit.
  let alternate:DungeonPoint[]=[];
  let score=-Infinity;
  for(const p of short.slice(1,-1)){
    if(tileAt(layout,p.x,p.z)!=="corridor")continue;
    const tiles=[...layout.tiles];tiles[index(p)]="wall";
    const route=dungeonShortestPath({...layout,tiles},start,goal);
    if(!route.length)continue;
    const keep=new Set(route.map(index));
    const exclusive=short.filter(q=>!keep.has(index(q))).length;
    // Prefer a distinct, viable detour rather than a one-tile passing bay.
    if(exclusive<2)continue;
    const s=(route.length>short.length?1000:0)+exclusive*3-(route.length-short.length);
    if(s>score){alternate=route;score=s;}
  }
  const lit=new Set([...dungeonShortestPath(layout,layout.entrance,start),...(alternate.length?alternate:short)].map(index));
  const dark=new Set<number>();
  // Give the shortcut a cold, contiguous strip, including its adjacent
  // passing bays, but never darken the actual alternative or stairs.
  const entrance=index(layout.entrance),exit=index(goal);
  for(const p of short.slice(1,-1)){
    if(lit.has(index(p)))continue;
    for(const q of [p,...dungeonNeighbors(layout,p)]){
      const id=index(q);
      if(id!==entrance&&id!==exit&&id!==index(start)&&!lit.has(id))dark.add(id);
    }
  }
  // A rare seed with no distinct detour still keeps its main route lit.
  // Its side chambers provide a darkness experiment without sealing access.
  if(!dark.size)for(let i=0;i<layout.tiles.length;i++)
    if(layout.tiles[i]!=="wall"&&!lit.has(i))dark.add(i);
  return {...layout,gallery:{dark:layout.tiles.map((_,i)=>dark.has(i))}};
}
export const galleryDark=(layout:DungeonLayout,index:number):boolean=>layout.gallery?.dark[index]===true&&!layout.gallery.luminous;
export function galleryTint(layout:DungeonLayout,index:number):string|undefined {
  if(!layout.gallery||layout.tiles[index]==="wall")return undefined;
  return galleryDark(layout,index)?"#404858":layout.gallery.luminous&&layout.gallery.dark[index]?"#d5a862":"#87724e";
}

/** One seeded geometry contract for all ordinary floors. Floor 01 is the
 * active authored pilot; the legacy generator remains explicit only. */
export function generateExpeditionLayout(
  campaignSeed: number, floor: number, openedWalls:readonly PilotWallId[] = [],lowered=false,luminous=false,
): DungeonLayout {
  if(floor===1)return openedWalls.reduce(previewPilotWallOpening,generateForgottenCatacombs(campaignSeed));
  if(floor===floodedHalls.floor)return generateFloodedHalls(dungeonSeed(campaignSeed,floor),lowered);
  if(floor===3){
    const base=lanternGalleryLayout(generateDungeonLayout(campaignSeed,floor,19,19));
    return luminous&&base.gallery?{...base,gallery:{...base.gallery,luminous:true}}:base;
  }
  return floor === 4
    ? generateDungeonLayout(campaignSeed, floor, 19, 19)
    : generateDungeonLayout(campaignSeed, floor);
}

/** Saved interventions and timed water level; no global mutable map/cache. */
export function liveExpeditionLayout(state:{readonly seed:number;readonly galvik?:{readonly ebbUntil:number;readonly lumenUntil?:number};readonly worldClock?:{readonly tick:number};readonly dungeonWorlds:readonly {readonly floor:number;readonly world:{readonly openedWalls?:readonly PilotWallId[]}}[]},floor:number):DungeonLayout {
  return generateExpeditionLayout(state.seed,floor,state.dungeonWorlds.find(w=>w.floor===floor)?.world.openedWalls,
    !!state.galvik&&state.galvik.ebbUntil>(state.worldClock?.tick??0),
    (state.galvik?.lumenUntil??0)>(state.worldClock?.tick??0));
}
export function dungeonGeometryKey(layout:DungeonLayout):string{
  return layout.floor+":"+layout.seed+":"+(layout.flood?.lowered?"ebb":"")+(layout.gallery?.luminous?"lumen":"")+(layout.pilot?.walls.filter(w=>tileAt(layout,w.x,w.z)!=="wall").map(w=>w.id).join(",")??"");
}
