import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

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
    root.parent=bed;root.position.set(lead?.398:-.655,.44,lead?.62:.35);
    root.rotation.y=lead?.33:-.78;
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
      return work.add(MeshBuilder.CreateSphere("bound",{diameterX:w,diameterY:h,diameterZ:d,segments:12},scene),m,x,y,z);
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
    for(const s of [-1,1]){
      oval(mail,.244*s,.425,-.128,.16,.322,.232).rotation.set(.4,0,.23*s);
      oval(skin,.259*s,.314,-.19,.114,.32,.121).rotation.x=.52;
      oval(skin,.246*s,.21,-.292,.124,.127,.131);
      oval(skin,.177*s,.211,-.366,.122,.114,.311).rotation.y=.76*s;
      // The rope follows each wrist rather than floating across both palms.
      for(let j=0;j<5;j++){
        const rope=work.ring(flax,s*(.092+.01*j),.206,-.457+.01*j,.115,.013);
        rope.rotation.y=s*(.76+.05*Math.sin(j));
      }
      oval(skin,.062*s,.202,-.508,.089,.092,.113);
      for(let j=0;j<4;j++)oval(skin,s*(.033+.019*j),.19,-.555,.024,.069,.043).rotation.x=-.27;
      oval(skin,.038*s,.236,-.534,.038,.041,.087).rotation.y=-s*.49;
      oval(iron,.177*s,.084,-.217,.206,.19,.627).rotation.y=-s*.2;
      work.drum(woodEdge,s*.233,-.146,-.423,.134,.418,.177);
      oval(leather,s*.233,-.33,-.486,.147,.13,.286);
    }
    for(let i=0;i<3;i++){
      const tie=work.ring(flax,0,.208,-.451+.013*i,.219,.015);
      tie.scaling.z=.35;
    }
    work.finish(root);
    return {root,head};
  }
  return {lead:figure(true),other:figure(false)};
}
