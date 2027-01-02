import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";

/** Two seated figures. The passenger's swept hair, mail and wrapped blue
 * tunic follow the supplied still. Local forward is -Z. */
export function seatedFigure(scene:Scene,elder=false){
  const root=new TransformNode(elder?"notary":"ralof",scene);
  const head=new TransformNode("gaze",scene);head.parent=root;head.position.set(0,1.38,-.045);
  const {iron,woodEdge,bronze,gold}=shopFinish(scene);
  const skin=metal(scene,"skin",elder?"#b08263":"#c99378",.05);
  const hair=metal(scene,"hair",elder?"#aea8a0":"#805234",.055);
  const flax=metal(scene,"locks",elder?"#ddd4b9":"#b98c57",.09);
  const beard=metal(scene,"beard",elder?"#817668":"#64402c");
  const coat=metal(scene,"wool",elder?"#572234":"#263947");
  const cloth=metal(scene,"folds",elder?"#902840":"#385367");
  const mail=metal(scene,"mail","#777f82",.49),hemp=metal(scene,"hemp","#b1874b");
  const ink=metal(scene,"iris","#231d20"),white=metal(scene,"sclera","#c8c0ab");
  const body=new Stonework(scene,"coat"),face=new Stonework(scene,"face"),eyes=new Stonework(scene,"eyes");
  const ball=(work:Stonework,m:typeof skin,x:number,y:number,z:number,w:number,h:number,d:number)=>
    work.add(MeshBuilder.CreateSphere("sculpt",{diameterX:w,diameterY:h,diameterZ:d,segments:9},scene),m,x,y,z);
  ball(body,coat,0,.89,0,.64,.96,.43);
  body.drum(skin,0,1.21,-.019,.212,.33);
  for(let i=0;i<5;i++)
    ball(body,i%2?cloth:coat,0,1.059+i*.039,-.026,.85-i*.086,.238,.52-i*.029).rotation.z=.15-i*.06;
  body.block(woodEdge,-.066,.915,-.24,.091,.66,.048).rotation.z=-.66;
  body.drum(elder?gold:bronze,.09,1.118,-.274,.099,.022,.092,10).rotation.x=1.57;
  ball(face,skin,0,.032,0,.342,.445,.356);
  ball(face,skin,0,-.071,-.06,.28,.272,.256);
  ball(face,hair,0,.066,.059,.382,.439,.36);
  ball(face,beard,0,-.133,-.099,.266,elder?.302:.187,.199);
  ball(face,skin,0,.002,-.177,.053,.138,.071).rotation.x=.26;
  ball(face,skin,0,-.036,-.207,.065,.044,.058);
  const lids=new TransformNode("eyelids",scene);lids.parent=head;lids.position.y=.044;
  for(const s of [-1,1]){
    ball(face,skin,s*.16,.004,.006,.054,.106,.056);
    ball(face,skin,s*.081,-.022,-.129,.131,.118,.074);
    ball(face,beard,s*.049,-.077,-.184,.126,.045,.047).rotation.z=-s*.32;
    ball(face,hair,s*.071,.089,-.162,.125,.027,.039).rotation.z=s*.16;
    ball(eyes,white,s*.065,0,-.165,.079,.031,.023);
    ball(eyes,ink,s*.062,0,-.176,.027,.03,.013);
    ball(eyes,white,s*.062-.004,.006,-.183,.007,.007,.004);
    ball(face,flax,s*.081,.216,-.052,.236,.127,.266).rotation.z=-s*.45;
    for(let i=0;i<6;i++){
      const colour=i%2?hair:flax;
      ball(face,colour,s*(.153+.006*i),.08,-.075+i*.039,.071,.326,.124).rotation.z=s*.16;
      ball(face,colour,s*(.166+.008*i),-.095,.001+i*.018,.082,.446,.09).rotation.z=s*.126;
      ball(face,i%2?beard:hair,s*(.011+i*.019),-.157+i*.006,-.161+i*.004,.049,
        (elder?.34:.145)-.009*i,.066).rotation.z=-s*.18;
    }
    ball(body,elder?coat:mail,s*.348,.98,0,.25,.35,.33).rotation.z=s*.32;
    for(let i=0;i<7;i++)body.drum(elder?cloth:mail,s*.365,.853+i*.022,-.044,.224,.017,.24,10).rotation.x=.32;
    ball(body,elder?coat:skin,s*.323,.783,-.161,.163,.436,.179).rotation.x=.59;
    ball(body,elder?cloth:skin,s*.208,.675,-.376,.404,.17,.182).rotation.y=-s*.68;
    ball(body,skin,s*.065,.677,-.511,.146,.151,.19);
    for(let j=0;j<4;j++)body.drum(elder?bronze:hemp,s*(.125+j*.018),.678,-.458+j*.011,.205,.023,.203,13)
      .rotation.set(0,-s*.68,Math.PI*.5);
    ball(body,iron,s*.196,.5,-.203,.279,.29,.71);
    body.drum(woodEdge,s*.211,.259,-.448,.183,.51,.22);
  }
  if(!elder)for(let i=0;i<4;i++)body.drum(hemp,0,.677,-.47+i*.022,.317,.025,.315,18).rotation.x=1.57;
  const jaw=new TransformNode("talk",scene);jaw.parent=head;
  // Keep the mouth independent of the static face batch.
  const lips=new Stonework(scene,"lip");
  ball(lips,ink,0,0,0,.115,.029,.019);
  jaw.position.set(0,-.099,-.209);
  lips.finish(jaw);
  face.finish(head);eyes.finish(lids);body.finish(root);
  return {root,head,pose(t:number,talk=false){
    root.rotation.x=-.042+.013*Math.sin(2.4*t);
    head.rotation.x=.053+.04*Math.sin(2.1*t)+(talk?.041*Math.sin(8*t):0);
    head.rotation.z=(elder?-.05:.115)+.024*Math.sin(1.7*t);
    lids.scaling.y=1-.96*Math.pow(Math.max(0,Math.sin(t*1.86)),94);
    jaw.scaling.y=talk?.95+.78*Math.sin(15*t):.21;
  }};
}
