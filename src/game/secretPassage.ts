import {furnitureBoundsOverlap,type FurnitureBounds} from "./furnitureRegistry.ts";

/** Shared authored hinge/frame dimensions: visuals and placement cannot
 * disagree about the actual full-size portrait or its travel. */
export const SECRET_PORTRAIT={hingeX:-1.985,hingeZ:-12.02,
  centerX:1.135,width:2.18,frontDepth:.11,backDepth:-.0375,openAngle:-1.64} as const;
const P=SECRET_PORTRAIT;
// A small conservative allowance covers frame thickness, clearance, and
// the maximum displacement between neighbouring angular samples.
const PAD=.10;
const LANDING:FurnitureBounds={minX:-1.8,maxX:.1,minZ:-12.1,maxZ:-11.2};
export function secretPassagePlacementProblem(b:FurnitureBounds):string|null{
  const x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;
  const hx=(b.maxX-b.minX)/2,hz=(b.maxZ-b.minZ)/2;
  const u=P.width/2+PAD,v=(P.frontDepth-P.backDepth)/2+PAD;
  const centerZ=(P.frontDepth+P.backDepth)/2;
  for(let i=0;i<=41;i++){
    const angle=-P.openAngle*i/41,c=Math.cos(angle),s=Math.sin(angle);
    const dx=x-(P.hingeX+P.centerX*c-centerZ*s);
    const dz=z-(P.hingeZ+P.centerX*s+centerZ*c);
    const ac=Math.abs(c),as=Math.abs(s);
    // Separating axes for the axis-aligned furniture and oriented panel.
    // The padding exceeds the unsampled angular displacement of any point.
    if(Math.abs(dx)>hx+u*ac+v*as||Math.abs(dz)>hz+u*as+v*ac||
       Math.abs(dx*c+dz*s)>u+hx*ac+hz*as||
       Math.abs(-dx*s+dz*c)>v+hx*as+hz*ac)continue;
    return "Keep the secret portrait's entire swing clear.";
  }
  return furnitureBoundsOverlap(b,LANDING,.05)
    ?"Keep the secret staircase approach clear.":null;
}
