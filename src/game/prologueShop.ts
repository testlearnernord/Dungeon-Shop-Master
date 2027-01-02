import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {Scene} from "@babylonjs/core/scene";
import type {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {metal,painted,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {cloneShopStockModel,getShopStockTemplates} from "./shopStockAssets.ts";
import {createGalvikBody} from "./galvikBody.ts";
import {SECRET_DOOR} from "./secretDoorSwing.ts";
import {ease} from "./escapeJourney.ts";
import {GRAVEYARD_POSITION,CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import type {TettelVisual} from "./tettelVisual.ts";
import type {prologueFrame} from "./galvikPrologue.ts";

/** Disposable props in the real shop. Even the bread is a display clone.
 * Keep borrowed geometry, material slots and the portrait intact on Skip. */
export function prologueShop(scene:Scene,worker:TettelVisual){
  const root=new TransformNode("alric-shop",scene);
  const hinge=scene.getTransformNodeByName("galvik-portrait-secret-hinge");
  const closed=hinge?.rotation.y??0;
  const {woodEdge,iron,bronze,gold}=shopFinish(scene);
  const blue=metal(scene,"bottle-rim","#388bce");
  const glaze=metal(scene,"bottle-glaze","#6ca8ab",.74);
  const ink=metal(scene,"ink-stroke","#281006");
  const glow=metal(scene,"wrist-seal","#c793ff");
  glow.emissiveColor.set(.76,.38,1);
  const own=[blue,glaze,ink,glow];
  function group(id:string){
    const g=new TransformNode("alric-"+id,scene);g.parent=root;
    return g;
  }
  const bottle=group("glass"),jar=new Stonework(scene,"alric-glass");
  jar.drum(glaze,0,0,0,.148,.2,.13,24);
  jar.ring(blue,0,.096,0,.137,.016).rotation.x=0;
  jar.drum(blue,0,-.099,0,.15,.015,.15,24);
  jar.drum(ink,0,.101,0,.114,.002,.114,24);
  jar.finish(bottle);
  const loaf=group("bread");
  void getShopStockTemplates(scene).then(templates=>{
    if(root.isDisposed())return;
    const template=templates.get("bread");
    if(!template)return;
    const bread=cloneShopStockModel(template,"alric-waybread");
    bread.parent=loaf;bread.scaling.setAll(.85);
  }).catch(()=>{/* The shop reports stock loader failures. */});

  // Lettering is painted onto the actual pages and the grave marker.
  // Never draw dialogue or a fullscreen still over the scene.
  function inscription(id:string,width:number,depth:number,board=false){
    const prop=group(id),pieces=new Stonework(scene,"alric-"+id);
    pieces.block(board?woodEdge:iron,0,-.023,0,width+.026,.04,depth+.025);
    if(!board)for(const x of [-1,1])pieces.block(bronze,x*(width*.5-.014),-.014,0,.012,.02,depth);
    pieces.finish(prop);
    const mat=metal(scene,id,"#ffffff",0);own.push(mat);
    const surface=MeshBuilder.CreateGround(id,{width,height:depth},scene);
    surface.parent=prop;surface.material=mat;surface.isPickable=false;
    const map=painted(scene,id,512,()=>{});
    mat.diffuseTexture=map;mat.emissiveColor.set(.36,.31,.25);
    const c=map.getContext() as CanvasRenderingContext2D;
    let last=-1;
    const write=(length:number)=>{
      if(length===last)return;
      last=length;
      const base=c.createLinearGradient(0,0,512,90);
      base.addColorStop(0,board?"#8b4e23":"#c89e60");
      base.addColorStop(.58,board?"#d39b55":"#fbe5ae");
      base.addColorStop(1,board?"#9a5526":"#d4ae71");
      c.fillStyle=base;c.fillRect(0,0,512,512);
      c.fillStyle=board?"#6e371933":"#65361c16";
      for(let i=0;i<420;i++)c.fillRect(i*97%512,i*157%512,board?140:3,2);
      c.textAlign="center";c.fillStyle="#3c2012";c.strokeStyle="#894b2c";
      c.lineWidth=3;c.strokeRect(16,21,480,470);
      if(board){
        c.font="bold 180px Georgia, serif";
        c.fillText("ALRIC".slice(0,length),256,326,410);
      }else if(id==="ledger"){
        c.font="bold 38px Georgia, serif";c.fillText("Book of Debt",256,97);
        for(let i=0;i<6;i++)c.fillRect(44,131+i*59,424,2);
        c.font="italic bold 40px Georgia, serif";
        c.textAlign="left";c.fillText("Alric".slice(0,length),51,176);
        c.font="italic 30px Georgia, serif";c.fillText("Waybread",209,176);
        c.textAlign="right";c.fillText("4 g",456,176);
      }else{
        c.font="bold 33px Georgia, serif";c.fillText("DEED OF SALE",256,90);
        c.font="italic 25px Georgia, serif";c.fillText("Customers for all eternity",256,150);
        for(let i=0;i<7;i++)c.fillRect(61,188+i*17,370-(i*47)%92,3);
        c.font="italic 55px Georgia, serif";c.fillText("Galvik",157,395);
        c.translate(385,383);c.fillStyle="#862b2c";c.beginPath();c.arc(0,0,67,0,Math.PI*2);c.fill();
        c.fillStyle="#e9b46b";for(let i=0;i<8;i++){c.fillRect(-3,-53,6,25);c.rotate(Math.PI/4);}
        c.rotate(Math.PI/4);c.fillRect(-14,-14,28,28);c.resetTransform();
      }
      map.update();
    };
    write(board?0:5);
    return {prop,write};
  }
  const ledger=inscription("ledger",.44,.39);
  ledger.prop.position.set(-4.3,.982,-4.73);ledger.prop.rotation.y=Math.PI/2;
  const deed=inscription("contract",.56,.62);
  deed.prop.position.set(-2.28,1.165,-9.15);deed.prop.rotation.y=Math.PI+.53;
  const marker=inscription("marker",.566,.176,true);
  marker.prop.position.set(5.5,-3.54,-30.67);
  marker.prop.rotation.y=Math.PI;
  const pen=group("stylus"),shaft=new Stonework(scene,"alric-point");
  shaft.drum(ink,0,.064,0,.008,.128,.018);
  shaft.drum(gold,0,.015,0,.002,.03,.013);
  shaft.finish(pen);
  const body=createGalvikBody(scene,"prologue-galvik");
  const cuffs=body.sockets.map(({cuff})=>{
    const mesh=MeshBuilder.CreateTorus("alric-cuff",{diameter:.135,thickness:.015,tessellation:24},scene);
    mesh.parent=cuff;mesh.material=glow;
    const cord=MeshBuilder.CreateCylinder("alric-thread",{height:1,diameter:.012},scene);
    cord.parent=root;cord.material=glow;
    return {mesh,cord,cuff};
  });
  const dir=new Vector3();
  return {
    pose(t:number,f:ReturnType<typeof prologueFrame>,lens:FreeCamera){
      const door=f.id==="threshold",sale=f.id==="shop",desk=f.id==="credit";
      const grave=f.id==="grave"||f.id==="marker";
      if(hinge)hinge.rotation.y=closed+SECRET_DOOR.openAngle*ease(t,44,46.6)*(1-ease(t,99,102));
      deed.prop.setEnabled(f.id==="contract");ledger.prop.setEnabled(sale||desk);
      if(desk)ledger.write(Math.floor(5.01*ease(t,30.95,32.7)));
      loaf.setEnabled(sale||desk);
      loaf.position.set(-4.11-.18*ease(t,25.9,27)+.32*ease(t,29.3,30.3),.97,-3.96);
      bottle.setEnabled(f.id==="glass"||sale);
      const roll=ease(t,18.75,21.64);
      bottle.position.set(-4.1,.078,-2.83-1.42*roll);
      bottle.rotation.set(0,0,Math.PI/2);bottle.rotation.x=roll*18.6;
      marker.prop.setEnabled(grave);
      if(grave)marker.write(Math.floor(5.01*ease(t,97.04,99.62)));
      pen.setEnabled(desk||f.id==="marker");
      if(desk){
        pen.position.set(-4.24,.987,-4.556-.097*ease(t,30.95,32.7)+.004*Math.sin(28*t));
        pen.rotation.set(-.42,0,-.8);
      }else{
        pen.position.set(5.695-.39*ease(t,97.04,99.62),-3.534,-30.67+.013*Math.sin(29*t));
        pen.rotation.set(-.31,0,-.63);
      }
      const strain=ease(t,11.38,11.94)*(1-ease(t,13.43,14.22));
      body.root.setEnabled(door&&strain>0&&body.available);
      if(door&&strain>0){
        body.root.position.set(lens.position.x,0,lens.position.z-.08);
        body.pose({time:t,hands:[-1,1].map(side=>({
          wrist:new Vector3(side*.255,1.36+.135*strain,.53),
          forward:new Vector3(side*.14,.38,.89),palm:new Vector3(-side,-.22,.13),curl:.27
        }))});
      }
      for(const {mesh,cord,cuff} of cuffs){
        cord.setEnabled(strain>0&&body.available);mesh.visibility=cord.visibility=strain;
        if(!cord.isEnabled())continue;
        const p=cuff.computeWorldMatrix(true).getTranslation();
        dir.set(-4,1.58,11.48).subtractInPlace(p);
        cord.position.copyFrom(p).addInPlace(dir.scale(.5));
        cord.scaling.y=dir.length();
        cord.rotation.z=-Math.atan2(dir.x,Math.hypot(dir.y,dir.z));
        cord.rotation.x=Math.atan2(dir.z,dir.y);
      }
      if(grave){
        worker.root.setEnabled(true);
        worker.root.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y,GRAVEYARD_POSITION.z+1);
        worker.root.rotation.y=0;
        worker.sit(new Vector3(5.5,-3.86,-31),t<95?lens.position:marker.prop.position,t);
      }else if(sale||f.id==="promise"){
        worker.root.setEnabled(true);worker.root.position.set(sale?-5.14:-5.46,0,-4.48);
        worker.root.rotation.y=Math.PI/2;
        worker.animate("cashier",t,0,null,sale?t-22:Infinity,.16,-.1,"player");
      }
    },
    dispose(){
      if(hinge)hinge.rotation.y=closed;
      body.dispose();root.dispose();for(const mat of own)mat.dispose(false,true);
    },
  };
}
