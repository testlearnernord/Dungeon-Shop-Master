import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MorphTarget} from "@babylonjs/core/Morph/morphTarget";
import {MorphTargetManager} from "@babylonjs/core/Morph/morphTargetManager";
import {MaterialPluginBase} from "@babylonjs/core/Materials/materialPluginBase";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type {UniformBuffer} from "@babylonjs/core/Materials/uniformBuffer";
import type {Scene} from "@babylonjs/core/scene";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {HqRuntimeHeadAssets} from "./hqHeroRuntimeFace.ts";
import {fitHqAnatomicalHead,buildHqAnatomicalEye,fitHqOralParts} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalIdentity,hqSkinColors} from "./hqHeroAnatomicalIdentity.ts";
import {buildHqAnatomicalGroom} from "./hqHeroAnatomicalGroom.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {seatedFigure} from "./escapePassenger.ts";
import {metal} from "./arenaDressing.ts";
import {ease} from "./escapeJourney.ts";

// Complementary coverage in the two opaque heads. The same speck of ash
// uncovers Tettel through skin, teeth, eyes and hair without sorting shells.
class Ash extends MaterialPluginBase{
  constructor(material:StandardMaterial,private change:()=>number,private reveal:boolean){
    super(material,"RoadAsh",180,{},true,true);
  }
  getUniforms(){
    return {ubo:[{name:"ashPhase",size:2,type:"vec2"}],fragment:"uniform vec2 ashPhase;"};
  }
  bindForSubMesh(buffer:UniformBuffer){
    buffer.updateFloat2("ashPhase",this.change(),this.reveal?1:-1);
  }
  getCustomCode(stage:string){
    if(stage!=="fragment")return null;
    return {CUSTOM_FRAGMENT_BEFORE_FOG:`
      if(ashPhase.x>0.0 && ashPhase.x<1.0){
        vec2 p=gl_FragCoord.xy;
        float grit=fract(52.982*fract(dot(floor(p),vec2(.06711,.005837))));
        float smoke=.5+.24*sin(.044*p.x+sin(.056*p.y))+.21*sin(.039*p.y+.011*p.x);
        float edge=ashPhase.x-(.28*grit+.72*smoke);
        if(ashPhase.y*edge<0.0)discard;
        color.rgb+=vec3(.62,.31,.095)*(1.0-smoothstep(0.0,.021,abs(edge)));
      }
    `};
  }
}

function morph(mesh:Mesh,name:string,points:ArrayLike<number>){
  let manager=mesh.morphTargetManager;
  if(!manager){
    manager=new MorphTargetManager(mesh.getScene());
    manager.optimizeInfluencers=false;
    mesh.morphTargetManager=manager;
  }
  const target=new MorphTarget(name,0,mesh.getScene());
  target.setPositions(Float32Array.from(points));manager.addTarget(target);
  return target;
}

// The female rig has a higher neck cut. Use the same skull dimensions in
// its local frame, then position both fits relative to the eyes.
const collar=[-.026,.804,-.025,.026,.804,.025,-.03655,.937,-.0505,.03655,.937,.0505];
const femaleCollar=collar.map((v,i)=>i%3===1?v+.032:v);
type Part={positions:number[];indices:number[];colors:number[];open?:number[];blink?:number[]};

export async function visionHead(assets:HqRuntimeHeadAssets,parent:TransformNode,role:"lead"|"other"|"beloved",change=()=>0){
  const lead=role==="lead",beloved=role==="beloved";
  const scene=parent.getScene();
  const pair=await assets.load(beloved?49:lead?41:29,beloved?"female":"male");
  if(scene.isDisposed)return;
  if(!pair)throw Error("Missing cart portrait");
  const {asset,oral}=pair;
  const fit=hqAnatomicalIdentity(asset,fitHqAnatomicalHead(asset,beloved?femaleCollar:collar,oral));
  fit.colors=hqSkinColors(fit.positions,fit.colors);
  const groom=buildHqAnatomicalGroom(asset,fit);
  const skull=new TransformNode(beloved?"beloved-face":lead?"northman":"captive",scene);
  skull.parent=parent;skull.rotation.y=Math.PI;
  skull.scaling.set(lead?2.36:2.16,2.12,2.12);skull.position.y=-fit.eyes[0].center[1]*2.12;
  const lids:MorphTarget[]=[],lips:MorphTarget[]=[];
  let smile:MorphTarget|undefined;
  function part(name:string,shape:Part,shade:string,shine=.045){
    if(!shape.positions.length)return;
    const mesh=new Mesh(name,scene);
    const v=new VertexData();
    v.positions=shape.positions;
    v.indices=shape.indices.slice();
    for(let i=0;i<v.indices.length;i+=3){
      const a=v.indices[i+1];v.indices[i+1]=v.indices[i+2];v.indices[i+2]=a;
    }
    const normals:number[]=[];
    VertexData.ComputeNormals(shape.positions,v.indices,normals);
    v.normals=normals;v.colors=shape.colors;v.applyToMesh(mesh);
    const mat=metal(scene,name,shade,shine);
    mat.backFaceCulling=false;
    if(lead)new Ash(mat,change,false);
    mesh.material=mat;mesh.parent=skull;mesh.isPickable=false;
    if(beloved&&name==="windburn")smile=morph(mesh,"smile",fit.smile);
    if(shape.open)lips.push(morph(mesh,"jaw",shape.open));
    if(shape.blink)lids.push(morph(mesh,"blink",shape.blink));
    return mat;
  }
  if(lead){
    // Cool stubble around the jaw, a little extra length at the nape.
    for(let i=0;i<fit.positions.length;i+=3){
      const x=Math.abs(fit.positions[i]),y=fit.eyes[0].center[1]-fit.positions[i+1];
      const aroundMouth=1-ease(x,.009,.019)*(1-ease(y,.017,.041));
      const shadow=.79*ease(y,.032-.37*x,.046-.42*x)*ease(fit.positions[i+2],-.012,.018)*
        (.83+.16*Math.cos(i*2.7))*aroundMouth;
      for(let k=0;k<3;k++)groom.beardShadow[i/3*4+k]*=1-shadow;
    }
    for(let i=1;i<groom.hair.positions.length;i+=3){
      groom.hair.positions[i]-=.037*ease(fit.eyes[0].center[1]-groom.hair.positions[i],.001,.059);
    }
  }
  const skin=part("windburn",{...fit,colors:groom.beardShadow},"#ffffff")!;
  skin.diffuseColor=Color3.FromInts(...asset.skin).scale(.92);
  part("locks",groom.hair,beloved?"#b48461":"#b6b7b4",.061);
  part("beard",groom.beard,"#bca284");
  part("brows",groom.brows,"#ceb499");
  part("lashes",groom.lashes,"#c6b7a3");
  for(const eye of fit.eyes)part("eye",buildHqAnatomicalEye(eye.center,eye.radii,asset.iris),"#bdb7aa",.32);
  for(const oralPart of fitHqOralParts(asset,oral,fit).parts)
    part(oralPart.name,oralPart,oralPart.name==="tongue"?"#762e2e":"#c3ad94");
  return (time:number,jaw:number,amount:number,warmth=0)=>{
    skull.setEnabled(amount<1);
    const blink=Math.max(0,1-Math.abs(((time+(lead?0:1.75))%4.35)-2.5)/.14);
    for(const lid of lids)lid.influence=.11+.89*blink;
    if(smile)smile.influence=warmth*(1-jaw);
    for(const lip of lips)lip.influence=beloved?.55*jaw:jaw;
  };
}

/** A local rest-pose crop of the employee GLB, using the original UVs.
 * Its grin deforms only this copy. The actual employee keeps working. */
function grinningHead(parent:TransformNode,change:()=>number){
  const scene=parent.getScene(),actor=createTettelVisual(scene,"road");
  const ready=actor.ready.then(ok=>{
    if(!ok||scene.isDisposed||actor.root.isDisposed()||actor.root.metadata.tripoStatus!=="ready")return;
    const source=actor.root.getChildMeshes().find(m=>m.getTotalVertices()>0);
    if(!(source instanceof Mesh))return;
    const data=VertexData.ExtractFromMesh(source,true,true);
    const points=data.positions!,indices=data.indices!,kept:number[]=[];
    // The Tripo rest pose faces +Z. Clip behind the ears and below the
    // neck, avoiding the hood and pauldrons of the standing figure.
    const aboveCollar=(i:number)=>{
      const x=points[i*3],y=points[i*3+1],z=points[i*3+2];
      return y>.763&&z>.058+Math.max(0,.902-y)*.51&&Math.abs(x-.036)<.131
        &&(y>.857||z>.113||x>-.042);
    };
    for(let i=0;i<indices.length;i+=3){
      if(aboveCollar(indices[i])&&aboveCollar(indices[i+1])&&aboveCollar(indices[i+2]))
        kept.push(indices[i],indices[i+1],indices[i+2]);
    }
    if(!kept.length)return;
    const head=new Mesh("tettel-grin",scene);
    const v=new VertexData();
    for(let i=0;i<points.length;i+=3){
      points[i]-=.038;points[i+1]-=.884;points[i+2]-=.113;
    }
    v.positions=points;v.indices=kept;v.normals=data.normals;v.uvs=data.uvs;
    v.applyToMesh(head);
    head.parent=parent;head.rotation.y=Math.PI-.239;
    head.scaling.setAll(1.19);
    head.isPickable=false;
    const mat=metal(scene,"apprentice","#fff2df",.075);
    mat.diffuseTexture=(source.material as PBRMaterial).albedoTexture;
    mat.diffuseColor.set(1.66,1.77,1.86);
    mat.backFaceCulling=false;
    new Ash(mat,change,true);head.material=mat;
    const smile=Float32Array.from(points);
    for(let i=0;i<points.length;i+=3){
      const x=points[i]-.014,y=points[i+1]+.884,z=points[i+2]+.113;
      const corner=Math.exp(-(((Math.abs(x)-.049)/.026)**2+((y-.821)/.026)**2))*ease(z,.135,.18);
      smile[i]+=Math.sign(x)*.006*corner;smile[i+1]+=.011*corner;
    }
    const grin=morph(head,"grin",smile);
    head.setEnabled(false);
    return (amount:number,lean:number)=>{
      head.setEnabled(amount>0);grin.influence=ease(lean,.72,1);
    };
  });
  return {ready,dispose:()=>actor.dispose()};
}

export function roadFaces(lead:TransformNode,other:TransformNode){
  const assets=new HqRuntimeHeadAssets(import.meta.env.BASE_URL);
  let progress=0;
  const change=()=>progress;
  // Only used on an interrupted asset request. Never show a headless cast.
  const standIn=(pivot:TransformNode,leadRole:boolean)=>{
    if(pivot.getScene().isDisposed)return;
    const figure=seatedFigure(pivot.getScene(),!leadRole);
    figure.head.parent=pivot;figure.head.position.set(0,-.022,0);
    figure.head.scaling.setAll(.49);figure.root.dispose();
    return (t:number,jaw:number,q:number)=>{
      figure.head.setEnabled(q<.5);
      figure.pose(t,jaw>.1);
    };
  };
  const employee=grinningHead(lead,change);
  const main=visionHead(assets,lead,"lead",change),second=visionHead(assets,other,"other",change);
  let pose:((t:number,jaw:number,q:number,lean:number)=>void)|undefined;
  const ready=Promise.all([main.catch(()=>standIn(lead,true)),second.catch(()=>standIn(other,false)),
    employee.ready.catch(()=>undefined)]).then(([a,b,grin])=>{
    pose=(t,jaw,q,lean)=>{
      progress=grin?q:0;
      a?.(t,jaw,progress);b?.(t,0,0);grin?.(progress,lean);
    };
  });
  return {ready,draw:(t:number,jaw:number,q:number,lean:number)=>pose?.(t,jaw,q,lean),
    dispose(){assets.dispose();employee.dispose();}};
}
