import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {MaterialPluginBase} from "@babylonjs/core/Materials/materialPluginBase";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {UniformBuffer} from "@babylonjs/core/Materials/uniformBuffer";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import type {Scene} from "@babylonjs/core/scene";
import {flecks} from "./escapeFlecks.ts";

/** Coordinates on the HQ male bind mesh survive wrist flexion, skinning
 * and camera changes. The same seam defines the cuff in both views. */
export class MerchantCoat extends MaterialPluginBase{
  burn=0;
  constructor(material:StandardMaterial){
    super(material,"MerchantCoat",180,{},true,true);
  }
  getUniforms(){
    return {ubo:[{name:"scorch",size:1,type:"float"}],fragment:"uniform float scorch;"};
  }
  bindForSubMesh(buffer:UniformBuffer){buffer.updateFloat("scorch",this.burn);}
  getCustomCode(stage:string):Record<string,string>{
    if(stage==="vertex")return {
      CUSTOM_VERTEX_DEFINITIONS:"varying vec3 coatPoint;",
      CUSTOM_VERTEX_MAIN_BEGIN:"coatPoint=position;",
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:"varying vec3 coatPoint;",
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE:`
        float x=abs(coatPoint.x), y=coatPoint.y, z=coatPoint.z;
        vec3 brass=vec3(.87,.60,.25), hide=vec3(.28,.126,.068);
        vec3 dye=vec3(.235,.116,.216);
        float thread=sin(2140.*y+3.*sin(x*36.))*cos(1640.*x+5.*sin(y*53.));
        if(y<.524){
          dye=y<.183?hide*.66:vec3(.178,.144,.158);
          if(abs(y-.16)<.007||abs(y-.079)<.005)dye=hide*1.6;
          if(y<.017)dye*=.42;
        }else if(y<.559){
          dye=hide*.73;
          if(z>.025&&abs(max(x,.009+abs(y-.542))-.024)<.003)dye=brass;
        }else if(x>.145){
          if(x>.344){
            thread=0.;
            dye=vec3(.79,.526,.37);
            dye*=.91+.09*smoothstep(.736,.765,y);
          }else if(x>.28){
            dye=hide;
            if(abs(x-.288)<.003||abs(x-.338)<.003)dye=brass;
            float stamp=abs(x-.313)+abs(mod(atan(z+.013,y-.76)*.032,.032)-.016);
            if(abs(stamp-.013)<.002)dye=brass*.83;
          }else if(x>.26||abs(x-.249)<.002)dye=vec3(.66,.5,.32);
        }else{
          float opening=x-.54*(y-.66);
          if(z>.0&&opening<0.)dye=vec3(.71,.55,.37);
          if(z>.0&&abs(opening-.008)<.007)dye=hide;
          if(z>.0&&abs(opening-.018)<.002)dye=brass;
          if(y<.659&&abs(coatPoint.x-.018)<.006&&z>.025&&mod(y,.032)<.011)dye=brass;
          if(y>.794)dye=vec3(.3,.16,.12);
        }
        baseColor.rgb*=dye*(1.+.042*thread);
      `,
      CUSTOM_FRAGMENT_BEFORE_FOG:`
        if(scorch>0.){
          // Distance from the tips along the open arms, then down the coat.
          float limb=abs(coatPoint.x);
          float seam=limb>.14 ? .19+(.486-limb)*1.13 : .59+(.79-coatPoint.y)*.37;
          float grit=fract(sin(dot(floor(coatPoint*840.),vec3(19.2,68.1,39.7)))*1648.4);
          float edge=seam+.038*grit+.015*sin(coatPoint.y*170.)-scorch;
          if(edge<0.)discard;
          color.rgb=mix(vec3(.073,.035,.02),color.rgb,smoothstep(.024,.09,edge));
          color.rgb+=vec3(1.54,.59,.075)*(1.-smoothstep(.0,.034,edge));
        }
      `,
    };
  }
}

/** Emit at the posed joints along the same advancing front as the cloth.
 * All flecks share a single batch. Reduced motion retains the glowing edge. */
export function fallingAsh(scene:Scene){
  const count=280;
  const dust=flecks(scene,"galvik-embers",count,["#412630","#ffb33f","#8d5734","#fff0aa"]);
  dust.mesh.setEnabled(false);
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  return {dispose:()=>dust.mesh.dispose(false,true),update(t:number,chains:Vector3[][]){
    const show=t>.18&&t<1&&!reduced.matches;
    dust.mesh.setEnabled(show);
    if(!show)return;
    for(let i=0;i<count;i++){
      const born=.19+.7*((i*.618034)%1),life=(t-born)*3.2;
      const along=born<.35?(born-.19)/.16:born<.59?1+(born-.35)/.12:3+(born-.59)/.15;
      const j=Math.floor(along),line=chains[i%2];
      const p=Vector3.Lerp(line[j],line[j+1],along-j);
      const size=life<=0||life>=1?0:(.001+.004*(i%9)/9)*Math.sin(Math.PI*life);
      dust.put(i,p.x+.032*Math.sin(i*17)+life*(.21+.18*Math.cos(i)),p.y+.031*Math.cos(i*13)+
        life*(.22+.56*(i%17)/17),p.z+.027*Math.sin(i)+life*.19,size,size*1.35,.002);
    }
    dust.flush();
  }};
}

/** Round the toe boxes over the bare HQ feet. Merge into the skinned mesh
 * so the leather follows the real foot bones and the same ash boundary. */
export function fitBoots(mesh:Mesh){
  const skin=VertexData.ExtractFromMesh(mesh,true,true);
  const caps=new VertexData();
  const positions:number[]=[],indices:number[]=[],joints:number[]=[],weights:number[]=[];
  const count=20;
  for(const s of [-1,1]){
    const foot=mesh.skeleton!.bones.find(b=>b.name.endsWith(s<0?"RightFoot":"LeftFoot"))!;
    const start=positions.length/3;
    // The source is in bind metres, with each toe pointing slightly out.
    for(const [row,[y,width,back,front]] of [
      [0,.001,.012,.014],[.001,.041,-.073,.107],[.012,.042,-.074,.108],
      [.016,.04,-.073,.106],[.035,.039,-.072,.098],[.048,.033,-.071,.058],
      [.067,.029,-.069,.016],[.087,.026,-.066,.004],[.091,.018,-.054,-.009],
    ].entries())for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count,z=(back+front+(front-back)*Math.cos(a))*.5;
      positions.push(s*(.112+.208*z)+width*Math.sin(a),y,z);
      joints.push(foot.getIndex(),0,0,0);weights.push(1,0,0,0);
      if(!row)continue;
      const i=start+row*count+j,k=start+row*count+(j+1)%count;
      indices.push(i-count,k,i,k,i-count,k-count);
    }
  }
  const normals:number[]=[];
  VertexData.ComputeNormals(positions,indices,normals);
  caps.positions=positions;caps.indices=indices;caps.normals=normals;
  caps.matricesIndices=joints;caps.matricesWeights=weights;
  skin.merge(caps,false,true,false,true).applyToMesh(mesh);
}
