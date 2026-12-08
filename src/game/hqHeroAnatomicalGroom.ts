import type {HqAnatomicalAsset,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";

type V3=[number,number,number];
type Fit=ReturnType<typeof fitHqAnatomicalHead>;
type Surface={positions:number[];indices:number[];colors:number[]};
type Brows=Surface&{blink:number[];smile:number[];open:number[]};
type Hit={ids:V3;weights:V3;position:V3};
export interface HqGroomReport {
  readonly style:"auburn-side-wave"|"short-dark-curls";
  readonly hairVertices:number;readonly hairTriangles:number;readonly hairLocks:number;
  readonly scalpSamples:number;readonly scalpHits:number;readonly browVertices:number;
  readonly browStrands:number;readonly browAnchors:number;
  readonly hairColor:V3;readonly browColor:V3;
  readonly lashStrands:number;readonly lashVertices:number;readonly lashBlinkTravel:number;
  readonly beardStrands:number;readonly beardVertices:number;readonly beardJawTravel:number;
  readonly beardRegions:{chin:number;cheek:number;sideburn:number;mustache:number};
}
const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:V3,t:number):V3=>[a[0]*t,a[1]*t,a[2]*t];
const sub=(a:V3,b:V3):V3=>add(a,mul(b,-1));
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:V3):V3=>mul(a,1/(Math.hypot(...a)||1));
const at=(p:ArrayLike<number>,i:number):V3=>[p[3*i],p[3*i+1],p[3*i+2]];
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const noise=(i:number)=>{const n=Math.sin(i*78.233+12.9898)*43758.5453;return n-Math.floor(n);};
const color=(out:Surface,rgb:V3,shade:number)=>out.colors.push(...rgb.map(v=>Math.pow(clamp(v/255*shade,0,1),2.2)),1);
const empty=():Surface=>({positions:[],indices:[],colors:[]});
function grid(out:Surface,rows:number,cols:number,vertex:(r:number,c:number)=>void,reverse=false){
  const base=out.positions.length/3;
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    vertex(r,c);
    if(r&&c){const a=base+(r-1)*(cols+1)+c-1,b=a+1,d=a+cols+1;if(reverse)out.indices.push(a,d,b,b,d,d+1);else out.indices.push(a,b,d,b,d+1,d);}
  }
}
/** Original, deliberately portrait-specific art curves. Not the old generic
 * radial hair cap: many overlapping sculpted locks sit on a thin root layer;
 * the curls are tapered curved tubes, not spheres or painted circles.
 * All fitting happens against the actual anatomical source triangles. */
export function buildHqAnatomicalGroom(asset:HqAnatomicalAsset,fit:Fit){
  const female=asset.portrait===26,style=female?"auburn-side-wave":"short-dark-curls";
  const rgb:V3=female?[143,57,25]:[36,25,22],browColor:V3=female?[99,44,25]:[35,23,19];
  const p=asset.positions,eyeY=(asset.eyes[0].center[1]+asset.eyes[1].center[1])/2;
  const top=Math.max(...p.filter((_,i)=>i%3===1)),skull:V3[]=[];
  for(let i=0;i<p.length/3;i++){const q=at(p,i);if(q[1]>eyeY+.15)skull.push(q);}
  const loZ=Math.min(...skull.map(q=>q[2])),hiZ=Math.max(...skull.map(q=>q[2]));
  const center:V3=[0,eyeY+.30,(loZ+hiZ)/2];
  const radii:V3=[Math.max(...skull.map(q=>Math.abs(q[0]))),top-center[1],(hiZ-loZ)/2];
  const tris=Array.from({length:asset.indices.length/3},(_,i)=>{
    const ids=asset.indices.slice(i*3,i*3+3) as V3,[a,b,c]=ids.map(j=>at(p,j));
    return {ids,a,b,c,e:sub(b,a),g:sub(c,a)};
  });
  const upperTris=tris.filter(t=>Math.max(t.a[1],t.b[1],t.c[1])>=eyeY-.75);
  const ray=(origin:V3,direction:V3,fullFace=false):Hit|null=>{
    let hit:Hit|null=null,best=0;
    for(const t of (fullFace?tris:upperTris)){
      const h=cross(direction,t.g),det=dot(t.e,h);if(Math.abs(det)<1e-10)continue;
      const s=sub(origin,t.a),u=dot(s,h)/det;if(u< -1e-7||u>1+1e-7)continue;
      const q=cross(s,t.e),v=dot(direction,q)/det;if(v< -1e-7||u+v>1+1e-7)continue;
      const d=dot(t.g,q)/det;if(d<=best||d>4)continue;
      best=d;hit={ids:t.ids,weights:[1-u-v,u,v],position:add(origin,mul(direction,d))};
    }
    return hit;
  };
  const hair=empty(),brows:Brows={...empty(),blink:[],smile:[],open:[]};
  const azimuth=64,latitude=30,maxPhi=2.65;
  const direction=(theta:number,phi:number):V3=>unit([radii[0]*Math.sin(phi)*Math.sin(theta),radii[1]*Math.cos(phi),radii[2]*Math.sin(phi)*Math.cos(theta)]);
  let scalpHits=0;
  const scalp=Array.from({length:latitude+1},(_,j)=>Array.from({length:azimuth},(_,i)=>{
    const d=direction(i*2*Math.PI/azimuth,Math.max(.001,j/latitude*maxPhi)),h=ray(center,d);
    if(h)scalpHits++;
    return h?Math.hypot(...sub(h.position,center)):NaN;
  }));
  function scalpPoint(theta:number,phi:number):{p:V3;n:V3}|null{
    phi=clamp(phi,.001,maxPhi);const f=((theta/(2*Math.PI)%1+1)%1)*azimuth,i=Math.floor(f),u=f-i;
    const g=phi/maxPhi*latitude,j=Math.min(latitude-1,Math.floor(g)),v=g-j;
    const r=[scalp[j][i],scalp[j][(i+1)%azimuth],scalp[j+1][i],scalp[j+1][(i+1)%azimuth]];
    if(!r.every(Number.isFinite))return null;
    const d=direction(theta,phi),distance=mix(mix(r[0],r[1],u),mix(r[2],r[3],u),v),q=add(center,mul(d,distance));
    const n=unit([(q[0]-center[0])/radii[0]**2,(q[1]-center[1])/radii[1]**2,(q[2]-center[2])/radii[2]**2]);
    return {p:q,n};
  }
  const hairline=(theta:number)=>{
    const front=Math.max(0,Math.cos(theta)),back=Math.max(0,-Math.cos(theta)),side=Math.abs(Math.sin(theta));
    return female?1.12+.62*side+.99*back+.09*Math.sin(theta):1.13+.39*side+.69*back;
  };
  const put=(q:V3,shade:number)=>{hair.positions.push(...fit.mapSource(q));color(hair,rgb,shade);};
  const surface=(theta:number,phi:number)=>{
    const hit=scalpPoint(theta,phi);
    if(!hit)throw Error("Unfitted anatomical groom scalp sample");
    return hit;
  };
  // Thin, fully fitted dark root layer. The silhouette comes from separate
  // overlapping locks; this layer only prevents glimpses of bare scalp.
  grid(hair,22,64,(j,i)=>{
    const theta=i/64*Math.PI*2,phi=mix(.003,hairline(theta),j/22),s=surface(theta,phi);
    put(add(s.p,mul(s.n,.032)),female?.65:.72);
  },true);
  let hairLocks=0;
  if(female){
    // Three staggered layers of asymmetric auburn locks. Each lock is
    // sculpted across its width, with a central ridge, narrow tapered end,
    // a darker root and warm longitudinal pigment variation.
    for(let layer=0;layer<3;layer++){
      const count=[18,18,14][layer];
      for(let i=0;i<count;i++){
        const id=layer*30+i,thetaEnd=(i+.5*(layer%2))/count*2*Math.PI;
        const front=Math.max(0,Math.cos(thetaEnd)),rear=Math.max(0,-Math.cos(thetaEnd)),side=Math.abs(Math.sin(thetaEnd));
        const start=[.12,.42,.78][layer]+.06*noise(id),end=hairline(thetaEnd)+(.09+.10*noise(id+80))*(1-front)+.17*rear;
        const sweep=(.34+.16*noise(id+2))*(1-layer*.18);
        const width=2*Math.PI/count*(.76+.15*noise(id+3));
        grid(hair,18,8,(row,col)=>{
          const t=row/18,u=col/8*2-1;
          const theta=thetaEnd-sweep*(1-t)+.11*Math.sin(t*Math.PI*2+id*.43)*Math.sin(t*Math.PI)
            +u*width*(.32+.68*Math.sin(Math.PI*(.10+.87*t)));
          const phi=mix(start,end,t)+.025*Math.sin(u*Math.PI)*Math.sin(t*Math.PI);
          const s=surface(theta,phi);
          const endLift=(.045+.08*side+.09*rear)*Math.pow(t,3);
          const lift=.034+.035*layer+(.075+.035*noise(id+4))*Math.sin(Math.PI*t)+endLift
            +.07*Math.pow(Math.max(0,1-u*u),1.6)*Math.sin(Math.PI*(.04+.92*t));
          const q=add(s.p,mul(s.n,lift));
          // Tips flare slightly away from the head, not through the ear.
          q[1]-=.09*Math.pow(t,5)*(side+rear);
          const grain=.92+.10*Math.cos(u*7.5+id*.9)+.055*Math.cos(t*10+u*5)+.055*noise(id+5);
          put(q,grain*(.77+.23*Math.sin(Math.PI*(.12+.83*t))));
        },true);
        hairLocks++;
      }
    }
  }else{
    // Staggered individual, short tapered curls, anchored along the scalp.
    // Each curl is a curved oval tube swept in its local tangent plane.
    for(let ring=0;ring<7;ring++){
      const count=[5,10,16,22,26,30,32][ring];
      for(let i=0;i<count;i++){
        const id=ring*37+i,theta=(i+(ring%2)*.5)/count*2*Math.PI+.08*(noise(id)-.5);
        const phi=.08+(hairline(theta)-.12)*(ring+.40)/7;
        const s=surface(theta,phi),axis=Math.abs(s.n[1])>.93?[1,0,0] as V3:[0,1,0] as V3;
        const t0=unit(cross(axis,s.n)),t1=unit(cross(s.n,t0));
        const phase=noise(id+8)*2*Math.PI,rad=.054+.023*noise(id+9),tube=.043+.014*noise(id+12);
        const curve=(t:number)=>{
          const a=phase+t*Math.PI*1.72,rr=rad*(.74+.26*Math.sin(Math.PI*t));
          return add(add(s.p,mul(s.n,.037+.10*Math.sin(Math.PI*t)+.014*t)),add(mul(t0,rr*Math.cos(a)),mul(t1,rr*Math.sin(a))));
        };
        grid(hair,11,6,(row,col)=>{
          const t=row/11,a=col/6*2*Math.PI,q=curve(t),tangent=unit(sub(curve(Math.min(1,t+.015)),curve(Math.max(0,t-.015))));
          const n0=unit(cross(tangent,s.n)),n1=unit(cross(tangent,n0));
          const w=tube*(.16+.84*Math.pow(Math.sin(Math.PI*t),.55));
          put(add(q,add(mul(n0,w*Math.cos(a)),mul(n1,w*.82*Math.sin(a)))),.83+.18*Math.sin(a+.8)+.12*noise(id+5));
        });
        hairLocks++;
      }
    }
  }
  // Individually tapered eyebrow strokes. Every vertex is anchored by a
  // true triangle hit and barycentric coordinates, so blink/smile/open
  // transfer the same local expression deltas from the fitted head.
  let browStrands=0,browAnchors=0;
  const browPoint=(x:number,y:number):Hit|null=>ray([x,y,center[2]-2],[0,0,1]);
  const browVertex=(hit:Hit,offset:number,shade:number)=>{
    const sample=(a:number[])=>{
      const q:V3=[0,0,0];
      for(let i=0;i<3;i++){const v=at(a,hit.ids[i]);for(let k=0;k<3;k++)q[k]+=v[k]*hit.weights[i];}
      q[2]+=offset*fit.frame.scale[2];return q;
    };
    brows.positions.push(...sample(fit.positions));brows.blink.push(...sample(fit.blink));brows.smile.push(...sample(fit.smile));brows.open.push(...sample(fit.open));
    color(brows,browColor,shade);browAnchors++;
  };
  for(const eye of asset.eyes){
    const sign=Math.sign(eye.center[0]),count=female?43:53;
    for(let i=0;i<count;i++){
      const t=i/(count-1),id=i+sign*100,inner=eye.center[0]-sign*.205;
      const x=inner+sign*(female?.44:.46)*t;
      const arc=Math.sin(t*Math.PI)* (female?.075:.045),y=eye.center[1]+(female?.225:.205)+arc-.025*t;
      const length=(female?.075:.092)*(.62+.38*Math.sin(t*Math.PI))*(.85+.30*noise(id+1));
      const rootY=y+(noise(id+2)-.5)*(female?.025:.043),rootX=x;
      const vertices:{hit:Hit;offset:number;shade:number}[]=[];
      for(let row=0;row<=4;row++){
        const v=row/4,cx=rootX+sign*length*(.23+.72*t)*v,cy=rootY+length*(1-.65*t)*v-.017*v*v*t;
        const width=(female?.009:.011)*(.15+.85*(1-v));
        for(const side of [-1,1]){
          const hit=browPoint(cx+side*width*.5,cy);
          if(hit)vertices.push({hit,offset:.009+.006*Math.sin(Math.PI*v),shade:.86+.20*noise(id+4)});
        }
      }
      if(vertices.length!==10)continue;
      const base=brows.positions.length/3;
      for(const v of vertices)browVertex(v.hit,v.offset,v.shade);
      for(let j=0;j<4;j++){const a=base+j*2;brows.indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      browStrands++;
    }
  }
  // Preserve the approved hair/brow geometry. Add separate private facial
  // detail meshes with the same fitted head anchors and expression targets.
  const lashes:Brows={...empty(),blink:[],smile:[],open:[]},beard:Brows={...empty(),blink:[],smile:[],open:[]};
  const lashColor:V3=female?[61,37,29]:[38,26,22],beardColor:V3=[45,32,27];
  const sampleAnchor=(array:number[],hit:Hit):V3=>{
    const q:V3=[0,0,0];
    for(let i=0;i<3;i++){const v=at(array,hit.ids[i]);for(let k=0;k<3;k++)q[k]+=v[k]*hit.weights[i];}
    return q;
  };
  // Short tapered ribbons with two crossed sections. The entire strand
  // follows the same barycentric root displacement, so it cannot lag the
  // upper lid, detach from the chin or shrink with an interpolated morph.
  const stroke=(out:Brows,hit:Hit,normal:V3,direction:V3,length:number,width:number,lift:number,rgb:V3,seed:number)=>{
    const anchor=[fit.positions,fit.blink,fit.smile,fit.open].map(a=>sampleAnchor(a,hit));
    const arrays=[out.positions,out.blink,out.smile,out.open];
    const tangent=unit(direction),across=unit(cross(normal,tangent));
    const axis=Math.hypot(...across)>.5?across:[1,0,0] as V3;
    const scaled=(q:V3):V3=>[q[0]*fit.frame.scale[0],q[1]*fit.frame.scale[1],q[2]*fit.frame.scale[2]];
    for(let crossSection=0;crossSection<2;crossSection++){
      const side=crossSection?normal:axis;
      grid(out,3,1,(row,col)=>{
        const t=row/3,w=width*(.12+.88*(1-t));
        const offset=scaled(add(add(mul(tangent,length*t),mul(normal,.006+lift*t*t)),mul(side,w*(col-.5))));
        for(let k=0;k<4;k++)arrays[k].push(...add(anchor[k],offset));
        color(out,rgb,(.80+.20*noise(seed))*(.84+.16*t));
      });
    }
  };
  let lashStrands=0,beardStrands=0;
  // The actual upper eyelid rim is identified by the strongest downward
  // blink deltas in this shared MakeHuman topology. The sequence runs from
  // inner to outer canthus, avoiding the lower lid and eyeball geometry.
  const lidPaths=[[2278,2275,2271,2265,2213,2214,3263,3261,3259,2230,2233],
    [67,64,60,54,2,1,1149,1147,1145,19,22]];
  for(const [side,ids] of lidPaths.entries()){
    const eye=asset.eyes[side],sign=Math.sign(eye.center[0]),count=female?30:22;
    if(ids.some(i=>i>=asset.positions.length/3||asset.blink[i*3+1]>=-.018||Math.sign(asset.positions[i*3])!==sign))throw Error("Invalid upper lid anchor topology");
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,f=t*(ids.length-1),k=Math.min(ids.length-2,Math.floor(f)),u=f-k;
      const a=ids[k],b=ids[k+1],q=add(mul(at(p,a),1-u),mul(at(p,b),u));
      const hit:Hit={ids:[a,b,b],weights:[1-u,u,0],position:q};
      const n=unit([.50*(q[0]-eye.center[0]),.02,Math.max(.08,q[2]-eye.center[2])]);
      const len=(female?.066:.042)*(.60+.40*Math.sin(Math.PI*t*.83))*(.84+.26*noise(i+side*71));
      stroke(lashes,hit,n,unit([sign*(.10+.47*t),.75,.39]),len,female?.006:.005,.013,lashColor,i+side*71);
      lashStrands++;
    }
  }
  const beardRegions={chin:0,cheek:0,sideburn:0,mustache:0};
  if(!female){
    // H030 portrait: close short beard with separated lip opening,
    // a small moustache, and tapering cheek/sideburn edges. These source
    // coordinates are calibrated only for this pilot, not a generic mask
    // applied blindly to other heroes. All roots ray-fit to the actual face.
    const spacing=.019;
    for(let row=0;row<59;row++)for(let col=0;col<67;col++){
      const seed=row*67+col,x=(col-33)*spacing+(noise(seed+1)-.5)*spacing*.8;
      const y=eyeY-1.14+row*spacing+(noise(seed+2)-.5)*spacing*.8,ax=Math.abs(x),dy=y-eyeY;
      const lower=-1.145+.62*Math.pow(ax/.58,2);
      let region:keyof typeof beardRegions|null=null,density=0;
      const upper=-.91+.64*Math.pow(ax/.58,1.35);
      if(ax<.55&&dy>lower&&dy<upper){
        region=ax<.28?"chin":"cheek";
        density=Math.min(1,(dy-lower)/.040,(upper-dy)/.045,(.55-ax)/.04);
      }
      // Leave both lips and oral corners clear; no beard on oral cavity.
      if(ax<.285&&dy>-.91&&dy<-.525){region=null;density=0;}
      if(ax>.34&&ax<.585&&dy>-.70&&dy<-.32-.12*(1-ax/.585)){
        region="cheek";density=Math.max(density,Math.min(1,(ax-.34)/.06,(.585-ax)/.035,(-.32-.12*(1-ax/.585)-dy)/.045));
      }
      if(ax>.49&&ax<.625&&dy>-.48&&dy<-.105){
        region="sideburn";density=Math.max(density,Math.min(1,(ax-.49)/.03,(.625-ax)/.035,(-.105-dy)/.04));
      }
      const mustacheCenter=-.484-.085*Math.pow(ax/.275,1.6);
      if(ax>.018&&ax<.276&&Math.abs(dy-mustacheCenter)<.039){
        region="mustache";density=Math.min(1,(.039-Math.abs(dy-mustacheCenter))/.014,(ax-.018)/.02,(.276-ax)/.03);
      }
      if(!region||noise(seed+3)>density*.97)continue;
      const hit=ray([x,y,center[2]-2],[0,0,1],true);
      if(!hit||hit.position[2]<1.00)continue;
      let normal=unit(cross(sub(at(p,hit.ids[1]),at(p,hit.ids[0])),sub(at(p,hit.ids[2]),at(p,hit.ids[0]))));
      if(normal[2]<0)normal=mul(normal,-1);
      const sign=x<0?-1:1,flow:V3=region==="mustache"?[sign*.85,-.54,.06]:[sign*(.13+.25*noise(seed+8)),-1,.10];
      const tangent=unit(sub(flow,mul(normal,dot(flow,normal))));
      const len=(region==="mustache"?.036:.041)*(.70+.55*noise(seed+9));
      stroke(beard,hit,normal,tangent,len,.016+.006*noise(seed+10),.011,beardColor,seed);
      beardRegions[region]++;beardStrands++;
    }
  }
  const travel=(surface:Brows,target:number[])=>{
    let max=0;for(let i=0;i<target.length;i+=3)max=Math.max(max,Math.hypot(...sub(at(target,i/3),at(surface.positions,i/3))));
    return max;
  };
  const report:HqGroomReport={style,hairVertices:hair.positions.length/3,hairTriangles:hair.indices.length/3,hairLocks,scalpSamples:(latitude+1)*azimuth,scalpHits,browVertices:brows.positions.length/3,browStrands,browAnchors,hairColor:rgb,browColor,lashStrands,lashVertices:lashes.positions.length/3,lashBlinkTravel:travel(lashes,lashes.blink),
    beardStrands,beardVertices:beard.positions.length/3,beardJawTravel:travel(beard,beard.open),beardRegions};
  return {hair,brows,lashes,beard,report};
}
