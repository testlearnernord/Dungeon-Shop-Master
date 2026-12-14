import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {DUNGEON_WORLD_TILE_SIZE as TILE} from "./dungeonObservationOrientation.ts";
import {chamberNoise,type DungeonRoomArtPlan,type DungeonRoomTheme} from "./dungeonRoomArtPlan.ts";

const turn=2*Math.PI;
type Canvas=CanvasRenderingContext2D;

function pool(c:Canvas,x:number,z:number,r:number,colour:string){
  const light=c.createRadialGradient(x,z,0,x,z,r);
  light.addColorStop(0,colour+"ad");light.addColorStop(.24,colour+"59");
  light.addColorStop(.65,colour+"17");light.addColorStop(1,colour+"00");
  c.fillStyle=light;c.fillRect(x-r,z-r,2*r,2*r);
}

/** Five marks in worn brass, with the stone still visible through the gaps.
 * Local units are metres. The entire design fits inside one free tile. */
function seal(c:Canvas,theme:DungeonRoomTheme,trim:string){
  const ring=(r:number,width:number,ink:string)=>{
    c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,turn);c.stroke();
  };
  const repeat=(n:number,draw:(i:number)=>void)=>{
    c.save();
    for(let i=0;i<n;i++){draw(i);c.rotate(turn/n);}
    c.restore();
  };
  const dark="#120e12e0";
  ring(.91,.26,dark);ring(1,.044,trim);ring(.82,.034,trim);
  c.fillStyle="#130f19a6";c.beginPath();c.arc(0,0,.8,0,turn);c.fill();
  c.fillStyle=trim;
  repeat(24,i=>c.fillRect(-.023,.86,.046,i%3?.05:.11));
  c.strokeStyle=trim;c.lineWidth=.055;c.lineJoin="round";
  switch(theme){
    case "hall":
      repeat(8,i=>{
        c.beginPath();c.moveTo(-.12,.22);c.lineTo(0,i%2?.54:.78);
        c.lineTo(.12,.22);c.lineTo(0,.31);c.closePath();c.fill();
      });
      ring(.18,.06,trim);break;
    case "crypt":
      repeat(6,()=>{c.beginPath();c.ellipse(0,.39,.155,.33,0,0,turn);c.stroke();});
      ring(.25,.08,trim);break;
    case "guardroom":
      c.beginPath();c.moveTo(-.52,.47);c.lineTo(0,.64);c.lineTo(.52,.47);
      c.quadraticCurveTo(.56,-.39,0,-.69);c.quadraticCurveTo(-.56,-.39,-.52,.47);c.stroke();
      for(const y of [.22,-.07]){
        c.beginPath();c.moveTo(-.31,y-.16);c.lineTo(0,y+.035);c.lineTo(.31,y-.16);
        c.lineWidth=.115;c.stroke();
      }
      break;
    case "vault":
      repeat(8,()=>{c.fillRect(-.075,.5,.15,.23);});
      ring(.47,.08,trim);ring(.24,.08,trim);
      c.beginPath();c.arc(0,.066,.12,0,turn);c.fill();c.fillRect(-.061,-.31,.122,.38);
      break;
    case "workshop":
      repeat(12,()=>c.fillRect(-.074,.51,.148,.2));
      ring(.46,.19,trim);ring(.18,.09,trim);
      repeat(4,()=>c.fillRect(-.055,.15,.11,.24));break;
  }
}

/** Cut a dark fissure with a fine, light-catching lip and a smaller fork.
 * The existing inlay bakes these marks once, in local stone coordinates. */
function fissure(c:Canvas,noise:()=>number,steps:number,width:number){
  let x=0,y=0;
  for(let i=0;i<steps;i++){
    const dx=.09+noise()*.15,dy=(noise()-.5)*.32;
    c.lineWidth=width*(1-.65*i/steps);
    for(const offset of [.034,0]){
      c.strokeStyle=offset?"#e1c49b63":"#0c090dd4";
      c.beginPath();c.moveTo(x,y+offset);c.lineTo(x+dx,y+dy+offset);c.stroke();
    }
    x+=dx;y+=dy;
    if(steps>4&&i===2){
      c.save();c.translate(x,y);c.rotate(noise()>.5?1.05:-1.05);
      fissure(c,noise,3,width*.64);c.restore();
    }
  }
}

function weathering(c:Canvas,plan:DungeonRoomArtPlan){
  const damp=plan.theme==="crypt",ash=plan.theme==="workshop";
  for(const tile of plan.tiles){
    if(tile.reserved||tile.x===plan.floorAccent?.x&&tile.z===plan.floorAccent.z)continue;
    const noise=chamberNoise(plan.wearSeed,tile.index);
    c.save();c.translate(tile.x,tile.z);
    c.beginPath();c.rect(-TILE/2,-TILE/2,TILE,TILE);c.clip();
    if(noise()<(damp?.48:.24)){
      c.save();c.rotate(noise()*turn);c.translate(-.78,noise()-.5);
      fissure(c,noise,7+Math.floor(noise()*4),.065);c.restore();
    }
    for(const edge of tile.edges){
      if(noise()>(damp?.96:ash?.8:.48))continue;
      c.save();c.rotate(edge*turn/4);
      // Moss creeps out of damp joints. Kiln corners collect clinker and ash.
      const centre=noise()*1.5-.75;
      const depth=damp?.74:ash?.58:.35;
      for(let j=0;j<7;j++){
        const x=1.14-noise()*depth,y=centre+(noise()-.5)*1.25;
        pool(c,x,y,.21+noise()*.38,ash?"#201615":damp?"#26371e":"#302817");
        for(let i=0;i<16;i++){
          const u=x+(noise()-.5)*.46,v=y+(noise()-.5)*.54,r=.028+noise()*.089;
          c.fillStyle=ash?"#171217be":damp?"#48642ad6":"#504d28ab";
          c.fillRect(u,v,r,r*.75);
          c.fillStyle=ash?"#b3876366":damp?"#aac462a8":"#b9a56575";
          c.fillRect(u,v,r*.7,.031);
        }
      }
      c.restore();
    }
    c.restore();
  }
}

function paint(c:Canvas,plan:DungeonRoomArtPlan,trim:string,light:string){
  // Borders stop at doors. Each strip runs along the inner face of a real wall.
  for(const tile of plan.tiles)for(const edge of tile.edges){
    c.save();c.translate(tile.x,tile.z);c.rotate(edge*turn/4);
    const shade=c.createLinearGradient(0,0,TILE/2,0);
    shade.addColorStop(0,"#09071100");shade.addColorStop(.65,"#0907116b");
    shade.addColorStop(1,"#07040ad9");c.fillStyle=shade;
    c.fillRect(0,-TILE/2,TILE/2,TILE);
    c.fillStyle="#0c080ea8";c.fillRect(.75,-TILE/2,.27,TILE);
    c.fillStyle=trim+"9e";c.fillRect(.76,-TILE/2,.034,TILE);
    c.fillRect(.94,-TILE/2,.024,TILE);
    c.translate(.865,0);c.rotate(turn/8);c.fillRect(-.076,-.076,.152,.152);
    c.restore();
  }
  weathering(c,plan);
  for(const p of plan.anchors){
    pool(c,p.x,p.z,1.56,"#040409");
    pool(c,p.x,p.z,4.8,light);
    pool(c,p.x,p.z,.98,"#050206");
  }
  for(const p of plan.wallDetails)pool(c,p.x,p.z,3.8,light);
  if(plan.floorAccent){
    c.save();c.translate(plan.floorAccent.x,plan.floorAccent.z);
    seal(c,plan.theme,trim);c.restore();
  }
}

/** A single translucent pass per chamber. Only its actual tiles get triangles,
 * even for cross-shaped rooms. Reuse the shared flagstones underneath. */
export function chamberInlay(root:Mesh,plan:DungeonRoomArtPlan,trim:string,light:string,level:number){
  const {tiles,room}=plan;
  const scene=root.getScene(),id=root.name+"-inlay";
  const pixels=80;
  const map=new DynamicTexture(id,{width:room.width*pixels,height:room.height*pixels},
    scene,true,Texture.TRILINEAR_SAMPLINGMODE);
  const c=map.getContext() as Canvas;
  c.translate(c.canvas.width/2,c.canvas.height/2);
  c.scale(c.canvas.width/(TILE*room.width),-c.canvas.height/(TILE*room.height));
  paint(c,plan,trim,light);map.update(true);
  map.hasAlpha=true;map.wrapU=map.wrapV=Texture.CLAMP_ADDRESSMODE;
  const mat=new StandardMaterial(id,scene);
  mat.disableLighting=true;mat.emissiveColor=Color3.White();mat.diffuseColor=Color3.Black();
  mat.diffuseTexture=map;mat.useAlphaFromDiffuseTexture=true;mat.disableDepthWrite=true;
  // The diorama can change floors repeatedly while the shop Scene lives.
  mat.onDisposeObservable.addOnce(()=>map.dispose());
  const mesh=new Mesh(id,scene);
  const positions:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(const p of tiles){
    const first=positions.length/3;
    for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const x=p.x+dx*TILE/2,z=p.z+dz*TILE/2;
      positions.push(x,level,z);normals.push(0,1,0);
      uvs.push(.5+x/(TILE*room.width),.5+z/(TILE*room.height));
    }
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const data=new VertexData();
  data.positions=positions;data.normals=normals;data.uvs=uvs;data.indices=indices;
  data.applyToMesh(mesh);
  mesh.material=mat;mesh.parent=root;mesh.alphaIndex=-2;
  mesh.isPickable=false;mesh.checkCollisions=false;
  // Only rebuild the small index buffer on actual changes to known cells.
  const shown=tiles.map(()=>true);
  return (known?:ReadonlySet<number>)=>{
    let changed=false;
    for(let i=0;i<tiles.length;i++){
      const draw=!known||known.has(tiles[i].index);
      if(draw!==shown[i]){shown[i]=draw;changed=true;}
    }
    if(!changed)return;
    const subset=indices.filter((_,i)=>shown[Math.floor(i/6)]);
    mesh.isVisible=subset.length>0;
    if(mesh.isVisible)mesh.setIndices(subset);
  };
}
