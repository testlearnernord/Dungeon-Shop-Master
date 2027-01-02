import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import {aura} from "./arenaDressing.ts";

/** The impossible valley. Flat shaded triangles, lit and misted at generation
 * time, keep all the mountains, firs, flowers and shadows in a single draw. */
export function buildHighlands(scene:Scene,entrance:number,site:"meadow"|"market"|"lakeside"|"tower"|"portal"){
  const walkable=site==="meadow",cottage=site==="lakeside";
  // Author the entire basin in one coordinate system, including the lake,
  // sail and tree line. Only the meadow allows a walk around the jambs.
  const gate=8,offset=entrance-gate;
  type Point=[number,number,number];
  const positions:number[]=[],indices:number[]=[],colors:number[]=[];
  let seed=217;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rgb=Color3.FromHexString,blend=Color3.Lerp;
  const tau=Math.PI*2;
  function tri(a:Point,b:Point,c:Point,color:Color3,cb=color,cc=color){
    const first=positions.length/3;
    indices.push(first,first+1,first+2);
    positions.push(...a,...b,...c);
    for(const v of [color,cb,cc])colors.push(v.r,v.g,v.b,1);
  }
  function polar(angle:number,r:number,y:number):Point{
    return [r*Math.sin(angle),y,gate+6+r*Math.cos(angle)];
  }
  const mist=rgb("#fff2cd"),blue=rgb("#469ede"),azure=rgb("#245b9d");
  const dome=[[-40,mist],[9,mist],[38,rgb("#b1e2fa")],[105,blue],[205,azure]] as const;
  for(let i=0;i<80;i++){
    const a=i/80*tau,b=(i+1)/80*tau;
    tri(polar(a,194,-40),polar(b,194,-40),polar(0,0,-40),mist);
    for(let j=1;j<dome.length;j++){
      const [low,tint]=dome[j-1],[high,top]=dome[j];
      const r=j===4?0:194;
      const p=polar(a,194,low),q=polar(b,194,low),u=polar(a,r,high),v=polar(b,r,high);
      tri(p,q,u,tint,tint,top);tri(q,u,v,tint,top,top);
    }
  }
  const sun=aura(scene,-54,44,144+offset,"#ffedab",139,.65);
  const disc=aura(scene,-54,44,144+offset,"#fff9e2",28,2.7);
  for(let i=0;i<33;i++){
    const x=random()*280-140,y=random()*48+24;
    for(let j=0;j<10;j++){
      const u=x+random()*21,v=y+random()*1.8;
      tri([u-11,v,146],[u+11,v,146],[u+3,v+random()*2,146],rgb("#fff9e6"));
    }
  }
  // Four nested ridgelines with folded rock faces and broken snow lines.
  for(const [layer,radius] of [144,99,68,49].entries()){
    const n=320,rows=10;
    const ring:Point[][]=[];
    for(let i=0;i<n;i++){
      const a=i/n*tau;
      const base=.14+.095*Math.sin(5*a+2*layer)+.045*Math.sin(17*a+layer);
      const peaks=Math.max(.31-Math.abs(Math.sin(a*4-.48+layer*2))*.41,0);
      const height=radius*(base+peaks+.068*random())*[.84,.77,.49,.20][layer];
      const fold=radius*(.07*random()+.055*Math.sin(42*a));
      const row:Point[]=[];
      for(let j=0;j<=rows;j++){
        const t=j/rows;
        row.push(polar(a+.002*Math.sin(i+j),radius*(.71+t*.29)+fold+random()*.018*radius,
          -5+(height+5)*t+random()*.019*radius));
      }
      ring.push(row);
    }
    const shade=[rgb("#829ac0"),rgb("#465887"),rgb("#426c7f"),rgb("#286465")][layer];
    const light=[rgb("#dce4ee"),rgb("#bdaaaa"),rgb("#97aa98"),rgb("#8fb369")][layer];
    for(let i=0;i<n;i++){
      const line=ring[i],next=ring[(i+1)%n];
      for(let j=1;j<=rows;j++){
        const a=line[j-1],b=next[j-1],c=line[j],d=next[j];
        const snow=layer<2&&c[1]/radius>.172+random()*.059;
        const t=Math.min(1,Math.max(0,.42+(c[2]-d[2])*.17+random()*.34));
        const tint=snow?blend(rgb("#b1cff0"),rgb("#fffdf0"),t):
          blend(shade,light,t*.76);
        tri(a,b,c,tint);tri(b,c,d,tint.scale(.88+.21*random()));
      }
    }
  }
  // A continuous valley floor under the banks extends into the foot of
  // the ridges. Cover the reverse view from high windows and side streets.
  const base=rgb("#547342");
  tri([-62,-1.23,-48],[62,-1.23,-48],[62,-1.23,76],base);
  tri([-62,-1.23,-48],[-62,-1.23,76],[62,-1.23,76],base);
  const lake=rgb("#34afc2"),shore=rgb("#a3e6cd");
  if(!cottage){
    tri([-60,-1,22],[60,-1,22],[60,-1,74],shore,shore,lake);
    tri([-60,-1,22],[-60,-1,74],[60,-1,74],shore,lake,lake);
    for(let i=0;i<540;i++){
      const x=random()*80-40,z=23+random()*31;
      tri([x,-.97,z],[x+.25+random()*2,-.97,z],[x+.34,-.97,z+.09],rgb("#a7edf2"));
    }
  }
  // Coordinates for authored clearances are in the room, never the translated basin.
  function reserved(x:number,z:number,pad:number){
    const worldZ=z+offset;
    switch(site){
      case "tower":return Math.hypot(x-3.35,worldZ)<5.4+pad;
      case "market":return Math.abs(x)<10+pad&&worldZ<21.8+pad;
      case "lakeside":return worldZ<22+pad&&Math.abs(x)<6+pad;
      default:return z<gate+pad&&Math.abs(x)<3+pad;
    }
  }
  const height=(x:number,z:number)=>{
    if(site==="tower"&&reserved(x,z,1))return -.16;
    if(cottage){
      const edge=Math.max((z-gate)-2.4*Math.cos(x*.45)-1.2*Math.sin(x*.88),
        Math.abs(x)-14-1.6*Math.cos(z*.54));
      return Math.max(-2,Math.min(1.7+.51*Math.cos(z*.51+x*.54),edge*.56-.21));
    }
    if(site==="market"&&Math.abs(x)<12&&z+offset<22)return -.15;
    const bank=Math.min(1,Math.max(0,(Math.abs(x)-3)/7));
    return -.018+bank*(1.6+.84*Math.sin(z*.43+x*.38))-
      Math.max(0,z-17)*.23+Math.max(0,gate-z)*.12;
  };
  // Wrap the bank behind the portal as well. A player can stand
  // outside either jamb and look back along the exterior of the tunnel.
  if(walkable)for(let i=-54;i<54;i++){
    const x=i*.6;
    // The inside faces are at ±2.35 m. End both banks inside the
    // masonry (±2.40) so looking back still shows a continuous hillside.
    if(i>=-4&&i<4)continue;
    const edge=(u:number):Point=>[u,height(u,gate),gate];
    const back=(u:number):Point=>[u,height(u,gate)+3,-12];
    tri(edge(x),edge(x+.6),back(x),rgb("#8fa645"));
    tri(edge(x+.6),back(x+.6),back(x),rgb("#719446"));
  }
  if(site==="tower"||site==="market"||cottage){
    for(let i=-21;i<21;i++)for(let j=-22;j<0;j++){
      const point=(u:number,v:number):Point=>[u,height(u,v),v];
      const x=i*1.8,z=gate+j*1.8;
      const a=point(x,z),b=point(x+1.8,z),c=point(x,z+1.8),d=point(x+1.8,z+1.8);
      const tint=blend(base,rgb("#b4b644"),.21+random()*.46);
      tri(a,b,c,tint);tri(b,c,d,tint.scale(.93));
    }
  }
  const path=(z:number)=>Math.sin((z-gate)*.51)*Math.max(0,z-gate-4)*.26;
  for(let i=-63;i<63;i++)for(let j=0;j<48;j++){
    const x=i*.6,z=gate+j*.6;
    const point=(u:number,v:number):Point=>[u,height(u,v),v];
    const a=point(x,z),b=point(x+.6,z),c=point(x,z+.6),d=point(x+.6,z+.6);
    const trail=!cottage&&Math.abs(x+.3-path(z))<.98&&z<21;
    const grass=blend(rgb("#73963d"),rgb("#eed855"),.36+.19*Math.sin(x*.48+z)+random()*.24);
    const col=trail?rgb("#ecc28b"):grass;
    tri(a,b,c,col);tri(b,c,d,col.scale(.92+.17*random()));
  }
  const pine=rgb("#123f42"),tips=rgb("#57915e");
  for(let i=0;i<760;i++){
    const x=random()*56-28,z=random()*47-17;
    if(site==="portal"&&z<gate||walkable&&z< -12)continue;
    if(Math.abs(x)<4.4+Math.max(0,z-14)*.22)continue;
    const y=walkable&&z<gate?height(x,gate)+(gate-z)*.15:height(x,z),h=1.1+random()*5;
    if(y<(cottage?.02:-.9)||reserved(x,z,h*.19))continue;
    tri([x-.25,y,z],[x+.25,y,z],[x,y+h*.68,z],rgb("#573e2b"));
    for(let j=0;j<4;j++)for(let k=0;k<8;k++){
      const r=h*(.19-j*.035);
      const branch=(a:number):Point=>[x+Math.sin(a)*r,y+h*(.12+j*.2)+random()*.14,z+Math.cos(a)*r];
      tri(branch(k*tau/8),branch((k+1)*tau/8),[x,y+h*(.53+j*.185),z],
        blend(pine,tips,.18+j*.09+.26*Math.cos(k)+.19*random()));
    }
  }
  if(!cottage){
    // A tiny sail and its reflection give the lake a sense of scale.
    tri([3.5,-.92,32],[5.3,-.92,32],[4.3,-.68,32],rgb("#593f42"));
    tri([3.6,-.65,32],[4.35,-.65,32],[4.35,1.3,32],rgb("#fff9d8"));
    tri([4.45,-.66,32],[5.19,-.66,32],[4.45,.85,32],rgb("#ffd48e"));
    for(let i=0;i<11;i++){
      const z=31.98-i*.18;
      tri([3.9+i*.035,-.94,z],[4.94-i*.04,-.94,z],[4.3,-.94,z-.07],rgb("#d1ead6"));
    }
  }
  const petals=["#fffad1","#ffae2b","#fb6741","#af83f6"].map(c=>rgb(c));
  for(let i=0;i<5200;i++){
    const x=random()*22-11,z=gate+random()*14;
    if(reserved(x,z,.14)||!cottage&&Math.abs(x-path(z))<.88)continue;
    const y=height(x,z),h=.09+random()*.31;
    if(cottage&&(y<0||i%5!==0))continue;
    tri([x-.055,y,z],[x+.055,y,z],[x+.065,y+h,z],blend(pine,rgb("#dae74b"),random()));
    if(i%3===0){
      const color=petals[i%4],u=x+.06,v=y+h;
      tri([u-.073,v+.05,z],[u+.073,v+.05,z],[u,v-.055,z],color);
      tri([u-.061,v-.026,z],[u+.061,v-.026,z],[u,v+.087,z],color);
    }
  }
  const mesh=new Mesh("freedom",scene);
  const data=new VertexData();
  data.positions=positions;data.indices=indices;data.colors=colors;
  data.applyToMesh(mesh);
  const mat=new StandardMaterial("midsummer",scene);
  mat.backFaceCulling=false;mat.disableLighting=true;
  mat.emissiveColor=Color3.White();mesh.material=mat;
  mesh.position.z=offset;mesh.freezeWorldMatrix();
  return Object.assign((time:number,storm=0)=>{
    sun.visibility=(.64+Math.sin(time*.6)*.035)*(1-storm);
    disc.visibility=2.7*(1-storm);
    mat.emissiveColor.set(1-.72*storm,1-.87*storm,1-.79*storm);
  },{mesh});
}
