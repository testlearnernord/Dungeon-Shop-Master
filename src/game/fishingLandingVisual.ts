import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Scene} from "@babylonjs/core/scene";
import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import {CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import {FISH_LANDING_SECONDS,sampleFishLanding} from "./fishingLandingPose.ts";

/** One physical, lit cave fish suspended from its actual mouth attachment.
 * Shared meshes are allocated once and re-used, not per landed catch. */
export function setupFishingLandingVisual(scene:Scene,camera:UniversalCamera){
  const root=new TransformNode("fishing-landed-fish",scene);
  const finish=(name:string,color:Color3,shine:number)=>{
    const mat=new StandardMaterial(name,scene);mat.diffuseColor=color;
    mat.specularColor=new Color3(shine,shine,shine);mat.specularPower=42;
    mat.emissiveColor=color.scale(.12);mat.backFaceCulling=false;return mat;
  };
  const scales=finish("fishing-cavefish-scales",Color3.White(),.68);
  scales.specularPower=64;
  scales.emissiveColor=new Color3(.13,.15,.14);
  const textureCanvas=document.createElement("canvas");
  textureCanvas.width=512;textureCanvas.height=1024;
  const ctx=textureCanvas.getContext("2d")!;
  // Original hand-built cave-trout pattern: an olive-blue spine, silver
  // flanks, warm pearl belly and small overlapping directional scales.
  const w=textureCanvas.width,h=textureCanvas.height;
  const skin=ctx.createLinearGradient(0,0,w,0);
  for(const [offset,color] of [[0,"#82a39b"],[.12,"#527c77"],[.25,"#294b4e"],
    [.38,"#547b77"],[.5,"#8ba69d"],[.62,"#b2c0aa"],[.75,"#d4d0b4"],
    [.88,"#b4c3ae"],[1,"#82a39b"]] as const)skin.addColorStop(offset,color);
  ctx.fillStyle=skin;ctx.fillRect(0,0,w,h);
  const grain=(i:number,j:number)=>{const a=Math.sin(i*12.9898+j*78.233)*43758.5453;return a-Math.floor(a);};
  for(let row=8;row<63;row++){
    const y=row*15;
    for(let i=-1;i<37;i++){
      const x=i*15+(row%2)*7.5;
      const r=grain(i,row);
      ctx.beginPath();ctx.moveTo(x-7,y);
      ctx.bezierCurveTo(x-7,y+6,x+7,y+6,x+7,y);
      ctx.lineWidth=.9;ctx.strokeStyle="rgba(13,40,44,"+(.09+r*.13)+")";ctx.stroke();
      ctx.beginPath();ctx.moveTo(x-5,y+.6);ctx.quadraticCurveTo(x,y+5,x+5,y+.6);
      ctx.strokeStyle="rgba(210,230,206,"+(.09+r*.31)+")";ctx.stroke();
      if(r>.85){
        ctx.fillStyle="rgba(26,65,58,.21)";ctx.fillRect(x+2,y-2,2,2);
      }
    }
  }
  // Diffuse dark freckling near the back; no high-contrast checkerboard.
  for(let i=0;i<320;i++){
    const x=(grain(i,8)*.48+.01)*w,y=(grain(i,6)*.72+.1)*h;
    ctx.fillStyle="rgba(17,48,49,"+(.12+grain(i,4)*.26)+")";
    ctx.beginPath();ctx.ellipse(x,y,1+grain(i,9)*2.1,1.2+grain(i,7)*2,0,0,Math.PI*2);ctx.fill();
  }
  for(const x of [w*.014,w*.49,w*.986]){
    ctx.strokeStyle="rgba(39,77,73,.38)";ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(x,170);ctx.quadraticCurveTo(x+7,390,x,905);ctx.stroke();
  }
  const ends=ctx.createLinearGradient(0,0,0,h);
  ends.addColorStop(0,"rgba(29,55,58,.44)");ends.addColorStop(.09,"rgba(29,55,58,.12)");
  ends.addColorStop(.25,"rgba(29,55,58,0)");ends.addColorStop(.80,"rgba(29,55,58,0)");
  ends.addColorStop(1,"rgba(36,67,65,.4)");
  ctx.fillStyle=ends;ctx.fillRect(0,0,w,h);
  const skinTexture=new DynamicTexture("fishing-cavefish-original-skin",textureCanvas,scene,true);
  skinTexture.update();scales.diffuseTexture=skinTexture;
  const finMat=finish("fishing-cavefish-fin",new Color3(.72,.80,.72),.38);
  const eyes=finish("fishing-cavefish-eyes",new Color3(.018,.035,.034),1);
  const iris=finish("fishing-cavefish-iris",new Color3(.54,.65,.41),.65);
  const lip=finish("fishing-cavefish-lip",new Color3(.38,.57,.53),.5);
  const gill=finish("fishing-cavefish-gill-seam",new Color3(.17,.33,.32),.25);
  const body=new Mesh("fishing-landed-body",scene);body.parent=root;body.material=scales;
  body.isPickable=false;
  // A continuous streamlined trout silhouette, not a flattened sphere.
  const rings=[[-.42,.012,.021],[-.37,.024,.038],[-.31,.044,.058],[-.24,.068,.084],
    [-.15,.087,.109],[-.055,.099,.129],[.045,.108,.133],[.13,.102,.127],
    [.21,.086,.106],[.28,.071,.085],[.34,.056,.061],[.385,.036,.034],[.408,.009,.013]];
  const positions:number[]=[],indices:number[]=[],normals:number[]=[],uvs:number[]=[];
  const sides=32,stride=sides+1;
  for(let r=0;r<rings.length;r++){
    const [z,w,h]=rings[r];
    for(let i=0;i<=sides;i++){
      const angle=2*Math.PI*i/sides,y=Math.sin(angle);
      positions.push(w*Math.cos(angle),h*y,z);
      uvs.push(i/sides,(z+.42)/.828);
    }
  }
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<sides;i++){
    const a=r*stride+i,b=a+1,c=a+stride,d=c+1;
    indices.push(a,b,c,b,d,c);
  }
  VertexData.ComputeNormals(positions,indices,normals);
  const data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.uvs=uvs;data.applyToMesh(body);
  const sphere=(name:string,parent:TransformNode,position:Vector3,scale:Vector3,mat:StandardMaterial)=>{
    const part=MeshBuilder.CreateSphere(name,{diameter:1,segments:18},scene);
    part.parent=parent;part.position.copyFrom(position);part.scaling.copyFrom(scale);
    part.material=mat;part.isPickable=false;return part;
  };
  const curve=(name:string,parent:TransformNode,points:Vector3[],radius:number,mat:StandardMaterial)=>{
    const line=MeshBuilder.CreateTube(name,{path:points,radius,tessellation:6,cap:0},scene);
    line.parent=parent;line.material=mat;line.isPickable=false;return line;
  };
  for(const side of [-1,1]){
    sphere("fishing-landed-eye-rim",root,new Vector3(side*.06,.035,.312),new Vector3(.022,.035,.037),iris);
    sphere("fishing-landed-eye",root,new Vector3(side*.07,.037,.315),new Vector3(.014,.023,.023),eyes);
    curve("fishing-landed-gill",root,[
      new Vector3(side*.061,.087,.205),new Vector3(side*.087,.063,.193),
      new Vector3(side*.097,.022,.184),new Vector3(side*.094,-.026,.19),
      new Vector3(side*.073,-.074,.211),new Vector3(side*.046,-.093,.236)],.0028,gill);
    curve("fishing-landed-jaw",root,[
      new Vector3(side*.046,-.027,.357),new Vector3(side*.031,-.018,.386),
      new Vector3(side*.005,-.012,.405)],.003,gill);
  }
  sphere("fishing-landed-mouth",root,new Vector3(0,-.013,.406),new Vector3(.043,.013,.012),lip);
  // Curved slim fin membranes. A central root fans toward a rounded outer
  // edge, with translucency-like vertex tint and physical fine rays.
  const fishFin=(name:string,parent:TransformNode,origin:Vector3,edge:Vector3[])=>{
    const mesh=new Mesh(name,scene);mesh.parent=parent;mesh.material=finMat;mesh.isPickable=false;
    const pos=[origin.x,origin.y,origin.z],tri:number[]=[],n:number[]=[],col=[.25,.42,.38,1];
    edge.forEach((v,i)=>{
      pos.push(v.x,v.y,v.z);
      const shade=.48+.16*Math.sin(Math.PI*i/(edge.length-1));
      col.push(shade,shade+.12,shade+.07,1);
      if(i)tri.push(0,i,i+1);
    });
    VertexData.ComputeNormals(pos,tri,n);
    const d=new VertexData();d.positions=pos;d.indices=tri;d.normals=n;d.colors=col;d.applyToMesh(mesh);
    // Fine fan rays sit on the actual fin surface, not a floating UI.
    const rays=MeshBuilder.CreateLineSystem(name+"-rays",{lines:edge.slice(1,-1).filter((_v,i)=>i%2===0).map(v=>{
      const start=Vector3.Lerp(origin,v,.15),end=Vector3.Lerp(origin,v,.89);return[start,end];
    })},scene);
    rays.parent=parent;rays.color=new Color3(.31,.47,.42);rays.alpha=.64;rays.isPickable=false;
    return mesh;
  };
  const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
  const tail=new TransformNode("fishing-landed-tail",scene);tail.parent=root;tail.position.z=-.39;
  fishFin("fishing-landed-tail-fin",tail,v(0,0,0),[
    v(0,.026,-.012),v(.008,.075,-.075),v(.012,.13,-.166),v(.004,.143,-.236),
    v(-.005,.091,-.204),v(-.009,.041,-.158),v(-.014,0,-.129),
    v(-.009,-.041,-.158),v(.001,-.088,-.21),v(.007,-.118,-.235),
    v(.015,-.102,-.177),v(.006,-.051,-.079),v(0,-.019,-.012)]);
  fishFin("fishing-landed-dorsal",root,v(0,.109,-.025),[
    v(0,.126,.055),v(.007,.188,.025),v(.01,.223,-.025),v(.015,.218,-.07),
    v(.016,.175,-.145),v(.01,.14,-.191),v(0,.086,-.207)]);
  fishFin("fishing-landed-anal",root,v(0,-.08,-.21),[
    v(0,-.09,-.13),v(.012,-.145,-.169),v(.015,-.164,-.23),
    v(.014,-.125,-.284),v(0,-.058,-.30)]);
  const pectorals=[-1,1].map(side=>fishFin("fishing-landed-pectoral-"+side,root,v(side*.089,-.05,.15),[
    v(side*.098,-.055,.129),v(side*.135,-.083,.084),v(side*.17,-.125,.001),
    v(side*.168,-.137,-.048),v(side*.133,-.118,-.064),v(side*.102,-.08,-.034)]));
  const hook=new TransformNode("fishing-landed-mouth-hook",scene);hook.parent=root;hook.position.set(0,-.013,.409);

  const wet=finish("fishing-landing-droplets",new Color3(.55,.78,.81),.75);
  const spray=Array.from({length:18},(_,i)=>{
    const m=MeshBuilder.CreateSphere("fishing-landing-spray-"+i,{diameter:.045+(i%3)*.008,segments:5},scene);
    m.material=wet;m.isPickable=false;m.setEnabled(false);return m;
  });
  const splash=MeshBuilder.CreateTorus("fishing-landing-water-break",{diameter:.48,thickness:.015,tessellation:32},scene);
  const ripple=finish("fishing-landing-ripple",new Color3(.51,.81,.82),.25);
  ripple.emissiveColor=new Color3(.12,.22,.21);splash.material=ripple;splash.isPickable=false;
  root.setEnabled(false);splash.setEnabled(false);
  const waterY=CELLAR_FLOOR_Y+.09;
  let start=new Vector3(),end=new Vector3(),elapsed=0,active=false,yaw=0;
  const clear=()=>{active=false;root.setEnabled(false);splash.setEnabled(false);for(const m of spray)m.setEnabled(false);};
  return {
    start(position:Vector3){
      start=position.clone();start.y=waterY-.16;
      // The final catch hangs in the real camera's view, not a floating UI
      // image; leave room for the held rod and the bottom status line.
      end=camera.position.add(camera.getDirection(Vector3.Forward()).scale(1.48))
        .add(camera.getDirection(Vector3.Right()).scale(-.15));
      end.y=Math.max(waterY+.7,end.y);
      yaw=camera.rotation.y+Math.PI*.5;
      elapsed=0;active=true;root.position.copyFrom(start);
      root.rotation.set(0,yaw,0);root.setEnabled(true);
      splash.position.copyFrom(start);splash.position.y=waterY+.018;splash.setEnabled(true);
      root.metadata={phase:"water-break",elapsed:0,waterY};
    },
    update(dt:number){
      if(!active)return;
      elapsed=Math.min(FISH_LANDING_SECONDS,elapsed+dt);
      const p=sampleFishLanding(elapsed);
      root.position.copyFrom(Vector3.Lerp(start,end,p.travel));root.position.y+=p.arc;
      root.rotation.set(p.pitch,yaw+p.roll*.5,p.roll);
      tail.rotation.y=p.tail;
      pectorals.forEach((f,i)=>f.rotation.z=(i?1:-1)*p.tail*.16);
      root.metadata={phase:p.travel>=1?"held":"rising",elapsed,waterY};
      splash.setEnabled(p.splash>0);
      splash.scaling.setAll(1+(1-p.splash)*3.2);ripple.alpha=p.splash*.9;
      for(let i=0;i<spray.length;i++){
        const m=spray[i],t=elapsed-(i%3)*.035,a=i*2.399963;
        const show=t>=0&&t<.67;
        m.setEnabled(show);
        if(show)m.position.set(start.x+Math.cos(a)*t*(.55+(i%5)*.11),
          waterY+Math.max(0,1.8*t-3.1*t*t),start.z+Math.sin(a)*t*(.55+(i%5)*.11));
      }
    },
    clear,
    get active(){return active;},
    get hook(){hook.computeWorldMatrix(true);return hook.getAbsolutePosition().clone();},
    get rodLift(){return active?sampleFishLanding(elapsed).rodLift:0;},
  };
}
