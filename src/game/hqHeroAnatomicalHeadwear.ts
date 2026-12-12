/** Portrait-only cloth; no item/armor slot or gameplay state. Geometry in
 * the same source-space as the accepted anatomical head, then fitted once. */
type V3=readonly [number,number,number];
type Point=[number,number,number];
type Surface={positions:number[];indices:number[];colors:number[]};
type Cover="hood"|"wrap"|"hat";
type Profile=Readonly<{kind:Cover;opening:number;peak:number;depth:number;drop:number;fold:number;lean:number;trim:"self"|"gold";signature:string}>;
export const HQ_HEADWEAR_PROFILES={
  50:{kind:"hood",opening:1.04,peak:.21,depth:.34,drop:.14,fold:.055,lean:-.05,trim:"self",signature:"ivory-traveler-open"},
  59:{kind:"hood",opening:.94,peak:.34,depth:.43,drop:.21,fold:.085,lean:.04,trim:"self",signature:"brown-elder-deep"},
  68:{kind:"wrap",opening:1.10,peak:.12,depth:.18,drop:.10,fold:.063,lean:-.12,trim:"self",signature:"brown-braided-scarf"},
  71:{kind:"hood",opening:1.12,peak:.27,depth:.47,drop:.20,fold:.075,lean:.06,trim:"self",signature:"green-ranger-wide"},
  76:{kind:"wrap",opening:1.00,peak:.22,depth:.21,drop:.12,fold:.075,lean:.18,trim:"gold",signature:"purple-gold-crosswrap"},
  77:{kind:"hood",opening:1.08,peak:.39,depth:.40,drop:.16,fold:.066,lean:-.035,trim:"gold",signature:"blue-wizard-gold"},
  80:{kind:"hat",opening:1.02,peak:.35,depth:.46,drop:.10,fold:.055,lean:-.12,trim:"self",signature:"weathered-wide-brim"},
  82:{kind:"wrap",opening:1.16,peak:.16,depth:.19,drop:.08,fold:.068,lean:-.20,trim:"self",signature:"red-asymmetric-scarf"},
  86:{kind:"hood",opening:.95,peak:.19,depth:.36,drop:.09,fold:.045,lean:.08,trim:"self",signature:"young-low-brown"},
  88:{kind:"hood",opening:1.10,peak:.19,depth:.36,drop:.14,fold:.058,lean:-.07,trim:"self",signature:"green-soft-elder"},
} as const satisfies Readonly<Record<number,Profile>>;
export type HqHeadwearReport=Readonly<{signature:string;kind:Cover;vertices:number;triangles:number;openingWidth:number;openingHeight:number;rearOverhang:number;topClearance:number;minimumY:number;rimThickness:number;trim:string}>;
type Frame=Readonly<{eyeY:number;top:number;bottom:number;center:V3;radii:V3;loZ:number;hiZ:number}>;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const TAU=Math.PI*2;
const ring=(u:number)=>[Math.sin(u),Math.cos(u)] as const;
export function buildHqPortraitHeadwear(portrait:number,kind:Cover,cloth:V3,frame:Frame,map:(q:V3)=>V3,
  scalp:(theta:number,phi:number)=>{p:V3;n:V3}){
  const profile=(HQ_HEADWEAR_PROFILES as Readonly<Partial<Record<number,Profile>>>)[portrait];
  if(!profile||profile.kind!==kind)throw Error("Missing portrait headwear brief "+portrait);
  const out:Surface={positions:[],indices:[],colors:[]},points:Point[]=[];
  const {eyeY,top,bottom,center,radii,loZ,hiZ}=frame;
  const thickness=.045,trim:V3=profile.trim==="gold"?[203,155,64]:cloth;
  const put=(q:Point,rgb:V3,shade:number)=>{
    points.push(q);out.positions.push(...map(q));
    out.colors.push(...rgb.map(v=>Math.pow(clamp(v/255*shade,0,1),2.2)),1);
  };
  function surface(rows:number,cols:number,point:(t:number,a:number)=>Point,tint:(t:number,a:number)=>{rgb:V3;shade:number},reverse=false){
    const base=out.positions.length/3;
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
      const t=r/rows,a=c/cols*TAU,q=point(t,a),color=tint(t,a);
      put(q,color.rgb,color.shade);
      if(r&&c){const x=base+(r-1)*(cols+1)+c-1,y=x+1,z=x+cols+1;
        if(reverse)out.indices.push(x,z,y,y,z,z+1);else out.indices.push(x,y,z,y,z+1,z);
      }
    }
  }
  const shade=(t:number,a:number)=>.92+.085*Math.cos(a*5+2*t)+.035*Math.sin(a*11-10*t);
  const ordinary=(t:number,a:number)=>({rgb:cloth,shade:shade(t,a)});
  const edge=(t:number,a:number)=>({rgb:trim,shade:.79+.18*Math.sin(Math.PI*t)+.04*Math.cos(a*13)});
  let openingWidth=0,openingHeight=0;
  if(kind==="hood"){
    // Face aperture, then a free-standing rounded/peaked cloth bag. It is
    // NOT a scalp-normal offset: the rear hangs independently of skull shape.
    const halfWidth=(radii[0]+.20)*profile.opening;
    const apertureTop=eyeY+.81+(profile.opening-1)*.34;
    const apertureBottom=Math.max(bottom+.14,eyeY-1.21-profile.drop*.35);
    openingWidth=2*halfWidth;openingHeight=apertureTop-apertureBottom;
    const cy=(apertureTop+apertureBottom)/2,ry=openingHeight/2;
    const outer=(t:number,a:number,inside=false):Point=>{
      const [s,c]=ring(a),upper=Math.max(0,c),lower=Math.max(0,-c);
      const bulge=Math.sin(Math.PI*t),close=1-smooth((t-.72)/.28);
      const width=mix(halfWidth,radii[0]+.32,smooth(t/.35))*close;
      const backTop=top+profile.peak,backBottom=Math.max(bottom+.07,eyeY-1.30-profile.drop);
      const topY=mix(apertureTop,backTop,smooth(t/.36));
      const lowY=mix(apertureBottom,backBottom,smooth(t/.40));
      const midY=mix(cy,(topY+lowY)/2,smooth(t/.38));
      const radiusY=mix(ry,(topY-lowY)/2,smooth(t/.38))*close;
      const fold=profile.fold*Math.sin(a*5+1.7*t)*bulge;
      // The lower front lip recedes below the jaw, allowing beard and chin
      // to remain in front; upper rim projects over the brow.
      const front=hiZ+.12+.18*upper-.62*lower;
      const z=mix(front,loZ-profile.depth,t)+fold*.55;
      const x=profile.lean*bulge+s*(width+fold*close-(inside?thickness*close:0));
      const y=midY+c*(radiusY+fold*close-(inside?thickness*close:0))+.09*upper*bulge*Math.cos(a*2);
      return [x,Math.max(bottom+.055,y),z+(inside?thickness*t:0)];
    };
    // Small closed rear pole avoids overlapping scalp-like caps; both
    // sides have explicit opposite normals. Rounded, visible aperture hem.
    surface(24,56,(t,a)=>outer(t*.998,a),ordinary);
    surface(24,56,(t,a)=>outer(t*.998,a,true), (t,a)=>({rgb:cloth,shade:.57+.10*shade(t,a)}),true);
    surface(5,56,(t,a)=>{
      const o=outer(0,a),i=outer(0,a,true),[s,c]=ring(a),roll=Math.sin(Math.PI*t)*thickness*.46;
      return [mix(o[0],i[0],t)+s*roll,mix(o[1],i[1],t)+c*roll,mix(o[2],i[2],t)+roll];
    },edge,true);
    surface(2,56,(t,a)=>{const o=outer(.998,a),i=outer(.998,a,true);return [mix(o[0],i[0],t),mix(o[1],i[1],t),mix(o[2],i[2],t)];},ordinary);
    // Outer trim strip follows the lip rather than painting the scalp.
    if(profile.trim==="gold")surface(3,56,(t,a)=>{const q=outer(.018+.028*t,a);return [q[0]+.009*Math.sin(a),q[1]+.009*Math.cos(a),q[2]+.006];},edge);
  }else if(kind==="wrap"){
    // Wrapped fabric follows the cranium, but with layered diagonal folds
    // and a distinct forehead hem. Leave the existing side braids/curls.
    const wrap=(t:number,a:number,inner=false):Point=>{
      const front=Math.max(0,Math.cos(a)),back=Math.max(0,-Math.cos(a)),side=Math.abs(Math.sin(a));
      const end=1.00+.43*side+.59*back+profile.lean*Math.sin(a)*.32+(1-profile.opening)*.4*front;
      const sample=scalp(a,Math.max(.006,t*end));
      const waves=.5+.5*Math.cos(t*TAU*3.1+a*1.7+profile.lean*4);
      const lift=.22+profile.peak*.42+profile.fold*waves+(inner?-thickness:0);
      return [sample.p[0]+sample.n[0]*lift,sample.p[1]+sample.n[1]*lift-(1-front)*profile.drop*t*t,sample.p[2]+sample.n[2]*lift];
    };
    surface(26,56, (t,a)=>wrap(t,a),ordinary,true);
    surface(5,56,(t,a)=>{const o=wrap(1,a),i=wrap(1,a,true);return [mix(o[0],i[0],t),mix(o[1],i[1],t),mix(o[2],i[2],t)];},edge);
    for(const band of [.65,.84])surface(4,56,(t,a)=>{
      const q=wrap(band+.10*t+.035*Math.sin(a+profile.lean*5),a),lift=.022*Math.sin(Math.PI*t)+.008;
      return [q[0]+lift*Math.sin(a),q[1]+lift*.4,q[2]+lift*Math.cos(a)];
    },(t,a)=>({rgb:band===.84?trim:cloth,shade:.75+.22*Math.sin(Math.PI*t)+.045*Math.cos(a*9)}),true);
    const l=wrap(1,Math.PI/2),r=wrap(1,Math.PI*1.5);
    openingWidth=Math.abs(l[0]-r[0]);openingHeight=wrap(1,0)[1]-bottom;
  }else{
    // A broad, subtly uneven brim, shaped crown and separate hatband.
    const brimY=eyeY+.50,rx=radii[0]+.22,rz=radii[2]+.24;
    const tilt=(a:number)=>.10*Math.sin(a)+profile.lean*Math.cos(a);
    const crown=(t:number,a:number):Point=>{
      const [s,c]=ring(a),radius=mix(1,.73,smooth(t)),close=1-smooth((t-.72)/.28);
      return [rx*s*radius*close+profile.lean*t,brimY+(top+profile.peak-brimY)*t+tilt(a)*close+.035*Math.cos(a*5)*Math.sin(Math.PI*t),center[2]+rz*c*radius*close];
    };
    surface(25,56,(t,a)=>crown(t*.998,a),ordinary,true);
    const brim=(t:number,a:number,inner=false):Point=>{
      const [s,c]=ring(a),w=.49+profile.depth*.35;
      return [(rx+w*t)*s,brimY+tilt(a)+.11*Math.sin(a*3)*t-.09*t-(inner?thickness:0),center[2]+(rz+(w+.10)*t)*c];
    };
    surface(12,56,(t,a)=>brim(t,a),ordinary,true);
    surface(12,56,(t,a)=>brim(t,a,true),(t,a)=>({rgb:cloth,shade:.64+.10*shade(t,a)}));
    surface(3,56,(t,a)=>{const q=brim(1,a);q[1]-=thickness*t;return q;},edge,true);
    surface(4,56,(t,a)=>{const q=crown(.04+.12*t,a);q[0]+=.025*Math.sin(a);q[2]+=.025*Math.cos(a);return q;},(t,a)=>({rgb:[64,43,29],shade:.88+.15*Math.sin(Math.PI*t)+.05*Math.cos(a*9)}),true);
    // Discreet warm-metal rectangular adornment on the portrait-side band.
    const a=-.78,base=crown(.10,a),v=out.positions.length/3;
    for(const [x,y] of [[-.065,-.047],[.065,-.047],[.065,.047],[-.065,.047]])put([base[0]+x*Math.cos(a)-.026,base[1]+y,base[2]-x*Math.sin(a)+.031],[173,131,70],.9);
    out.indices.push(v,v+1,v+2,v,v+2,v+3);
    openingWidth=2*rx;openingHeight=brimY-bottom;
  }
  const minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1])),rear=Math.min(...points.map(p=>p[2]));
  const report:HqHeadwearReport={signature:profile.signature,kind,vertices:out.positions.length/3,triangles:out.indices.length/3,
    openingWidth,openingHeight,rearOverhang:loZ-rear,topClearance:maxY-top,minimumY:minY,rimThickness:thickness,trim:profile.trim};
  if(!out.positions.every(Number.isFinite)||!out.colors.every(Number.isFinite)||report.vertices>4500||report.vertices<500||minY<bottom-.02)throw Error("Invalid headwear geometry "+portrait);
  return {...out,report};
}
