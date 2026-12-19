import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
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
  const scales=finish("fishing-cavefish-scales",Color3.White(),.48);
  const finMat=finish("fishing-cavefish-fin",new Color3(.31,.41,.38),.25);
  const eyes=finish("fishing-cavefish-eyes",new Color3(.055,.078,.073),.9);
  const iris=finish("fishing-cavefish-iris",new Color3(.67,.77,.55),.45);
  const body=new Mesh("fishing-landed-body",scene);body.parent=root;body.material=scales;
  body.isPickable=false;
  // Tapered cross-sections along the spine. Per-vertex dorsal/ventral
  // pigmentation keeps the silhouette readable under actual cellar light.
  const rings=[[-.34,.016,.027],[-.26,.055,.07],[-.15,.095,.133],[0,.112,.156],
    [.15,.098,.137],[.25,.069,.10],[.33,.034,.05],[.355,.008,.015]];
  const positions:number[]=[],indices:number[]=[],colors:number[]=[],normals:number[]=[];
  const sides=24;
  for(let r=0;r<rings.length;r++){
    const [z,w,h]=rings[r];
    for(let i=0;i<sides;i++){
      const angle=2*Math.PI*i/sides,y=Math.sin(angle);
      positions.push(w*Math.cos(angle),h*y,z);
      const blend=(y+1)*.5;
      const fleck=.025*Math.sin(i*2.7+r*3.1);
      colors.push(.73-.43*blend+fleck,.79-.40*blend+fleck,.73-.31*blend+fleck,1);
    }
  }
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<sides;i++){
    const a=r*sides+i,b=r*sides+(i+1)%sides,c=a+sides,d=b+sides;
    indices.push(a,b,c,b,d,c);
  }
  VertexData.ComputeNormals(positions,indices,normals);
  const data=new VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.colors=colors;data.applyToMesh(body);
  const sphere=(name:string,parent:TransformNode,position:Vector3,scale:Vector3,mat:StandardMaterial)=>{
    const part=MeshBuilder.CreateSphere(name,{diameter:1,segments:12},scene);
    part.parent=parent;part.position.copyFrom(position);part.scaling.copyFrom(scale);
    part.material=mat;part.isPickable=false;return part;
  };
  for(const side of [-1,1]){
    sphere("fishing-landed-eye-rim",root,new Vector3(side*.069,.042,.25),new Vector3(.033,.048,.048),iris);
    sphere("fishing-landed-eye",root,new Vector3(side*.082,.042,.253),new Vector3(.018,.026,.026),eyes);
  }
  sphere("fishing-landed-mouth",root,new Vector3(0,-.015,.348),new Vector3(.058,.024,.016),eyes);
  const fin=(name:string,parent:TransformNode,vertices:number[],triangles:number[])=>{
    const mesh=new Mesh(name,scene);mesh.parent=parent;mesh.material=finMat;mesh.isPickable=false;
    const n:number[]=[];VertexData.ComputeNormals(vertices,triangles,n);
    const data=new VertexData();data.positions=vertices;data.indices=triangles;data.normals=n;data.applyToMesh(mesh);
    return mesh;
  };
  const tail=new TransformNode("fishing-landed-tail",scene);tail.parent=root;tail.position.z=-.31;
  fin("fishing-landed-tail-fin",tail,[0,0,0,0,.13,-.09,0,.16,-.23,0,0,-.16,0,-.15,-.23,0,-.10,-.08],[0,1,2,0,2,3,0,3,4,0,4,5]);
  fin("fishing-landed-dorsal",root,[0,.12,-.17,0,.24,-.11,0,.27,-.015,0,.148,.085],[0,1,2,0,2,3]);
  const pectorals=[-1,1].map(side=>fin("fishing-landed-pectoral-"+side,root,
    [side*.07,-.055,.15,side*.17,-.12,-.02,side*.085,-.075,-.12],[0,1,2]));
  const hook=new TransformNode("fishing-landed-mouth-hook",scene);hook.parent=root;hook.position.set(0,-.015,.355);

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
