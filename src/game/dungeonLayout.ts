import {floodedHalls,generateFloodedHalls,type FloodMap} from "./floodedHalls.ts";
import { SeededRandom, validateSeed } from "./random.ts";

/**
 * Persistent room-first geometry blueprint for the numbered dungeon. This is deliberately pure:
 * campaign seed + floor ID, never the day-tick RNG, determines the map.
 */
export interface TerrainEdit { readonly cell:number; readonly value:0|1|2 }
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
  readonly descent?:DungeonPoint;
  readonly rooms: readonly DungeonRoom[];
  readonly features: readonly DungeonFeature[];
  readonly pilot?:PilotFloorBlueprint;
  readonly flood?:FloodMap;
  readonly gallery?:{readonly dark:readonly boolean[];readonly luminous?:boolean;readonly sources?:readonly number[];readonly baseDark?:readonly boolean[]};
  readonly terrain?:readonly TerrainEdit[];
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

export function dungeonWalkable(layout:DungeonLayout,p:DungeonPoint):boolean {
  return tileAt(layout,p.x,p.z)!=="wall" && layout.flood?.depth[p.z*layout.width+p.x]!==2;
}
export function dungeonNeighbors(layout: DungeonLayout, p: DungeonPoint): DungeonPoint[] {
  return DIRECTIONS.map(([dx, dz]) => ({x: p.x + dx, z: p.z + dz}))
    .filter(q=>dungeonWalkable(layout,q));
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
  if (!dungeonWalkable(layout,from)||!dungeonWalkable(layout,to)) return [];
  const start = indexOf(layout.width, from.x, from.z);
  const goal = indexOf(layout.width, to.x, to.z);
  const {width,height,tiles,flood}=layout;
  const queue = [start], previous = new Int32Array(tiles.length).fill(-1);
  previous[start] = start;
  for (let cursor = 0; cursor < queue.length && previous[goal] === -1; cursor++) {
    const point = queue[cursor];
    const x = point % width, z = Math.floor(point / width);
    // Keep the canonical N/E/S/W tie order, without allocating four points
    // and a filtered array for each visited cell.
    for (const [dx,dz] of DIRECTIONS) {
      const nx=x+dx,nz=z+dz;
      if(nx<0||nz<0||nx>=width||nz>=height)continue;
      const key = indexOf(width,nx,nz);
      if (previous[key] !== -1||tiles[key]==="wall"||flood?.depth[key]===2) continue;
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
  if(layout.descent)return layout.descent;
  const cached=expeditionStairs.get(layout);
  if(cached)return cached;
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
  if(immutableExpeditionLayouts.has(layout)){
    Object.freeze(furthest.point);
    expeditionStairs.set(layout,furthest.point);
  }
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

/**
 * Floor 03: a ruined lantern sanctuary, not the ordinary 4-room ring.
 * A short central approach crosses a dark gallery; a longer perimeter
 * route gives cautious adventurers a fully lit choice. Mirror by seed.
 */
export function generateLanternGalleries(campaignSeed:number):DungeonLayout {
  const width=25,height=23,seed=dungeonSeed(campaignSeed,3);
  const tiles:DungeonTile[]=Array(width*height).fill("wall");
  const point=(x:number,z:number)=>({x:seed%2?width-1-x:x,z});
  const set=(x:number,z:number,kind:DungeonTile)=>{
    const p=point(x,z),i=p.z*width+p.x;
    if(x<=0||x>=width-1||z<=0||z>=height-1)throw new RangeError("Gallery boundary");
    if(tiles[i]!=="room"||kind==="room")tiles[i]=kind;
  };
  const rooms:DungeonRoom[]=[];
  const chamber=(id:string,x:number,z:number,w:number,h:number,shape:(dx:number,dz:number,rx:number,rz:number)=>boolean)=>{
    const rx=(w-1)/2,rz=(h-1)/2;
    rooms.push({id,...point(x,z),width:w,height:h});
    for(let dz=-rz;dz<=rz;dz++)for(let dx=-rx;dx<=rx;dx++)if(shape(dx,dz,rx,rz))set(x+dx,z+dz,"room");
  };
  const full=()=>true;
  const clipped=(dx:number,dz:number,rx:number,rz:number)=>Math.abs(dx)!==rx||Math.abs(dz)!==rz;
  chamber("lantern-court",12,3,7,5,clipped);
  chamber("candle-chapel",4,7,5,7,(dx,dz)=>Math.abs(dx)+Math.abs(dz)<5);
  chamber("blind-gallery",12,10,5,9,(dx,dz)=>Math.abs(dx)<=1||Math.abs(dz)<=1);
  chamber("watchers-hall",20,7,7,5,clipped);
  chamber("whispering-crypt",4,17,5,7,full);
  chamber("black-sanctum",20,19,7,5,(dx,dz)=>Math.abs(dx)<=1||Math.abs(dz)<=1);
  const line=(ax:number,az:number,bx:number,bz:number)=>{
    if(ax!==bx&&az!==bz)throw new RangeError("Gallery corridor must be axial");
    const dx=Math.sign(bx-ax),dz=Math.sign(bz-az);
    for(let x=ax,z=az;;x+=dx,z+=dz){set(x,z,"corridor");if(x===bx&&z===bz)break;}
  };
  line(12,1,12,10);
  line(12,3,4,3);line(4,3,4,17);
  line(4,17,4,21);line(4,21,20,21);line(20,21,20,19);
  line(12,10,12,19);line(12,19,20,19);
  line(12,3,20,3);line(20,3,20,7);
  line(20,7,20,12);line(20,12,12,12);
  const features:DungeonFeature[]=[];
  const sites=(kind:DungeonFeatureKind,subtype:string,coords:number[][])=>coords.forEach(([x,z],i)=>features.push({id:kind+"-"+i,kind,subtype,...point(x,z)}));
  sites("monster","ghoul",[[4,7],[20,7],[12,10],[4,17],[17,19],[20,12],[12,14],[7,21]]);
  sites("treasure","sealed-chest",[[3,8],[21,8],[13,10],[3,18]]);
  sites("trap","floor-spikes",[[4,12],[12,8],[16,12],[12,21]]);
  return {version:1,floor:3,seed,width,height,tiles,entrance:point(12,1),descent:point(20,19),rooms,features};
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
  const sources=[...lit].filter((i,n)=>n%3===0);
  for(const room of layout.rooms)if(!dark.has(index(room)))sources.push(index(room));
  sources.push(entrance,exit);
  return galleryWithSources(layout,[...new Set(sources)].sort((a,b)=>a-b));

}
/** One emitter's actual connected footprint (distance in cardinal steps).
 * Both the sight mask and the observer renderer use this graph. */
export function gallerySourceCoverage(layout:DungeonLayout,start:number):ReadonlyMap<number,number>{
  const seen=new Map([[start,0]]),queue=[start];
  for(let i=0;i<queue.length;i++){
    const cell=queue[i],dist=seen.get(cell)!;
    if(dist===3)continue;
    for(const q of dungeonNeighbors(layout,{x:cell%layout.width,z:Math.floor(cell/layout.width)})){
      const key=q.z*layout.width+q.x;
      if(!seen.has(key)){seen.set(key,dist+1);queue.push(key);}
    }
  }
  return seen;
}

/** Illumination spreads along connected stone, never through a wall. */
function galleryWithSources(layout:DungeonLayout,sources:readonly number[],baseDark?:readonly boolean[]):DungeonLayout {
  const lit=new Set<number>();
  for(const start of sources)for(const cell of gallerySourceCoverage(layout,start).keys())lit.add(cell);
  const dark=layout.tiles.map((t,i)=>t!=="wall"&&!lit.has(i));
  return {...layout,gallery:{dark,sources,baseDark:baseDark??dark}};
}
export function applyTerrainEdits(layout:DungeonLayout,edits:readonly TerrainEdit[]=[]):DungeonLayout {
  if(!edits.length)return layout;
  if(layout.floor===1){
    const tiles=[...layout.tiles];
    for(const edit of edits)tiles[edit.cell]=edit.value===0?"wall":layout.tiles[edit.cell]==="wall"?"corridor":layout.tiles[edit.cell];
    return {...layout,tiles,terrain:edits};
  }
  if(layout.floor===2&&layout.flood){
    const depth=[...layout.flood.depth];
    for(const edit of edits)depth[edit.cell]=edit.value;
    return {...layout,flood:{...layout.flood,depth},terrain:edits};
  }
  if(layout.floor===3&&layout.gallery){
    const sources=new Set(layout.gallery.sources);
    for(const edit of edits)if(edit.value===0)sources.delete(edit.cell);else sources.add(edit.cell);
    return {...galleryWithSources(layout,[...sources].sort((a,b)=>a-b),layout.gallery.baseDark),terrain:edits};
  }
  return layout;
}
export const galleryDark=(layout:DungeonLayout,index:number):boolean=>layout.gallery?.dark[index]===true&&!layout.gallery.luminous;
export function galleryTint(layout:DungeonLayout,index:number):string|undefined {
  if(!layout.gallery||layout.tiles[index]==="wall")return undefined;
  return galleryDark(layout,index)?"#404858":layout.gallery.luminous&&layout.gallery.dark[index]?"#d5a862":"#87724e";
}

// Derived geometry only: bounded immutable projections, never saved state
// or a second map authority. Reuse identity for existing perception caches.
const EXPEDITION_CACHE_LIMIT=64;
const expeditionLayouts=new Map<string,DungeonLayout>();
const immutableExpeditionLayouts=new WeakSet<DungeonLayout>();
const expeditionStairs=new WeakMap<DungeonLayout,DungeonPoint>();
function freezeGeometry<T>(value:T):T{
  if(value!==null&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const child of Object.values(value))freezeGeometry(child);
    Object.freeze(value);
  }
  return value;
}

/** One seeded geometry contract for all ordinary floors. Floor 01 is the
 * active authored pilot; the legacy generator remains explicit only. */
export function generateExpeditionLayout(
  campaignSeed: number, floor: number, openedWalls:readonly PilotWallId[] = [],lowered=false,luminous=false,terrain:readonly TerrainEdit[]=[],
): DungeonLayout {
  dungeonSeed(campaignSeed,floor); // Validate before a possible cache hit.
  const key=JSON.stringify([campaignSeed,floor,floor===1?openedWalls:[],
    floor===floodedHalls.floor&&lowered,floor===3&&luminous,floor<=3?terrain:[]]);
  const cached=expeditionLayouts.get(key);
  if(cached){expeditionLayouts.delete(key);expeditionLayouts.set(key,cached);return cached;}
  // Own the edits before freezing; never freeze caller-owned saved state.
  const layout=freezeGeometry(buildExpeditionLayout(campaignSeed,floor,openedWalls,lowered,luminous,
    terrain.map(edit=>({...edit}))));
  immutableExpeditionLayouts.add(layout);
  expeditionLayouts.set(key,layout);
  if(expeditionLayouts.size>EXPEDITION_CACHE_LIMIT)expeditionLayouts.delete(expeditionLayouts.keys().next().value!);
  return layout;
}

function buildExpeditionLayout(
  campaignSeed:number,floor:number,openedWalls:readonly PilotWallId[],lowered:boolean,luminous:boolean,terrain:readonly TerrainEdit[],
):DungeonLayout {
  if(floor===1)return applyTerrainEdits(openedWalls.reduce(previewPilotWallOpening,generateForgottenCatacombs(campaignSeed)),terrain);
  if(floor===floodedHalls.floor)return applyTerrainEdits(generateFloodedHalls(dungeonSeed(campaignSeed,floor),lowered),terrain);
  if(floor===3){
    const base=lanternGalleryLayout(generateLanternGalleries(campaignSeed));
    return applyTerrainEdits(luminous&&base.gallery?{...base,gallery:{...base.gallery,luminous:true}}:base,terrain);
  }
  return floor === 4
    ? generateDungeonLayout(campaignSeed, floor, 19, 19)
    : generateDungeonLayout(campaignSeed, floor);
}

/** Saved interventions and timed water level are authoritative; cached geometry is derived and immutable. */
export function liveExpeditionLayout(state:{readonly seed:number;readonly galvik?:{readonly ebbUntil:number;readonly lumenUntil?:number};readonly worldClock?:{readonly tick:number};readonly dungeonWorlds:readonly {readonly floor:number;readonly world:{readonly openedWalls?:readonly PilotWallId[];readonly terrain?:readonly TerrainEdit[]}}[]},floor:number):DungeonLayout {
  return generateExpeditionLayout(state.seed,floor,state.dungeonWorlds.find(w=>w.floor===floor)?.world.openedWalls,
    !!state.galvik&&state.galvik.ebbUntil>(state.worldClock?.tick??0),
    (state.galvik?.lumenUntil??0)>(state.worldClock?.tick??0),state.dungeonWorlds.find(w=>w.floor===floor)?.world.terrain);
}
export function dungeonGeometryKey(layout:DungeonLayout):string{
  return layout.floor+":"+layout.seed+":"+(layout.terrain?.map(e=>e.cell+"="+e.value).join(",")??"")+":"+(layout.flood?.lowered?"ebb":"")+(layout.gallery?.luminous?"lumen":"")+(layout.pilot?.walls.filter(w=>tileAt(layout,w.x,w.z)!=="wall").map(w=>w.id).join(",")??"");
}
