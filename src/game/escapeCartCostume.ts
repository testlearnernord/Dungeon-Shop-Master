import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

/** Tie the same pair of posed cuffs used by the threshold cords. The lap
 * stays on the sprung bench as the camera rises and turns to the riders. */
function boundSeat(bed:TransformNode,flax:ReturnType<typeof metal>){
  const scene=bed.getScene(),anchor=new TransformNode("cart-seat",scene);
  anchor.parent=bed;anchor.position.set(-.06,-.43,-1.02);
  const wraps=[-1,1].map(side=>{
    const coil=new TransformNode("cart-cuff-"+side,scene),rope=new Stonework(scene,"wrist");
    for(let i=-2;i<=2;i++){
      const loop=MeshBuilder.CreateTorus("twine",{diameter:.118,thickness:.014,tessellation:24},scene);
      rope.add(loop,flax,0,i*.014,0).rotation.z=.055*Math.sin(i+side);
    }
    rope.finish(coil);coil.setEnabled(false);return coil;
  });
  const path=Array.from({length:13},()=>Vector3.Zero());
  const link=MeshBuilder.CreateTube("cart-tie",{path,radius:.009,tessellation:8,updatable:true},scene);
  link.material=flax;link.isPickable=false;link.setEnabled(false);
  return {anchor,lift:0,pose(cuffs:readonly TransformNode[]){
    for(const [i,coil] of wraps.entries()){
      if(!coil.parent){coil.parent=cuffs[i];coil.setEnabled(true);}
    }
    const a=cuffs[0].computeWorldMatrix(true).getTranslation(),b=cuffs[1].computeWorldMatrix(true).getTranslation();
    for(let i=0;i<path.length;i++){
      const u=i/(path.length-1);
      Vector3.LerpToRef(a,b,u,path[i]);
      path[i].y-=.052*Math.sin(Math.PI*u);
    }
    MeshBuilder.CreateTube("cart-tie",{path,instance:link},scene);
    link.setEnabled(true);
  }};
}

export function passengers(bed:TransformNode){
  const scene=bed.getScene();
  const {iron,woodEdge,bronze}=shopFinish(scene);
  const leather=metal(scene,"leather","#644233",.075),flax=metal(scene,"hemp","#ac8c5c",.03);
  const mail=metal(scene,"riveted mail","#a0a9a9",.31);
  const loops=new DynamicTexture("mail",512,scene,true);
  const c=loops.getContext() as CanvasRenderingContext2D;
  c.fillStyle="#1d2025";c.fillRect(0,0,512,512);
  for(let y=0;y<530;y+=8)for(let x=-16;x<528;x+=16){
    c.beginPath();c.ellipse(x+y%16,y,8,5,y%16?.44:-.44,0,Math.PI*2);
    c.lineWidth=4;c.strokeStyle="#474e53";c.stroke();
    c.lineWidth=1.5;c.strokeStyle="#d6d3c7";c.stroke();
  }
  loops.update();mail.diffuseTexture=loops;
  function figure(lead:boolean){
    const root=new TransformNode(lead?"ralof":"fellow-prisoner",scene);
    root.parent=bed;root.position.set(lead?.398:-.655,.465,lead?.62:.49);
    root.rotation.y=lead?.33:-.61;
    const head=new TransformNode("gaze",scene);head.parent=root;head.position.set(0,.775,-.153);
    const skin=metal(scene,"skin",lead?"#a77a64":"#886550",.039);
    const cloak=metal(scene,"wool",lead?"#364450":"#4e493e",.025);
    const hem=metal(scene,"mantle",lead?"#566571":"#615d4c",.04);
    const wool=new DynamicTexture("weave",256,scene,true);
    const brush=wool.getContext() as CanvasRenderingContext2D;
    for(let i=0;i<256;i++){
      brush.fillStyle=`hsl(35 6% ${86+8*Math.sin(i*81.2)}%)`;brush.fillRect(i,0,1,256);
      brush.fillStyle=i%2?"#0002":"#fff2";brush.fillRect(0,i,256,1);
    }
    wool.update();cloak.diffuseTexture=hem.diffuseTexture=wool;
    const work=new Stonework(scene,"costume");
    function oval(m:typeof skin,x:number,y:number,z:number,w:number,h:number,d:number){
      const mesh=MeshBuilder.CreateSphere("bound",{diameterX:w,diameterY:h,diameterZ:d,segments:12},scene);
      // Wool sleeves batch with the vertex-shaded folds of the mantle.
      if(m===cloak||m===hem)mesh.setVerticesData(VertexBuffer.ColorKind,new Float32Array(mesh.getTotalVertices()*4).fill(1));
      return work.add(mesh,m,x,y,z);
    }
    // Uneven layers of folded wool drape low over the breast.
    function drape(m:typeof skin,rows:number[][],tilt:number){
      const pathArray=rows.map(([y,w,d,dip])=>Array.from({length:49},(_,i)=>{
        const a=i/48*Math.PI*2,s=Math.sin(a),f=Math.cos(a),r=.007*Math.cos(9*a+y*22)+.004*Math.sin(13*a);
        return new Vector3(s*(w+r),y+tilt*s-dip*Math.max(f,0)+r,-.15*y-(d+r)*f);
      }));
      const mantle=MeshBuilder.CreateRibbon("mantle",{pathArray,sideOrientation:Mesh.DOUBLESIDE},scene);
      // Shade the inside and lower seam of each fold, including the back
      // of the double-sided ribbon. No shadow map for this short ride.
      const shades:number[]=[];
      for(let i=0;i<mantle.getTotalVertices();i++){
        const row=Math.floor(i/49)%rows.length;
        const shade=(row===0?.52:row===1?1:row===2?.76:.44)*(.94+.06*Math.cos(i*.79));
        shades.push(shade,shade,shade,1);
      }
      mantle.setVerticesData(VertexBuffer.ColorKind,shades);
      work.add(mantle,m,0,0,0);
    }
    drape(cloak,[[0,.20,.16,0],[.26,.19,.15,0],[.51,.24,.163,0],[.592,.197,.133,0],[.635,.075,.08,0]],0);
    drape(hem,[[.445,.263,.187,.134],[.49,.286,.204,.123],[.572,.263,.198,.094],[.64,.18,.142,.08],[.65,.095,.105,0]],.045);
    drape(cloak,[[.53,.288,.217,.138],[.56,.294,.237,.129],[.61,.25,.203,.07],[.645,.193,.175,.04],[.675,.075,.083,0]],-.044);
    drape(hem,[[.6,.242,.218,.115],[.63,.216,.224,.088],[.669,.125,.171,.04],[.65,.068,.07,0]],.03);
    oval(skin,0,.645,-.132,.128,.165,.123);
    drape(cloak,[[.632,.18,.179,.046],[.655,.17,.168,.04],[.691,.12,.143,.026],[.686,.057,.086,0]],-.016);
    work.block(leather,-.058,.278,-.258,.069,.407,.031).rotation.set(-.26,0,-.64);
    for(const side of [-1,1])for(let i=0;i<17;i++){
      const t=i*.021;
      work.block(flax,-.164+.6*t+side*.022,.136+.806*t-side*.017,-.236-.255*t,.003,.009,.003).rotation.z=-.64;
    }
    work.ring(bronze,.086,.455,-.331,.061,.009);
    work.block(bronze,.086,.455,-.332,.006,.084,.006).rotation.z=.64;
    const lap=new TransformNode("prisoner-lap",scene);lap.parent=bed;
    lap.position.copyFrom(root.position);lap.rotation.y=root.rotation.y;
    const seated=new Stonework(scene,"prisoner");
    for(const s of [-1,1]){
      oval(mail,.244*s,.425,-.128,.16,.322,.232).rotation.set(.4,0,.23*s);
      oval(cloak,.257*s,.314,-.19,.142,.32,.152).rotation.x=.52;
      oval(cloak,.246*s,.21,-.292,.137,.139,.148);
      oval(hem,.177*s,.211,-.366,.133,.123,.305).rotation.y=.76*s;
      oval(leather,.137*s,.21,-.41,.138,.124,.125).rotation.y=.76*s;
      oval(skin,.099*s,.21,-.46,.096,.096,.167).rotation.y=.76*s;
      // The rope follows each wrist rather than floating across both palms.
      for(let j=0;j<5;j++){
        const rope=work.ring(flax,s*(.092+.01*j),.206,-.457+.01*j,.115,.013);
        rope.rotation.y=s*(.76+.05*Math.sin(j));
      }
      oval(skin,.065*s,.202,-.508,.098,.087,.123).rotation.y=-s*.32;
      for(let j=0;j<4;j++){
        const x=s*(.032+.021*j),z=-.559+.005*j;
        oval(skin,x,.192-.002*j,z,.026,.067-.004*j,.038).rotation.x=-.44;
        oval(skin,x,.167,z+.024,.023,.027,.049).rotation.x=.28;
      }
      oval(skin,.035*s,.229,-.539,.038,.036,.079).rotation.y=s*.52;
      // Anchor both boots to the boards when a torso leans forward.
      seated.add(MeshBuilder.CreateSphere("trousers",{diameterX:.206,diameterY:.19,diameterZ:.627},scene),
        iron,.177*s,.084,-.217).rotation.y=-s*.2;
      seated.drum(woodEdge,s*.233,-.146,-.423,.134,.418,.177);
      seated.drum(leather,s*.233,-.034,-.423,.184,.073,.193);
      seated.add(MeshBuilder.CreateSphere("boot",{diameterX:.147,diameterY:.13,diameterZ:.286},scene),
        leather,s*.233,-.33,-.486);
    }
    for(let i=0;i<3;i++){
      const tie=work.ring(flax,0,.208,-.451+.013*i,.337,.014);
      tie.scaling.z=.36;
    }
    work.finish(root);seated.finish(lap);
    return {root,head};
  }
  return {lead:figure(true),other:figure(false),seat:boundSeat(bed,flax)};
}
