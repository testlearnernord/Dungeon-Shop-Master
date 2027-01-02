import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MorphTarget} from "@babylonjs/core/Morph/morphTarget";
import {MorphTargetManager} from "@babylonjs/core/Morph/morphTargetManager";
import {MaterialPluginBase} from "@babylonjs/core/Materials/materialPluginBase";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {UniformBuffer} from "@babylonjs/core/Materials/uniformBuffer";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {HqRuntimeHeadAssets} from "./hqHeroRuntimeFace.ts";
import {fitHqAnatomicalHead,buildHqAnatomicalEye,fitHqOralParts} from "./hqHeroAnatomicalHead.ts";
import {hqAnatomicalIdentity,hqSkinColors} from "./hqHeroAnatomicalIdentity.ts";
import {buildHqAnatomicalGroom} from "./hqHeroAnatomicalGroom.ts";
import {metal} from "./arenaDressing.ts";
import {ease} from "./escapeJourney.ts";

// Complementary coverage in the two opaque heads. The same speck of ash
// uncovers Tettel through skin, teeth, eyes and hair without sorting shells.
export class Ash extends MaterialPluginBase{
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

export function morph(mesh:Mesh,name:string,points:ArrayLike<number>){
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
type Part={positions:number[];indices:number[];colors:number[];open?:number[];blink?:number[]};

// Galvik is outside the adventurer atlas. Keep his expression, sculpt and
// groom private, using the same fitted male topology and safety checks.
const merchant={
  body:"male",skin:[205,149,112],iris:[133,88,41],hair:[227,218,209],brow:[87,69,55],
  style:"dark-moustache-sweep",family:"sweep",length:.68,age:.84,side:1,
  shape:[.069,-.041,.16,.08,.102,.069],browHeight:.149,browArc:.046,
  beard:"full",beardLength:2.55,beardThickness:2.05,mustache:1.3,hoops:false,rest:[.24,-.04],
} as const;

const olderMerchant={...merchant,hair:[242,237,221],brow:[154,142,125],skin:[193,139,110],
  age:1,length:.48,beardLength:3.37,beardThickness:2.28,browHeight:.129,
  shape:[.069,-.041,.16,.08,.102,.127]} as const;

export async function visionHead(assets:HqRuntimeHeadAssets,parent:TransformNode,role:"lead"|"other"|"galvik"|"elder",change=()=>0){
  const elder=role==="elder",galvik=elder||role==="galvik",lead=role==="lead";
  const scene=parent.getScene();
  const pair=await assets.load(lead?41:29,"male");
  if(scene.isDisposed||parent.isDisposed())return;
  if(!pair)throw Error("Missing anatomical source");
  const {oral}=pair,profile=elder?olderMerchant:galvik?merchant:undefined;
  const asset=profile?{...pair.asset,skin:profile.skin,iris:profile.iris}:pair.asset;
  const fit=hqAnatomicalIdentity(asset,fitHqAnatomicalHead(asset,collar,oral),profile);
  fit.colors=hqSkinColors(fit.positions,fit.colors);
  const groom=buildHqAnatomicalGroom(asset,fit,[],profile);
  const skull=new TransformNode(galvik?"galvik-face":lead?"northman":"captive",scene);
  skull.parent=parent;skull.rotation.y=Math.PI;
  skull.scaling.set(lead?2.36:2.16,2.12,2.12);skull.position.y=-fit.eyes[0].center[1]*2.12;
  if(galvik){
    skull.rotation.y=0;
    skull.scaling.set(2.28,2.21,2.18);
    skull.position.y=-fit.eyes[0].center[1]*2.21;
  }
  const lids:MorphTarget[]=[],lips:MorphTarget[]=[];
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
    if(shape.open)lips.push(morph(mesh,"jaw",shape.open));
    if(shape.blink){
      lids.push(morph(mesh,"blink",shape.blink));
      if(galvik&&!elder){
        // Reopen just one eyelid, including its lashes, from the closed pose.
        const wink=shape.blink.map((value,i)=>shape.positions[i-i%3]>0?shape.positions[i]:value);
        lids.push(morph(mesh,"one-eye",wink));
      }
    }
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
  if(elder){
    // Creases and hollow cheeks in skull space, kept identical across
    // the blink and speech shapes to preserve eyelid and lip registration.
    const eye=fit.eyes[0].center;
    for(let i=0;i<fit.positions.length;i+=3){
      const x=Math.abs(fit.positions[i]),h=fit.positions[i+1]-eye[1];
      const front=ease(fit.positions[i+2],.009,.025);
      const cheek=Math.exp(-(((x-.026)/.012)**2+((h+.022)/.012)**2))*front;
      const brow=ease(h,.01,.018)*(1-ease(h,.026,.034))*(1-ease(x,.019,.032))*front;
      const crease=Math.sin(1140*h+Math.cos(122*x))**6*brow;
      for(const shape of [fit.positions,fit.blink,fit.open]){
        shape[i+1]-=.002*cheek;
        shape[i+2]-=.0031*cheek+.00048*crease;
      }
      for(let k=0;k<3;k++)groom.beardShadow[i/3*4+k]*=1-.19*cheek-.26*crease;
    }
  }
  const skin=part("windburn",{...fit,colors:groom.beardShadow},"#ffffff")!;
  skin.diffuseColor=Color3.FromInts(...asset.skin).scale(galvik?.79:.92);
  part("locks",groom.hair,"#b6b7b4",.061);
  part("beard",groom.beard,galvik?"#fbeedb":"#bca284");
  part("brows",groom.brows,"#ceb499");
  part("lashes",groom.lashes,"#c6b7a3");
  for(const eye of fit.eyes)part("eye",buildHqAnatomicalEye(eye.center,eye.radii,asset.iris),"#bdb7aa",.32);
  for(const oralPart of fitHqOralParts(asset,oral,fit).parts)
    part(oralPart.name,oralPart,oralPart.name==="tongue"?"#762e2e":"#c3ad94");
  return (time:number,jaw:number,amount:number,warmth=0)=>{
    skull.setEnabled(amount<1);
    const blink=Math.max(0,1-Math.abs(((time+(lead?0:1.75))%4.35)-2.5)/.14);
    for(const lid of lids)lid.influence=elder?.14+.86*blink:galvik?
      (lid.name==="one-eye"?warmth:1-warmth):.11+.89*blink;
    for(const lip of lips)lip.influence=jaw;
  };
}
