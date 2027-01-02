import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {metal,Stonework,aura,contact} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import type {EscapeStage} from "./escapeStage.ts";

/** Local front at z=0. Either an open window into the snowbound parlour or
 * a hinged oak door under the porch of the house on the lane. */
export function cottage({scene,lamp}:EscapeStage,z:number,winter=false){
  const root=new TransformNode("cottage",scene);root.position.z=z;
  const {woodEdge:oak,wood,iron,gold,stone}=shopFinish(scene);
  const chalk=metal(scene,"limewash","#efd89f"),red=metal(scene,"shingles","#883a24");
  const eaves=metal(scene,"eaves",winter?"#c9e6f4":"#552e22");
  const panes=metal(scene,"lamplight","#ffe3ac");
  panes.emissiveColor.set(1,.51,.14);
  const wall=new Stonework(scene,"cottage"),door=new Stonework(scene,"oak-door");
  const hinge=new TransformNode("front-door",scene);hinge.parent=root;hinge.position.set(-.65,0,-.08);
  const opening=winter?1.66:.68;
  for(const s of [-1,1]){
    wall.block(chalk,s*(4+opening)/2,1.52,0,4-opening,3.04,.22);
    wall.block(wood,s*4,1.5,2,.25,3,4);
    for(const x of [opening,3.93])wall.block(oak,s*x,1.49,-.13,.18,2.98,.24);
    wall.block(stone,s*(4+opening)/2,.23,-.12,4-opening,.46,.24);
    wall.block(oak,2.98*s,2.5,-.23,.14,1.88,.18).rotation.z=-s*.85;
    const x=s*(winter?2.82:2.31);
    wall.block(oak,x,1.54,-.22,1.23,1.36,.135);
    for(const a of [-1,1])for(const b of [-1,1])
      wall.block(panes,x+a*.256,1.54+b*.293,-.29,.438,.502,.028);
    wall.block(wood,x,.83,-.33,1.41,.11,.44);
    const glow=aura(scene,x,1.5,-.52,"#ff9533",3.1,.48);glow.parent=root;
    for(let i=0;i<11;i++){
      const mat=i===0||winter?eaves:red;
      wall.block(mat,0,3+i*.194,s*(2.89-i*.286)+2,9.3,.16,.51).rotation.x=.59*s;
    }
    wall.block(oak,s*4,3.9,.56,.21,.19,3.48).rotation.x=.598;
    wall.block(oak,s*4,3.9,3.44,.21,.19,3.48).rotation.x=-.598;
  }
  wall.block(oak,0,2.9,-.14,8.48,.23,.29);
  wall.block(wood,0,2.59,0,opening*2,.52,.24);
  wall.block(oak,0,2.33,-.18,opening*2+.32,.17,.34);
  wall.block(stone,2.83,4.2,1.9,.75,3.1,.83);
  wall.block(iron,2.83,5.75,1.9,.92,.21,.95);
  wall.block(oak,0,1.6,4.06,8,3.21,.2);
  wall.block(wood,0,.02,2,8,.14,4.21);
  wall.block(wood,0,3.05,2,8,.2,4.21);
  if(winter){
    wall.block(oak,0,.34,0,3.38,.68,.28);
    wall.block(wood,0,.68,-.08,3.79,.16,.62);
  }else{
    // A supper for two, just out of reach. The loaf has already been
    // "checked for freshness" on the walk home.
    const linen=metal(scene,"table-runner","#7f1f27",.025);
    const glaze=metal(scene,"blue-glaze","#2c6872");
    const crust=metal(scene,"bread-crust","#c7772c",.03);
    wall.block(oak,0,1.83,3.91,1.65,1.49,.14);
    for(const s of [-1,1]){
      for(const row of [-1,1])wall.block(panes,s*.356,1.83+row*.328,3.81,.648,.592,.048);
      wall.block(linen,s*.906,1.8,3.748,.37,1.67,.092);
      wall.block(gold,s*.906,1.42,3.69,.39,.046,.054);
    }
    wall.block(wood,0,1.11,3.72,1.83,.08,.28);
    wall.block(wood,0,.85,2.52,1.52,.113,1.29);
    wall.block(linen,0,.914,2.52,.56,.018,1.324);
    wall.block(linen,0,.701,1.857,.56,.438,.028);
    wall.block(gold,0,.563,1.839,.56,.024,.016);
    for(const s of [-1,1]){
      wall.block(gold,.239*s,.701,1.839,.017,.427,.016);
      for(const d of [-1,1]){
        wall.drum(oak,.644*s,.443,2.52+.5*d,.082,.746,.12);
        wall.drum(oak,1.18*s,.735,2.52+.252*d,.06,1.31);
        wall.drum(oak,.79*s,.31,2.52+.252*d,.06,.47);
      }
      wall.block(wood,.994*s,.565,2.52,.475,.073,.58);
      for(const h of [1.01,1.24])wall.block(wood,1.18*s,h,2.52,.075,.142,.54);
      wall.drum(chalk,.5*s,.921,2.5,.24,.028,.358,24);
      wall.ring(glaze,.5*s,.94,2.5,.32,.012).rotation.x=0;
      wall.block(iron,.5*s,.922,2.27,.26,.02,.026);
      wall.drum(glaze,.48*s,1.008,2.872,.135,.194,.17);
      wall.ring(glaze,.57*s,1.01,2.87,.094,.021);
      wall.drum(gold,.48*s,1.104,2.872,.174,.012);
    }
    wall.drum(wood,0,.938,2.118,.485,.026);
    wall.drum(crust,0,1.004,2.118,.413,.116,.376,24);
    wall.ring(crust,0,1.06,2.118,.29,.118).rotation.x=0;
    wall.drum(oak,0,1.065,2.118,.194,.01);
    wall.drum(gold,0,.97,2.739,.258,.098,.123);
    wall.drum(chalk,0,1.185,2.739,.084,.368);
    wall.drum(panes,0,1.415,2.739,.059,.127,.005);
    aura(scene,0,1.465,2.702,"#ffab3d",.735,.56).parent=root;
    lamp(0,1.54,z+2.35,"#ffb25a",1.14,4);
    for(let i=0;i<7;i++)door.block(wood,.095+i*.185,1.1,0,.18,2.23,.11);
    for(const y of [.23,1.93])door.block(iron,.65,y,-.066,1.28,.116,.044);
    door.ring(gold,1.064,1.14,-.121,.164,.027);
    for(let i=0;i<4;i++)wall.block(stone,0,.005-i*.022,-.25-.42*i,1.88,.09,.43);
    for(const x of [-1.58,1.58]){
      wall.block(iron,x,2.1,-.35,.27,.078,.31);
      wall.drum(iron,x,2.17,-.35,.39,.19,.09);
      wall.drum(panes,x,1.925,-.35,.18,.29,.226);
      wall.drum(iron,x,1.75,-.35,.15,.087,.27);
      aura(scene,x,1.93,-.43,"#ffad38",1.33,.75).parent=root;
    }
  }
  wall.finish(root);door.finish(hinge);
  contact(scene,0,.022,z-.44,10,3.2,.9);
  const hearth=lamp(0,1.8,z+(winter?1.24:-1.84),"#ff9b40",1.62,5.2);
  const puffs=Array.from({length:10},(_,i)=>{
    const smoke=metal(scene,"smoke","#ffebde");smoke.alpha=.14;
    const cloud=MeshBuilder.CreateIcoSphere("smoke",{radius:1,subdivisions:2},scene);
    cloud.material=smoke;cloud.parent=root;
    return {cloud,smoke,i};
  });
  return {root,hinge,update(t:number){
    hearth.intensity=(winter?1.54:.39)+.051*Math.sin(t*7)+.037*Math.sin(t*19);
    for(const {cloud,smoke,i} of puffs){
      const age=(i+t*.89)%10;
      cloud.position.set(2.83+age*age*.057,5.72+age*.64,2+.32*Math.sin(i+age));
      cloud.scaling.setAll(.28+age*.142);smoke.alpha=.23*(1-age/10);
    }
  }};
}
