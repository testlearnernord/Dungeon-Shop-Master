import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
type V3=readonly [number,number,number];
export type HqBatchStyle="warrior-braids"|"short-swept"|"youthful-dark-curls"|"tied-dark-tendrils"|"bald-full-beard"|"rugged-tied-back";
type Profile=Readonly<{body:HqHeroBody;skin:V3;iris:V3;hair:V3;brow:V3;style:HqBatchStyle;
  shape:readonly [number,number,number,number,number,number];browHeight:number;browArc:number;beard:"none"|"full"|"short";hoops:boolean;rest:readonly [number,number]}>;
/** Individual art direction from atlas cb6c851f. Shape coefficients are
 * cheek width, cheek projection, jaw width, chin projection, nose bridge
 * projection and nose width; not inferred from complexion or age. */
export const HQ_BATCH_ONE={
  27:{body:"female",skin:[181,119,83],iris:[100,72,48],hair:[65,37,26],brow:[49,29,23],style:"warrior-braids",shape:[.16,.045,.12,.038,.015,.06],browHeight:.19,browArc:.035,beard:"none",hoops:true,rest:[.12,.025]},
  33:{body:"female",skin:[222,170,135],iris:[99,91,67],hair:[100,64,43],brow:[67,43,30],style:"short-swept",shape:[.09,-.014,.21,.065,.028,-.05],browHeight:.17,browArc:.023,beard:"none",hoops:true,rest:[.18,.018]},
  43:{body:"male",skin:[193,139,99],iris:[89,61,39],hair:[35,24,21],brow:[31,23,20],style:"youthful-dark-curls",shape:[-.12,-.032,-.18,.016,.075,-.12],browHeight:.205,browArc:.072,beard:"none",hoops:false,rest:[.04,.032]},
  49:{body:"female",skin:[213,162,130],iris:[87,68,54],hair:[43,28,25],brow:[37,25,23],style:"tied-dark-tendrils",shape:[-.16,-.042,-.18,.054,.04,-.10],browHeight:.165,browArc:.042,beard:"none",hoops:false,rest:[.17,-.008]},
  52:{body:"male",skin:[112,74,54],iris:[74,45,33],hair:[31,21,19],brow:[30,20,18],style:"bald-full-beard",shape:[.18,.058,.24,.065,-.015,.15],browHeight:.155,browArc:.018,beard:"full",hoops:false,rest:[.22,.006]},
  57:{body:"male",skin:[180,122,89],iris:[89,65,41],hair:[68,40,28],brow:[52,32,24],style:"rugged-tied-back",shape:[-.075,.026,.13,.06,.045,-.06],browHeight:.17,browArc:.025,beard:"short",hoops:false,rest:[.17,-.012]},
} as const satisfies Readonly<Record<number,Profile>>;
export type HqBatchOnePortrait=keyof typeof HQ_BATCH_ONE;
export function hqBatchOneProfile(portrait:number):Profile|undefined{
  return (HQ_BATCH_ONE as Readonly<Partial<Record<number,Profile>>>)[portrait];
}
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const band=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*(1-smooth(c,d,x));
/** Compact source-space fields below the eyelid envelope, away from
 * mouth seam and collar. The exact same map is applied to neutral,
 * inherited morphs, oral parts and facial anchors. */
export function hqBatchIdentityOffset(v:V3,eye:V3,profile:Profile):V3{
  const [x,y,z]=v,dy=y-eye[1],dz=z-eye[2],ax=Math.abs(x);
  const female=profile.body==="female",mouth=female?-.63:-.73;
  const cheek=band(dy,-.58,-.40,-.22,-.13)*band(ax,.23,.38,.55,.79)*smooth(-.1,.20,dz);
  const jaw=band(dy,mouth-.49,mouth-.30,mouth-.10,mouth+.15)*smooth(.28,.48,ax)*smooth(-.50,.06,dz);
  const chin=band(dy,mouth-.50,mouth-.37,mouth-.25,mouth-.14)*(1-smooth(.11,.35,ax))*smooth(-.1,.18,dz);
  const nose=band(dy,-.45,-.35,-.18,-.09)*(1-smooth(.12,.29,ax))*smooth(.08,.27,dz);
  const bridge=band(dy,-.34,-.24,-.14,-.07)*(1-smooth(.065,.19,ax))*smooth(.10,.30,dz);
  const collar=smooth(female?5.65:7.25,female?5.84:7.44,y);
  const [cw,cp,jw,cd,nb,nw]=profile.shape;
  return [collar*x*(cw*cheek+jw*jaw+nw*nose),0,collar*(cp*cheek+cd*chin+nb*bridge)];
}
