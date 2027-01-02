import {hqBatchOneProfile,type HqBatchStyle} from "./hqHeroPortraitBatchOne.ts";
import type {HqAnatomicalAsset,fitHqAnatomicalHead} from "./hqHeroAnatomicalHead.ts";
import {buildHqPortraitHeadwear,type HqHeadwearReport} from "./hqHeroAnatomicalHeadwear.ts";
import {trimHqCoveredHair,type HqCoveredHairReport} from "./hqHeroAnatomicalHairOcclusion.ts";

type V3=[number,number,number];
type Fit=ReturnType<typeof fitHqAnatomicalHead>;
type Surface={positions:number[];indices:number[];colors:number[]};
type Brows=Surface&{blink:number[];smile:number[];open:number[];emotions:number[][]};
type Hit={ids:V3;weights:V3;position:V3};
export interface HqGroomReport {
  readonly style:"auburn-side-wave"|"asymmetric-dark-sidecut"|"short-dark-curls"|"long-golden-waves"|HqBatchStyle;
  readonly hairVertices:number;readonly hairTriangles:number;readonly hairLocks:number;
  readonly braidCount:number;readonly braidBandCount:number;readonly tiedBundle:boolean;readonly headwear:string|null;readonly headwearVertices:number;readonly headwearShape:HqHeadwearReport|null;readonly coveredHair:HqCoveredHairReport|null;
  readonly scalpSamples:number;readonly scalpHits:number;readonly browVertices:number;
  readonly browStrands:number;readonly browAnchors:number;
  readonly hairColor:V3;readonly browColor:V3;
  readonly lashStrands:number;readonly lashVertices:number;readonly lashBlinkTravel:number;
  readonly beardStrands:number;readonly beardVertices:number;readonly beardJawTravel:number;
  readonly beardRegions:{chin:number;cheek:number;sideburn:number;mustache:number};
  readonly beardProtectedVertices:number;readonly beardMaxDiameter:number;
  readonly beardShadowVertices:number;readonly beardMaxShadow:number;
  readonly portraitGroom:{readonly longLocks:number;readonly faceIntrusions:number;readonly hairLowestY:number;readonly hairHighestY:number;readonly beardMeanLength:number;readonly beardMaxLength:number;readonly browMeanLength:number;readonly mustacheMeanLength:number;readonly mustacheColor:V3;readonly coilHeavySide:number;readonly coilCroppedSide:number;readonly clippedFollicles:number;readonly browSlitSkipped:number;readonly earringCount:number;readonly earringVertices:number;readonly earringAnchorGap:number};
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
type BeardRegion="chin"|"cheek"|"sideburn"|"mustache";
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const band=(v:number,lo:number,hi:number,w:number)=>smooth((v-lo)/w)*smooth((hi-v)/w);
const noseFloor=(ax:number)=>-.548-.017*(1-smooth((ax-.10)/.12));
/** H030-only exclusion, shared by roots, all swept tube vertices and
 * the underlying pigment. Source Y is relative to the eye center. */
export function hqBeardProtected(x:number,dy:number,z:number){
  const ax=Math.abs(x);
  if(ax<.30&&dy>=noseFloor(ax))return true;
  if(ax<.30&&dy>-.925&&dy<-.608)return true;
  // High forward-facing nasal protrusion, including the alar region.
  return ax<.30&&dy>-.608&&z>=1.665;
}
export function hqShortBeardZone(x:number,dy:number,z:number):{region:BeardRegion;density:number}|null{
  const ax=Math.abs(x);if(z<1.01||hqBeardProtected(x,dy,z))return null;
  let region:BeardRegion="chin",density=0;
  const take=(name:BeardRegion,d:number)=>{if(d>density){region=name;density=d;}};
  const low=-1.145+.50*(ax/.62)**2,high=-.925+.51*(ax/.62)**1.5;
  take(ax<.30?"chin":"cheek",band(ax,-.08,.61,.07)*band(dy,low,high,.05));
  if(ax>.31)take("cheek",band(ax,.31,.63,.055)*band(dy,-.88,-.39-.10*(1-ax/.63),.055));
  take("sideburn",band(ax,.535,.665,.035)*band(dy,-.54,-.14,.055));
  if(ax<.32&&dy>-.925&&dy<-.60)density=0;
  const mid=-.563-.028*(ax/.265)**1.6;
  const upper=Math.min(noseFloor(ax),mid+.024),lower=Math.max(-.608,mid-.028);
  if(ax>.035&&ax<.265&&dy>lower&&dy<upper&&z<1.665)
    take("mustache",band(ax,.035,.265,.035)*band(dy,lower,upper,.012));
  return density>0?{region,density}:null;
}
/** H042 portrait: stronger chin and moustache, faded cheek growth. The
 * shared exclusion remains authoritative for every swept point. */
export function hqGoldenBeardZone(x:number,dy:number,z:number){
  const zone=hqShortBeardZone(x,dy,z);
  if(!zone)return null;
  const ax=Math.abs(x);
  const weight=zone.region==="chin"?1.20:zone.region==="mustache"?2.2:zone.region==="sideburn"?.76:.34+.42*smooth((ax-.38)/.23);
  return {...zone,density:clamp(zone.density*weight,0,1)};
}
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
export function buildHqAnatomicalGroom(asset:HqAnatomicalAsset,fit:Fit,emotionTargets:readonly number[][]=[],
  override?:ReturnType<typeof hqBatchOneProfile>&{readonly beardThickness?:number}){
  const batch=override??hqBatchOneProfile(asset.portrait);
  const bald=batch?.style==="bald-full-beard",braided=batch?.style==="warrior-braids"||batch?.family==="braid",tied=batch?.style==="tied-dark-tendrils"||batch?.style==="rugged-tied-back";
  const female=asset.body==="female",coiled=asset.portrait===37,sidecut=!!batch?.side,asymmetric=coiled||sidecut,contrast=asset.portrait===41,style=batch?.style??(coiled?"asymmetric-dark-sidecut":female?"auburn-side-wave":contrast?"long-golden-waves":"short-dark-curls");
  const rgb:V3=batch?[...batch.hair]:coiled?[39,25,23]:female?[143,57,25]:contrast?[190,145,82]:[36,25,22],browColor:V3=batch?[...batch.brow]:coiled?[34,23,20]:female?[99,44,25]:contrast?[105,70,37]:[35,23,19];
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
  const emotionalArrays=()=>emotionTargets.map(()=>[] as number[]);
  const hair=empty(),jewelry=empty(),brows:Brows={...empty(),blink:[],smile:[],open:[],emotions:emotionalArrays()};
  let braidCount=0,braidBandCount=0,tiedBundle=false;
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
    if(batch){
      if(sidecut)return 1.06+.34*side+.59*back+.18*heavySide(theta)*side;
      if(braided)return 1.10+.44*side+.68*back;
      if(tied)return 1.10+.42*side+.73*back;
      if(batch.style==="short-swept")return 1.06+.34*side+.55*back+.08*Math.sin(theta);
      return 1.14+.32*side+.60*back;
    }
    return coiled?1.06+.34*side+.66*back+.12*heavySide(theta)*side:female?1.12+.62*side+.99*back+.09*Math.sin(theta):contrast?1.09+.47*side+.82*back+.055*Math.sin(theta*3)-.09*Math.exp(-Math.pow(Math.sin(theta-.13)/.16,2))*front:1.13+.39*side+.69*back;
  };
  // H038's screenshot showed the curls on the opposite side to the portrait.
  // In the Lab front view, the negative-X side must carry the long coils.
  const heavySide=(theta:number)=>smooth((.25+(batch?.side??-1)*Math.sin(theta))/.85);
  let coilHeavySide=0,coilCroppedSide=0;
  let hairLowestY=Infinity,hairHighestY=-Infinity,longLocks=0,faceIntrusions=0;
  const coveredSource:V3[]=[];
  const put=(q:V3,shade:number)=>{if(batch?.cover)coveredSource.push(q.slice() as V3);if(q[1]<eyeY+.09&&q[1]>eyeY-1.10&&Math.abs(q[0])<.42&&q[2]>1.12)faceIntrusions++;hair.positions.push(...fit.mapSource(q));color(hair,rgb,shade);hairLowestY=Math.min(hairLowestY,q[1]);hairHighestY=Math.max(hairHighestY,q[1]);};
  const surface=(theta:number,phi:number)=>{
    const hit=scalpPoint(theta,phi);
    if(!hit)throw Error("Unfitted anatomical groom scalp sample");
    return hit;
  };
  // Thin, fully fitted dark root layer. The silhouette comes from separate
  // overlapping locks; this layer only prevents glimpses of bare scalp.
  const rootRows=coiled?44:contrast?32:22,rootCols=coiled?128:contrast?96:64;
  if(!bald)grid(hair,rootRows,rootCols,(j,i)=>{
    const theta=i/rootCols*Math.PI*2,t=j/rootRows,volume=asymmetric?heavySide(theta):0;
    // The clipped temple is not a uniformly dark helmet. Feather its
    // hairline into skin, vary follicle coverage, and hug the fitted scalp.
    const edge=hairline(theta)+(asymmetric?.012*(1-volume)*Math.sin(theta*23):0);
    const phi=mix(.003,edge,t),s=surface(theta,phi);
    const fade=asymmetric?(1-volume)*smooth((t-.72)/.28):0;
    put(add(s.p,mul(s.n,asymmetric?.005+.014*volume+.003*(1-fade):contrast?.018+.012*smooth((1-t)*5):.032)),coiled?.69+.20*noise(j*rootCols+i%rootCols):female?.65:contrast?.60:.72);
    if(asymmetric){
      const blend=(1-volume)*(.15+.80*fade+.09*noise(j*rootCols+i%rootCols));
      for(let k=0;k<3;k++){
        const at=hair.colors.length-4+k,skin=Math.pow(asset.skin[k]/255,2.2)*.955;
        hair.colors[at]=mix(hair.colors[at],skin,clamp(blend,0,.98));
      }
    }
  },true);
  // Subtle individual short follicles provide real texture on the shaved
  // side. Taper at the hairline, keep them under the long-coil envelope,
  // and use the same head-bound groom lifetime as the other locks.
  let clippedFollicles=0;
  if(coiled)for(let row=0;row<12;row++)for(let col=0;col<36;col++){
    const seed=row*36+col,theta=.19+(col+.25+.5*noise(seed+812))/36*(Math.PI-.38);
    const volume=heavySide(theta);
    if(volume>.24)continue;
    const t=.37+.59*(row+.2+.5*noise(seed+701))/12;
    const phi=hairline(theta)*t,s=surface(theta,phi);
    const tangent=unit(cross([0,1,0],s.n)),down=unit(cross(s.n,tangent));
    const root=add(s.p,mul(s.n,.009)),w=.004+.002*noise(seed+94),h=(.014+.010*noise(seed+12))*(1-.55*smooth((t-.78)/.22));
    const tip=add(add(root,mul(down,-h)),mul(s.n,.006));
    const base=hair.positions.length/3,shade=.76+.23*noise(seed+231);
    put(add(root,mul(tangent,-w)),shade);put(add(root,mul(tangent,w)),shade);put(tip,shade*.9);
    hair.indices.push(base,base+2,base+1);
    clippedFollicles++;
  }
  let hairLocks=0;
  if(batch&&batch.style!=="youthful-dark-curls"&&batch.family!=="curl"&&batch.family!=="sidecut"){
    // Each new silhouette has its own authored path family. The roots
    // are sampled from actual scalp triangles; the longer free lengths
    // remain deliberately outside the facial envelope.
    if(!bald){
      for(let layer=0;layer<3;layer++){
        const count=[18,18,14][layer];
        for(let i=0;i<count;i++){
          const id=800+layer*31+i,thetaEnd=(i+.5*(layer%2))/count*2*Math.PI;
          const front=Math.max(0,Math.cos(thetaEnd)),rear=Math.max(0,-Math.cos(thetaEnd));
          const start=[.12,.42,.76][layer]+.05*noise(id),end=hairline(thetaEnd)+.05*(1-front);
          const width=2*Math.PI/count*(.70+.14*noise(id+3));
          const sweep=braided?.20:tied?.44:batch.family==="wave"?.43:.62;
          grid(hair,18,7,(row,col)=>{
            const t=row/18,u=col/7*2-1;
            const theta=thetaEnd-sweep*(1-t)*(front+.25)+u*width*(.32+.68*Math.sin(Math.PI*(.1+.86*t)));
            const phi=mix(start,end,t),sample=surface(theta,phi);
            const lift=(.034+.025*layer+(braided?.065:tied?.085:.12)*Math.sin(Math.PI*t)+.06*(1-u*u)*Math.sin(Math.PI*t))*(sidecut?.12+.88*heavySide(theta):1);
            const q=add(sample.p,mul(sample.n,lift*(1-.2*rear)));
            put(q,.83+.14*Math.cos(u*8+id*.53)+.07*noise(id));
          },true);
          hairLocks++;
        }
      }
      // A tube along a smooth world-independent source curve. All vertices
      // use the fitted identity map and a tapered real cross section.
      const tube=(out:Surface,curve:(t:number)=>V3,width:(t:number)=>number,rows:number,cols:number,metal=false)=>{
        grid(out,rows,cols,(row,col)=>{
          const t=row/rows,a=col/cols*2*Math.PI,q=curve(t);
          const tangent=unit(sub(curve(Math.min(1,t+.006)),curve(Math.max(0,t-.006))));
          const ref:V3=Math.abs(tangent[2])>.94?[1,0,0]:[0,0,1];
          const n0=unit(cross(tangent,ref)),n1=unit(cross(tangent,n0)),r=width(t);
          const v=add(q,add(mul(n0,r*Math.cos(a)),mul(n1,r*Math.sin(a))));
          if(metal){out.positions.push(...fit.mapSource(v));color(out,[205,151,60],.90+.10*Math.cos(a));}
          else put(v,.88+.13*Math.cos(a)+.045*Math.sin(t*35));
        },true);
      };
      if(braided){
        // Two heavy three-strand braids, swept behind the temples and
        // down outside the jaw; two real metal cuffs per visible braid.
        for(const sign of (batch.side?[batch.side]:[-1,1])){
          // Covered braids emerge lower, below the scarf hem, rather than through its crown.
          const root=surface(sign*1.52,batch.cover?1.64:1.04).p;
          const path=(t:number):V3=>{
            const f=smooth(t);
            return [sign*(Math.abs(root[0])+.17*Math.sin(Math.PI*t)+.15*f),root[1]-1.60*(batch.length??1)*f,root[2]-.16*Math.sin(Math.PI*t)+.28*f];
          };
          for(let strand=0;strand<3;strand++){
            const curve=(t:number):V3=>{
              const q=path(t),a=t*2*Math.PI*5+strand*2*Math.PI/3,r=.075*(1-.40*smooth((t-.75)/.25));
              return [q[0]+r*Math.cos(a),q[1],q[2]+r*Math.sin(a)];
            };
            tube(hair,curve,t=>.065*(1-.62*smooth((t-.80)/.20)),48,7);
            hairLocks++;longLocks++;
          }
          braidCount++;
          for(const f of (batch.cover?[.68,.88]:[.56,.84])){
            tube(jewelry,t=>path(f+(t-.5)*.045),()=>.145*(1-.32*smooth((f-.65)/.35)),5,16,true);
            braidBandCount++;
          }
        }
      }
      if(batch.family==="wave"||batch.family==="updo"){
        const updo=batch.family==="updo",length=batch.length??.8;
        for(let i=0;i<24;i++){
          const theta=(i+.5)/24*2*Math.PI;if(Math.abs(theta-Math.PI)>2.10)continue;
          const root=surface(theta,Math.min(1.86,hairline(theta)-.12)).p;
          const sign=Math.sin(theta)<0?-1:1,phase=i*.83;
          const curve=(t:number):V3=>updo?[root[0]*Math.cos(t*1.9)+.13*Math.sin(phase+t*6),root[1]+.38*Math.sin(t*Math.PI)+.21*t,root[2]-.30*Math.sin(t*Math.PI)+.08*Math.cos(phase+t*6)]:[sign*(Math.max(.49,Math.abs(root[0]))+.09*Math.sin(t*5+phase)*Math.sin(Math.PI*t)+.10*t),root[1]-length*t,root[2]-.16*Math.sin(Math.PI*t)+.09*Math.sin(t*7+phase)*t];
          tube(hair,curve,t=>.055*(.28+.72*Math.sin(Math.PI*(.18+.82*t))),24,7);hairLocks++;longLocks++;
        }
      }
      if(tied){
        // The rear gathering is a separate swept bundle, not a helmet.
        // Side wisps remain outside the face/eye region. Hidden tie shape
        // is a conservative candidate, not claimed portrait evidence.
        const rear=surface(Math.PI,1.60).p;
        for(let i=0;i<12;i++){
          const a=i/12*Math.PI*2;
          const curve=(t:number):V3=>[rear[0]+.13*Math.cos(a)*(1-.55*t),rear[1]-.52*t+.08*Math.sin(a),rear[2]-.30*Math.sin(Math.PI*t*.8)-.10*t+.09*Math.sin(a)];
          tube(hair,curve,t=>.055*(1-.84*t),18,6);hairLocks++;longLocks++;
        }
        tiedBundle=true;
        for(const sign of [-1,1])for(let i=0;i<4;i++){
          const root=surface(sign*(1.02+i*.10),1.04+i*.06).p;
          const curve=(t:number):V3=>[sign*(Math.max(.49,Math.abs(root[0]))+.10*Math.sin(Math.PI*t)+.055*t),root[1]-(female?.67:.43)*t,root[2]+.12*Math.sin(Math.PI*t)-.08*t];
          tube(hair,curve,t=>.032*(1-.88*t),16,6);hairLocks++;
        }
      }
    }else{hairLowestY=top;hairHighestY=top;}
  }else if(contrast){
    // Individually sculpted, staggered golden waves. The front is swept
    // away from an off-centre part; the side and back locks continue beyond
    // the fitted scalp and hang beside the ear past the jaw toward the shoulders. Rear locks follow one flow rather than opening a false rear part.
    // The thin root layer is never the visible terminal silhouette.
    for(let layer=0;layer<3;layer++){
      const count=[22,20,16][layer];
      for(let i=0;i<count;i++){
        const id=300+layer*31+i,thetaEnd=(i+.5*(layer%2))/count*2*Math.PI;
        const front=Math.max(0,Math.cos(thetaEnd)),rear=Math.max(0,-Math.cos(thetaEnd)),side=Math.abs(Math.sin(thetaEnd));
        const sign=Math.sin(thetaEnd-.13)>=0?1:-1;
        const start=[.12,.40,.73][layer]+.05*noise(id);
        const end=hairline(thetaEnd)+(.09+.08*noise(id+80))*(1-front)+.10*rear;
        const sweep=(.44+.15*noise(id+2))*(1-layer*.15);
        const width=2*Math.PI/count*(.70+.14*noise(id+3));
        const hang=smooth((1-front)/.65)*(.63+.45*side+.52*rear)*(.88+.20*noise(id+13));
        if(hang>.38)longLocks++;
        grid(hair,24,8,(row,col)=>{
          const t=row/24,u=col/8*2-1;
          const scalpT=Math.min(1,t/.58),tail=Math.max(0,(t-.58)/.42);
          const spread=(.33+.67*Math.sin(Math.PI*(.09+.83*scalpT)))*(1-.80*Math.pow(tail,2.2));
          const theta=thetaEnd-sign*sweep*(1-scalpT)*front-.20*sweep*(1-scalpT)*(1-front)+.07*Math.sin(scalpT*Math.PI*2+id*.43)*Math.sin(scalpT*Math.PI)+u*width*spread;
          const phi=mix(start,end,scalpT)+.017*Math.sin(u*Math.PI)*Math.sin(scalpT*Math.PI);
          const s=surface(theta,phi);
          const ridge=.07*Math.pow(Math.max(0,1-u*u),1.6)*Math.sin(Math.PI*(.05+.85*scalpT));
          const lift=.034+.025*layer+(.075+.035*noise(id+4))*Math.sin(Math.PI*scalpT)+ridge+.07*smooth(scalpT);
          const q=add(s.p,mul(s.n,lift*(1-.35*rear)));
          // Hanging waves move outward before descending; the tip tapers
          // to a rounded end rather than an abrupt horizontal cutoff.
          q[0]+=sign*hang*(.16*tail+.065*Math.sin(tail*Math.PI*2));
          q[1]-=hang*smooth(tail);
          q[2]-=rear*hang*.12*tail;
          const grain=.90+.11*Math.cos(u*11+id*.8)+.06*Math.cos(t*15+u*6)+.07*noise(id+5);
          put(q,grain*(.77+.23*Math.sin(Math.PI*(.12+.78*t))));
        },true);
        hairLocks++;
      }
    }
  }else if(female&&!coiled){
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
          const endLift=(contrast?.40:1)*(.045+.08*side+.09*rear)*Math.pow(t,3);
          const lift=.034+.035*layer+(.075+.035*noise(id+4))*Math.sin(Math.PI*t)+endLift
            +.07*Math.pow(Math.max(0,1-u*u),1.6)*Math.sin(Math.PI*(.04+.92*t));
          const q=add(s.p,mul(s.n,lift*(contrast?.62:1)));
          // Tips flare slightly away from the head, not through the ear.
          q[1]-=(contrast?.018:.09)*Math.pow(t,5)*(side+rear);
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
      const count=(coiled?[7,12,18,24,28,32,36]:[5,10,16,22,26,30,32])[ring];
      for(let i=0;i<count;i++){
        const id=ring*37+i,theta=(i+(ring%2)*.5)/count*2*Math.PI+.08*(noise(id)-.5);
        const volume=asymmetric?heavySide(theta):smooth((Math.sin(theta)+.25)/.85);
        if(asymmetric&&ring>=2&&volume<.22)continue;
        if(asymmetric&&ring>=4&&volume<.52)continue;
        const phi=.08+(hairline(theta)-.12)*(ring+.40)/7+(asymmetric?.20*volume*ring/6:0);
        const s=surface(theta,phi),axis=Math.abs(s.n[1])>.93?[1,0,0] as V3:[0,1,0] as V3;
        const t0=unit(cross(axis,s.n)),t1=unit(cross(s.n,t0));
        const phase=noise(id+8)*2*Math.PI,rad=(asymmetric?.073+.028*volume:batch?.078*(batch.length??1):.054)+(coiled?.033:.023)*noise(id+9),tube=(coiled?.044+.012*volume:batch?.052:.043)+.014*noise(id+12);
        const curve=(t:number)=>{
          const a=phase+t*Math.PI*(coiled?2.45:batch?2.15:1.72),rr=rad*(.74+.26*Math.sin(Math.PI*t));
          const q=add(add(s.p,mul(s.n,(coiled?.036+.025*volume:.037)+(coiled?.095+.15*volume:.10)*Math.sin(Math.PI*t)+.014*t)),add(mul(t0,rr*Math.cos(a)),mul(t1,rr*Math.sin(a))));
          if(asymmetric&&ring>=4&&volume>.52){q[0]+=(batch?.side??-1)*.032*volume*Math.sin(Math.PI*t);q[1]-=.18*(batch?.length??1)*volume*smooth(t)*ring/6;}
          return q;
        };
        grid(hair,11,6,(row,col)=>{
          const t=row/11,a=col/6*2*Math.PI,q=curve(t),tangent=unit(sub(curve(Math.min(1,t+.015)),curve(Math.max(0,t-.015))));
          const n0=unit(cross(tangent,s.n)),n1=unit(cross(tangent,n0));
          const w=tube*(.16+.84*Math.pow(Math.sin(Math.PI*t),.55));
          put(add(q,add(mul(n0,w*Math.cos(a)),mul(n1,w*.82*Math.sin(a)))),.83+.18*Math.sin(a+.8)+.12*noise(id+5));
        });
        hairLocks++;
        if(asymmetric){if(heavySide(theta)>.5)coilHeavySide++;else coilCroppedSide++;}
      }
    }
  }
  // Independent fabric mesh: use actual fitted fabric as the hair clearance authority.
  // Lower edges deliberately stay above the fitted collar; a shoulder mantle
  // would need a separate body-skinned asset and remains outside this pass.
  const bottom=Math.min(...p.filter((_,i)=>i%3===1));
  const headwear=batch?.cover&&batch.cloth?buildHqPortraitHeadwear(asset.portrait,batch.cover,batch.cloth,
    {eyeY,top,bottom,center,radii,loZ,hiZ},fit.mapSource,surface):null;
  const headwearVertices=headwear?.report.vertices??0;
  // Hair and fabric are both rigid head-bound meshes. Validate in fitted
  // bind space, using a conservative source-scale clearance; no runtime cost.
  const coveredHair=headwear?trimHqCoveredHair(asset.portrait,hair,coveredSource,headwear,
    {eyeY,top,bottom,center,radii,hiZ},Math.min(...fit.frame.scale)*.012):null;
  // Individually tapered eyebrow strokes. Every vertex is anchored by a
  // true triangle hit and barycentric coordinates, so blink/smile/open
  // transfer the same local expression deltas from the fitted head.
  let browStrands=0,browAnchors=0,browLengthSum=0,browSlitSkipped=0;
  const browPoint=(x:number,y:number):Hit|null=>ray([x,y,center[2]-2],[0,0,1]);
  const browVertex=(hit:Hit,offset:number,shade:number)=>{
    const sample=(a:number[])=>{
      const q:V3=[0,0,0];
      for(let i=0;i<3;i++){const v=at(a,hit.ids[i]);for(let k=0;k<3;k++)q[k]+=v[k]*hit.weights[i];}
      q[2]+=offset*fit.frame.scale[2];return q;
    };
    brows.positions.push(...sample(fit.positions));brows.blink.push(...sample(fit.blink));brows.smile.push(...sample(fit.smile));brows.open.push(...sample(fit.open));
    for(let i=0;i<emotionTargets.length;i++)brows.emotions[i].push(...sample(emotionTargets[i]));
    color(brows,browColor,shade);browAnchors++;
  };
  for(const eye of asset.eyes){
    const sign=Math.sign(eye.center[0]),count=coiled?52:female?43:contrast?62:53;
    for(let i=0;i<count;i++){
      const t=i/(count-1),id=i+sign*100,inner=eye.center[0]-sign*.205;
      const x=inner+sign*(female?.44:.46)*t;
      const arc=Math.sin(t*Math.PI)*(batch?.browArc??(coiled?.045:female?.075:contrast?.065:.045)),y=eye.center[1]+(batch?.browHeight??(coiled?.158:female?.225:contrast?.185:.205))+arc+(coiled?.045*t:-(contrast?.095:.025)*t)+(contrast?.035*(1-t):0);
      const length=(female?.075:contrast?.078:.092)*(.62+.38*Math.sin(t*Math.PI))*(.85+.30*noise(id+1));
      const rootY=y+(noise(id+2)-.5)*(female?.025:.043),rootX=x;
      // A real one-sided interruption of swept brow hairs, not a painted line.
      if(coiled&&sign>0&&t>=.60&&t<=.81){browSlitSkipped++;continue;}
      const vertices:{hit:Hit;offset:number;shade:number}[]=[];
      for(let row=0;row<=4;row++){
        const v=row/4,cx=rootX+sign*length*(.23+.72*t)*v,cy=rootY+length*(1-.65*t)*v-.017*v*v*t;
        const width=(female?.009:contrast?.012:.011)*(.15+.85*(1-v));
        for(const side of [-1,1]){
          const hit=browPoint(cx+side*width*.5,cy);
          if(hit)vertices.push({hit,offset:.009+.006*Math.sin(Math.PI*v),shade:.86+.20*noise(id+4)});
        }
      }
      if(vertices.length!==10)continue;
      const base=brows.positions.length/3;
      for(const v of vertices)browVertex(v.hit,v.offset,v.shade);
      for(let j=0;j<4;j++){const a=base+j*2;brows.indices.push(a,a+1,a+2,a+1,a+3,a+2);}
      browStrands++;browLengthSum+=length;
    }
  }
  // Preserve the approved hair/brow geometry. Add separate private facial
  // detail meshes with the same fitted head anchors and expression targets.
  const lashes:Brows={...empty(),blink:[],smile:[],open:[],emotions:emotionalArrays()},beard:Brows={...empty(),blink:[],smile:[],open:[],emotions:emotionalArrays()};
  const lashColor:V3=coiled?[32,22,20]:female?[61,37,29]:contrast?[104,74,43]:[38,26,22],beardColor:V3=batch?[...batch.hair]:contrast?[128,88,49]:[45,32,27];
  const sampleAnchor=(array:number[],hit:Hit):V3=>{
    const q:V3=[0,0,0];
    for(let i=0;i<3;i++){const v=at(array,hit.ids[i]);for(let k=0;k<3;k++)q[k]+=v[k]*hit.weights[i];}
    return q;
  };
  // Short tapered ribbons with two crossed sections. The entire strand
  // follows the same barycentric root displacement, so it cannot lag the
  // upper lid, detach from the chin or shrink with an interpolated morph.
  const stroke=(out:Brows,hit:Hit,normal:V3,direction:V3,length:number,width:number,lift:number,rgb:V3,seed:number)=>{
    const anchor=[fit.positions,fit.blink,fit.smile,fit.open,...emotionTargets].map(a=>sampleAnchor(a,hit));
    const arrays=[out.positions,out.blink,out.smile,out.open,...out.emotions];
    const tangent=unit(direction),across=unit(cross(normal,tangent));
    const axis=Math.hypot(...across)>.5?across:[1,0,0] as V3;
    const scaled=(q:V3):V3=>[q[0]*fit.frame.scale[0],q[1]*fit.frame.scale[1],q[2]*fit.frame.scale[2]];
    for(let crossSection=0;crossSection<2;crossSection++){
      const side=crossSection?normal:axis;
      grid(out,3,1,(row,col)=>{
        const t=row/3,w=width*(.12+.88*(1-t));
        const offset=scaled(add(add(mul(tangent,length*t),mul(normal,.006+lift*t*t)),mul(side,w*(col-.5))));
        for(let k=0;k<arrays.length;k++)arrays[k].push(...add(anchor[k],offset));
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
  const beardShadow=fit.colors.slice();
  let beardProtectedVertices=0,beardMaxDiameter=0,beardShadowVertices=0,beardMaxShadow=0,beardLengthSum=0,beardMaxLength=0,mustacheLengthSum=0;
  const mustacheColor:V3=contrast?[186,138,76]:beardColor;
  if(!female&&batch?.beard!=="none"){
    // Replace wide crossed cards by short tapered four-sided curved tubes.
    // Every vertex shares the actual root's expression displacement.
    // Reject the whole strand if any swept point crosses the protected
    // nose/lip zones. No changes to the previously approved lash strokes.
    const scale=fit.frame.scale,beardZone=contrast?hqGoldenBeardZone:hqShortBeardZone;
    const scaled=(q:V3):V3=>[q[0]*scale[0],q[1]*scale[1],q[2]*scale[2]];
    // Dedicated densely sampled moustache, without raising the entire
    // beard budget. The narrow nasal/lip exclusion still wins over density.
    for(const pass of (contrast?[0,1]:[0]))for(let row=0;row<(pass?12:65);row++)for(let col=0;col<(pass?73:75);col++){
      const spacing=pass?.008:.018;
      const seed=pass*10000+row*(pass?73:75)+col,x=(col-(pass?36:37))*spacing+(noise(seed+1)-.5)*spacing*.8;
      const dy=(pass?-.624:-1.16)+row*spacing+(noise(seed+2)-.5)*spacing*.8,y=eyeY+dy;
      if(!beardZone(x,dy,1.3))continue;
      const hit=ray([x,y,center[2]-2],[0,0,1],true);if(!hit)continue;
      const zone=beardZone(x,dy,hit.position[2]);
      if(!zone||(contrast&&(pass===1)!==(zone.region==="mustache"))||noise(seed+3)>zone.density*(contrast?(zone.region==="mustache"?.99:zone.region==="chin"?.95:.68):.75))continue;
      const region=zone.region;
      let normal=unit(cross(sub(at(p,hit.ids[1]),at(p,hit.ids[0])),sub(at(p,hit.ids[2]),at(p,hit.ids[0]))));
      if(normal[2]<0)normal=mul(normal,-1);
      if(normal[2]<.12)continue;
      const sign=x<0?-1:1,variation=noise(seed+8)-.5;
      const flow:V3=region==="mustache"?[sign*(contrast?.98+variation*.08:.95+variation*.12),contrast?-.06+variation*.08:-.20+variation*.12,0]:[sign*(.12+variation*.45),-1,0];
      const tangent=unit(sub(flow,mul(normal,dot(flow,normal))));
      const sideways=unit(cross(normal,tangent));
      const len=(batch?.beard==="full"?(region==="mustache"?.041:region==="chin"?.078:.054):contrast?(region==="mustache"?.055:region==="chin"?.066:region==="sideburn"?.037:.023):(region==="mustache"?.023:region==="chin"?.032:.026))*(.66+.60*noise(seed+9))*(region==="mustache"?(batch?.mustache??1):region==="chin"?(batch?.beardLength??1):1);
      const diameter=(.0032+.0020*noise(seed+10))*(.70+.30*zone.density)*(override?.beardThickness??1);
      const bend=(noise(seed+12)-.5)*.009;
      const offsets:V3[]=[];
      for(let j=0;j<=3;j++)for(let k=0;k<4;k++){
        const t=j/3,a=k*Math.PI/2,w=diameter*.5*(1-.94*t);
        const q=add(add(mul(tangent,len*t),mul(sideways,bend*t*t)),mul(normal,.0015+.006*t*t));
        offsets.push(add(q,add(mul(sideways,w*Math.cos(a)),mul(normal,w*Math.sin(a)))));
      }
      const points=offsets.map(q=>add(hit.position,q));
      if(points.some(q=>hqBeardProtected(q[0],q[1]-eyeY,q[2])||(region==="mustache"&&(q[1]-eyeY<-.608||q[1]-eyeY>=noseFloor(Math.abs(q[0]))||Math.abs(q[0])>.285))))continue;
      const anchors=[fit.positions,fit.blink,fit.smile,fit.open,...emotionTargets].map(a=>sampleAnchor(a,hit));
      const arrays=[beard.positions,beard.blink,beard.smile,beard.open,...beard.emotions],base=beard.positions.length/3;
      for(let j=0;j<offsets.length;j++){
        const offset=scaled(offsets[j]);
        for(let k=0;k<arrays.length;k++)arrays[k].push(...add(anchors[k],offset));
        // Muted natural brown-black rather than opaque black splinters.
        color(beard,region==="mustache"?mustacheColor:beardColor,(.86+.30*noise(seed+15))*(.84+.16*Math.floor(j/4)/3));
        if(hqBeardProtected(points[j][0],points[j][1]-eyeY,points[j][2]))beardProtectedVertices++;
      }
      for(let j=0;j<3;j++)for(let k=0;k<4;k++){
        const a=base+j*4+k,b=base+j*4+(k+1)%4;
        beard.indices.push(a,b,a+4,b,b+4,a+4);
      }
      beard.indices.push(base+12,base+14,base+13,base+12,base+15,base+14);
      beardMaxDiameter=Math.max(beardMaxDiameter,diameter);
      beardRegions[region]++;beardStrands++;beardLengthSum+=len;beardMaxLength=Math.max(beardMaxLength,len);if(region==="mustache")mustacheLengthSum+=len;
    }
    // A soft low-contrast stubble undertone on the same anatomical head,
    // not an additional floating decal. Restrict to actual front envelope,
    // leave protected nose, lips and interior pigment unchanged.
    for(let i=0;i<p.length/3;i++){
      const q=at(p,i),zone=beardZone(q[0],q[1]-eyeY,q[2]);
      if(!zone)continue;
      const hit=ray([q[0],q[1],center[2]-2],[0,0,1],true);
      if(!hit||Math.abs(hit.position[2]-q[2])>.015)continue;
      const amount=(contrast?(zone.region==="mustache"?.22:zone.region==="chin"?.24:zone.region==="sideburn"?.18:.12):(zone.region==="mustache"?.18:.26))*zone.density;
      if(amount<.005)continue;
      for(let k=0;k<3;k++)beardShadow[i*4+k]*=1-amount;
      beardShadowVertices++;beardMaxShadow=Math.max(beardMaxShadow,amount);
    }
  }
  // Head-bound gold hoops: source lobe positions are selected from the actual
  // licensed ear mesh, then mapped by the same identity fit as the face.
  let earringCount=0,earringAnchorGap=0;
  if(coiled||batch?.hoops)for(const sign of [-1,1]){
    const desired:V3=[sign*.72975,6.4292,.50185];
    let id=0,best=Infinity;for(let i=0;i<p.length/3;i++){const q=at(p,i),d=Math.hypot(...sub(q,desired));if(d<best){best=d;id=i;}}
    const anchor=at(p,id);earringAnchorGap=Math.max(earringAnchorGap,best);
    const radius=.106,minor=.015,center:V3=[anchor[0]+sign*.010,anchor[1]-radius,anchor[2]+.008];
    grid(jewelry,28,8,(row,col)=>{
      const a=row/28*2*Math.PI,b=col/8*2*Math.PI,r=radius+minor*Math.cos(b);
      const q:V3=[center[0]+.72*r*Math.sin(a),center[1]+r*Math.cos(a),center[2]+.32*r*Math.sin(a)*sign+minor*Math.sin(b)];
      jewelry.positions.push(...fit.mapSource(q));color(jewelry,[211,160,63],.92+.08*Math.cos(b));
    });earringCount++;
  }
  const travel=(surface:Brows,target:number[])=>{
    let max=0;for(let i=0;i<target.length;i+=3)max=Math.max(max,Math.hypot(...sub(at(target,i/3),at(surface.positions,i/3))));
    return max;
  };
  const report:HqGroomReport={style,braidCount,braidBandCount,tiedBundle,headwear:batch?.cover??null,headwearVertices,headwearShape:headwear?.report??null,coveredHair,hairVertices:hair.positions.length/3,hairTriangles:hair.indices.length/3,hairLocks,scalpSamples:(latitude+1)*azimuth,scalpHits,browVertices:brows.positions.length/3,browStrands,browAnchors,hairColor:rgb,browColor,lashStrands,lashVertices:lashes.positions.length/3,lashBlinkTravel:travel(lashes,lashes.blink),
    beardStrands,beardVertices:beard.positions.length/3,beardJawTravel:travel(beard,beard.open),beardRegions,beardProtectedVertices,beardMaxDiameter,beardShadowVertices,beardMaxShadow,portraitGroom:{longLocks,faceIntrusions,hairLowestY,hairHighestY,beardMeanLength:beardLengthSum/Math.max(1,beardStrands),beardMaxLength,browMeanLength:browLengthSum/Math.max(1,browStrands),mustacheMeanLength:mustacheLengthSum/Math.max(1,beardRegions.mustache),mustacheColor,coilHeavySide,coilCroppedSide,clippedFollicles,browSlitSkipped,earringCount,earringVertices:jewelry.positions.length/3,earringAnchorGap}};
  return {hair,headwear,brows,lashes,beard,jewelry,beardShadow,report};
}
