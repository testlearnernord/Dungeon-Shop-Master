import type {Scene} from "@babylonjs/core/scene";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {contact,metal,Stonework} from "./arenaDressing.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import {SHELF_SLOT_COUNT,SHELF_SLOT_SPACING,shelfSlotLocalZ,shopFurnitureDefinition} from "./furnitureRegistry.ts";

function fittings(scene:Scene){
  const bronze=metal(scene,"shop-antique-bronze","#ba763a",.39);
  bronze.emissiveColor=new Color3(.053,.028,.009);
  const gold=metal(scene,"shop-gilt-edge","#f1b666",.53);
  gold.emissiveColor=new Color3(.095,.05,.019);
  const iron=metal(scene,"shop-blackened-iron","#312529",.24);
  const amethyst=metal(scene,"shop-cut-amethyst","#9b39d5",.65);
  amethyst.emissiveColor=new Color3(.31,.038,.52);
  return {bronze,gold,iron,amethyst,...getDungeonSurfaces(scene)};
}
const palettes=new WeakMap<Scene,ReturnType<typeof fittings>>();
export function shopFinish(scene:Scene){
  let palette=palettes.get(scene);
  if(!palette){palette=fittings(scene);palettes.set(scene,palette);}
  return palette;
}

/** All offsets are relative to the existing movable collision and pick meshes.
 * The staff dock is on the +Z side, even when the counter turns. */
export function dressCounter(scene:Scene,body:Mesh,till:Mesh){
  const {woodEdge,wood,iron,bronze,gold,amethyst}=shopFinish(scene);
  const spec=shopFurnitureDefinition("counter");
  const x=spec.body.width/2,z=spec.body.depth/2;
  const desk=new Stonework(scene,"merchant-desk");
  desk.block(woodEdge,0,-.353,0,2*x+.07,.11,2*z+.08);
  desk.block(iron,0,-.282,0,2*x+.076,.027,2*z+.085);
  desk.block(woodEdge,0,.37,0,2*x+.1,.089,2*z+.1);
  desk.block(bronze,0,.323,0,2*x+.102,.014,2*z+.102);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      desk.block(woodEdge,x*s,0,z*t,.104,.7,.095);
      for(const h of [-.24,.267]){
        desk.block(bronze,x*s,h,z*t,.113,.063,.106);
        desk.drum(gold,x*s,h,(z+.054)*t,.028,.012,.021,8).rotation.x=t*Math.PI/2;
      }
    }
    for(const col of [-1,0,1]){
      desk.block(woodEdge,col*.414,.017,(z+.013)*s,.395,.513,.035);
      desk.block(wood,col*.414,.017,(z+.03)*s,.343,.464,.018);
      desk.block(bronze,col*.414,.017,(z+.043)*s,.112,.112,.012).rotation.z=Math.PI/4;
      desk.block(iron,col*.414,.017,(z+.05)*s,.08,.08,.01).rotation.z=Math.PI/4;
    }
    desk.block(woodEdge,s*(x+.006),.008,0,.025,.541,.605);
    desk.block(wood,s*(x+.021),.008,0,.014,.483,.55);
    desk.block(bronze,s*.695,.48,0,.062,.128,spec.focus.depth+.006);
    for(const v of [-.385,0,.385])desk.drum(gold,s*.695,.547,v,.026,.008,.019,8);
  }
  desk.finish(body);
  contact(scene,0,-.416,0,2.52,1.58,.95).parent=body;

  const work=new Stonework(scene,"merchant-till");
  // Base, brass feet and the inset drawer facing the merchant.
  for(const y of [-.235,-.105])work.block(bronze,0,y,0,.503,.024,.401);
  work.block(iron,0,-.17,.197,.375,.084,.013);
  work.block(woodEdge,0,-.17,.206,.36,.069,.009);
  work.block(bronze,0,-.17,.225,.129,.013,.028);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      work.block(bronze,side*.222,-.175,end*.175,.049,.169,.049);
      work.drum(gold,side*.222,-.17,end*.202,.017,.007,.015,8).rotation.x=end*Math.PI/2;
    }
    work.block(gold,side*.055,-.17,.217,.015,.017,.031);
  }
  // Faceted roll top. Rails and studs follow the same cross section as the oak.
  const steps=16;
  for(let i=0;i<steps;i++){
    const a=((i+.5)/steps-.5)*Math.PI;
    const c=Math.cos(a),s=Math.sin(a);
    work.block(i%3===0?woodEdge:wood,0,.18*c-.018,.18*s-.011,.423,.019,.036).rotation.x=a;
    for(const x of [-.202,.202]){
      work.block(bronze,x,.193*c-.018,.193*s-.011,.034,.014,.04).rotation.x=a;
      if(i%2===0)work.drum(gold,x,.201*c-.018,.201*s-.011,.014,.008,.009,7).rotation.x=a;
    }
  }
  for(const side of [-1,1]){
    work.drum(iron,side*.215,-.018,-.011,.353,.011,.353,32).rotation.z=Math.PI/2;
    work.drum(wood,side*.222,-.018,-.011,.299,.009,.299,24).rotation.z=Math.PI/2;
    work.drum(bronze,side*.23,-.018,-.011,.087,.015,.075,8).rotation.z=Math.PI/2;
  }
  work.block(woodEdge,0,-.069,-.01,.44,.093,.37);
  work.block(bronze,0,-.017,.182,.194,.039,.018);
  work.block(iron,0,-.016,.193,.165,.016,.006);
  for(let k=0;k<8;k++){
    const x=(k-3.5)*.045;
    work.drum(iron,x,-.077,.198,.016,.052,.016,8).rotation.x=.64;
    work.drum(gold,x,-.053,.218,.035,.01,.034,12).rotation.x=.64;
  }
  // Galvik's eye is visible from both sides of the counter.
  for(const side of [-1,1]){
    const face=side*.16-.011;
    work.block(iron,0,.078,face,.185,.092,.017).rotation.x=-side*.56;
    for(const dir of [-1,1])for(const half of [-1,1]){
      const rim=work.block(gold,dir*.055,.078+half*.02,face+side*(.015-half*.013),.122,.009,.011);
      rim.rotation.x=-side*.56;rim.rotation.z=-half*dir*.395;
    }
    work.block(bronze,0,.078,face+side*.019,.071,.071,.017).rotation.z=Math.PI/4;
    work.drum(amethyst,0,.078,face+side*.033,.081,.029,.035,4).rotation.x=side*Math.PI/2;
  }
  work.finish(till);
  contact(scene,0,-.257,0,.91,.72,.95).parent=till;
}

/** Slot centres, fit and rotation come from the same shelf registry as stock. */
export function dressShelf(scene:Scene,root:TransformNode){
  const {wood,woodEdge,bronze,iron,gold}=shopFinish(scene);
  const rack=new Stonework(scene,"merchant-rack");
  rack.block(woodEdge,.036,1.599,0,.315,.093,3.126);
  rack.block(bronze,.189,1.552,0,.021,.022,3.104);
  rack.block(iron,.915,.514,0,.033,.146,3.034);
  for(const h of [.448,.581])rack.block(bronze,.923,h,0,.022,.014,3.054);
  rack.block(woodEdge,0,.083,0,.232,.135,3.079);
  for(let k=0;k<=SHELF_SLOT_COUNT;k++){
    const z=shelfSlotLocalZ(0)+(k-.5)*SHELF_SLOT_SPACING;
    rack.block(woodEdge,.104,1.057,z,.087,.981,.06);
    rack.block(wood,.48,.344,z,.94,.13,.073);
    rack.block(woodEdge,.443,.204,z,.815,.073,.065).rotation.z=.39;
    rack.block(bronze,.14,1.501,z,.09,.121,.092);
    rack.drum(gold,.193,1.5,z,.04,.021,.031,8).rotation.z=-Math.PI/2;
    rack.block(bronze,.932,.515,z,.021,.16,.065);
    rack.drum(gold,.951,.515,z,.03,.021,.026,8).rotation.z=-Math.PI/2;
    if(k===0||k===SHELF_SLOT_COUNT){
      rack.block(woodEdge,.837,.23,z,.115,.46,.115);
      rack.block(bronze,.837,.054,z,.128,.082,.128);
      rack.drum(gold,.1,1.674,z,.079,.084,.009,6);
    }
    for(const s of [-1,1]){
      if((s===-1&&k===0)||(s===1&&k===SHELF_SLOT_COUNT))continue;
      rack.block(woodEdge,.122,1.456,z+s*.082,.074,.245,.051).rotation.x=s*.78;
    }
  }
  rack.finish(root);
  contact(scene,.38,.005,0,1.96,4.52,.9).parent=root;
}
