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
export type HqHoodSilhouetteReport=Readonly<{version:"open-neck-v2";eyeOpeningWidth:number;lowerOpeningWidth:number;sideFall:number;hemWidth:number;hemRearDepth:number;hemClearance:number;rimLength:number}>;
export type HqHeadwearReport=Readonly<{signature:string;kind:Cover;vertices:number;triangles:number;openingWidth:number;openingHeight:number;rearOverhang:number;topClearance:number;minimumY:number;rimThickness:number;trim:string;hoodSilhouette?:HqHoodSilhouetteReport}>;
/** The six hood profiles deliberately differ in the aperture and hanging cloth, not just color. */
export const HQ_HOOD_SILHOUETTES={
  50:{brow:.85,flare:.15,fall:.17,rear:.14,angle:.78,lower:1.13,folds:4},
  59:{brow:.76,flare:.09,fall:.21,rear:.20,angle:.68,lower:1.12,folds:5},
  71:{brow:.88,flare:.23,fall:.24,rear:.23,angle:.86,lower:1.24,folds:5},
  77:{brow:.86,flare:.18,fall:.19,rear:.17,angle:.82,lower:1.18,folds:4},
  86:{brow:.77,flare:.12,fall:.11,rear:.12,angle:.72,lower:1.09,folds:3},
  88:{brow:.83,flare:.16,fall:.18,rear:.16,angle:.83,lower:1.19,folds:5},
} as const;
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
  let hoodSilhouette:HqHoodSilhouetteReport|undefined;
  if(kind==="hood"){
    // Open-front hood with continuous cloth from crown to nape. Unlike a
    // bag swept toward a rear pole, horizontal sections continue all the
    // way down beside the jaw to an open U-shaped neckline. Only the
    // crown closes; the face and neck openings are connected.
    const art=HQ_HOOD_SILHOUETTES[portrait as keyof typeof HQ_HOOD_SILHOUETTES];
    if(!art)throw Error("Missing hood silhouette profile "+portrait);
    const rx=radii[0],cz=center[2],hemY=bottom+.065;
    const browY=eyeY+art.brow,peakY=top+profile.peak;
    const frontRadius=hiZ-cz,backRadius=cz-loZ;
    const halfWidth=rx+.24+(profile.opening-1)*.25;
    // [height, half width, forward depth, rear depth, front opening angle]
    // A broad crown, recessed forehead lip, generous temple clearance,
    // straight hanging panels, flared bottom. Each row is an art section,
    // independent of the scalp ray sampling used for wraps.
    const stations:readonly (readonly [number,number,number,number,number])[]=[
      [peakY,.012,.012,.012,0],
      [top+.075,rx*.83,frontRadius*.78,backRadius*.82+profile.depth*.35,0],
      [browY,halfWidth,frontRadius+.22,backRadius+profile.depth*.83,0],
      [eyeY+.35,halfWidth+.035,frontRadius+.26,backRadius+profile.depth+art.rear*.25,art.angle*.76],
      [eyeY-.05,halfWidth+.055,frontRadius+.20,backRadius+profile.depth+art.rear*.65,art.angle],
      [eyeY-.64,halfWidth+art.flare*.60,frontRadius+.03,backRadius+profile.depth+art.rear,art.lower*.91],
      [hemY,halfWidth+art.flare,frontRadius*.65,backRadius+profile.depth*.66+art.rear,art.lower],
    ];
    // Fixed samples per interval align exactly at the opening start and
    // hem; interpolation is linear with smooth, bounded fabric folds.
    const subdivisions=5,rows=(stations.length-1)*subdivisions,cols=48;
    const startOpening=2/(stations.length-1);
    const section=(t:number)=>{
      const s=clamp(t,0,1)*(stations.length-1),i=Math.min(stations.length-2,Math.floor(s)),u=s-i;
      const left=stations[i],right=stations[i+1];
      return left.map((v,k)=>mix(v,right[k],u)) as [number,number,number,number,number];
    };
    const point=(t:number,u:number,inside=false):Point=>{
      const [y,w,f,r,angle]=section(t),a=mix(angle,TAU-angle,u);
      const s=Math.sin(a),c=Math.cos(a),back=Math.max(0,-c);
      const crownFade=smooth(t/.25),edgeFade=.24+.76*Math.sin(Math.PI*u);
      const lower=smooth((t-.53)/.47);
      // Long, falling folds with muted asymmetric ridge heights; never
      // reverse the shell into the aperture or collapse the rear to a point.
      const ridge=profile.fold*crownFade*edgeFade*(.32+.68*lower)*Math.sin(a*art.folds+.8*t+profile.lean*5);
      const wall=inside?thickness*crownFade:0;
      const x=profile.lean*crownFade*(.25+.75*lower)+(w+ridge-wall)*s;
      const z=cz+(c>=0?f:r)*c+(ridge-wall)*c;
      // The hem drapes slightly lower at the nape, but stays above the
      // source neck cut. No head-skinned shoulder cape or new garment.
      const vertical=art.fall*.22*lower*(1-back)+.016*Math.sin(a*2+profile.lean)*lower;
      return [x,Math.max(hemY,y+vertical)+ (inside?.009*crownFade*lower:0),z];
    };
    surface(rows,cols,(t,a)=>point(t,a/TAU),ordinary,true);
    surface(rows,cols,(t,a)=>point(t,a/TAU,true),(t,a)=>({rgb:cloth,shade:.58+.10*shade(t,a)}));
    const lip=(t:number,u:number,v:number):Point=>{
      const o=point(t,u),i=point(t,u,true),roll=Math.sin(Math.PI*v)*thickness*.34;
      return [mix(o[0],i[0],v)+(u===0?roll:-roll),mix(o[1],i[1],v),mix(o[2],i[2],v)+roll];
    };
    // Two vertical face hems, united with the bottom U-shaped hem.
    // The brow is the apex of the opening; there is no chin strap.
    for(const u of [0,1])surface(20,4,(t,a)=>lip(mix(startOpening,1,t),u,a/TAU),edge,u===1);
    surface(4,cols,(v,a)=>{
      const u=a/TAU,o=point(1,u),i=point(1,u,true);
      return [mix(o[0],i[0],v),mix(o[1],i[1],v)-.008*Math.sin(Math.PI*v),mix(o[2],i[2],v)];
    },edge);
    // Gold trim (wizard) or self-colored raised seam follows both sides.
    // It is geometrical, not merely a vertex-color line.
    for(const side of [0,1])surface(20,3,(t,a)=>{
      const u=side===0?.008+.019*a/TAU:1-.008-.019*a/TAU,q=point(mix(startOpening+.006,1,t),u);
      return [q[0]+(side===0?.008:-.008),q[1]+.006,q[2]+.012];
    },(t,a)=>({rgb:trim,shade:.85+.12*Math.sin(a/2)+.04*Math.sin(t*21)}),side===0);
    // Close only the tiny crown opening with a fan; the bottom remains open.
    const crownBase=out.positions.length/3,apex:Point=[0,peakY+.006,cz];
    put(apex,cloth,.94);
    for(let i=0;i<=cols;i++){
      put(point(0,i/cols),cloth,.90);
      if(i)out.indices.push(crownBase,crownBase+i+1,crownBase+i);
    }
    const distance=(x:Point,y:Point)=>Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]);
    const eyeL=point(4/(stations.length-1),0),eyeR=point(4/(stations.length-1),1);
    const hemL=point(1,0),hemR=point(1,1),hemBack=point(1,.5);
    const eyeOpeningWidth=Math.abs(eyeL[0]-eyeR[0]),lowerOpeningWidth=Math.abs(hemL[0]-hemR[0]);
    const sideFall=browY-Math.max(hemL[1],hemR[1]);
    let rimLength=0;
    for(const side of [0,1])for(let i=1;i<=20;i++)rimLength+=distance(point(mix(startOpening,1,i/20),side),point(mix(startOpening,1,(i-1)/20),side));
    const hemPoints=Array.from({length:cols+1},(_,i)=>point(1,i/cols));
    const hemWidth=Math.max(...hemPoints.map(p=>p[0]))-Math.min(...hemPoints.map(p=>p[0]));
    const hemRearDepth=cz-hemBack[2],hemClearance=Math.min(...hemPoints.map(p=>p[1]))-bottom;
    openingWidth=eyeOpeningWidth;openingHeight=sideFall;
    hoodSilhouette={version:"open-neck-v2",eyeOpeningWidth,lowerOpeningWidth,sideFall,hemWidth,hemRearDepth,hemClearance,rimLength};
    if(eyeOpeningWidth<rx*1.35||lowerOpeningWidth<rx*1.75||sideFall<1.6||hemWidth<rx*2.7||hemRearDepth<backRadius+.20||hemClearance<.04||rimLength<3.2)throw Error("Invalid open hood silhouette "+portrait+" "+JSON.stringify(hoodSilhouette));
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
    openingWidth,openingHeight,rearOverhang:loZ-rear,topClearance:maxY-top,minimumY:minY,rimThickness:thickness,trim:profile.trim,...(hoodSilhouette?{hoodSilhouette}:{})};
  if(!out.positions.every(Number.isFinite)||!out.colors.every(Number.isFinite)||report.vertices>4500||report.vertices<500||minY<bottom-.02)throw Error("Invalid headwear geometry "+portrait);
  return {...out,report};
}
