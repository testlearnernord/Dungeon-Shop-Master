import type {FurnitureBounds} from "./furnitureRegistry.ts";

/** Exact horizontal dimensions of the fixed portrait's frame. The visual
 * and placement rules share these values; the portrait remains architecture. */
export const SECRET_DOOR={
  hingeX:-1.985,hingeZ:-12.02,panelOffset:1.135,
  openAngle:-1.64,width:2.18,minZ:-.0375,maxZ:.11,
} as const;

// 82 intervals of .02 radians. A point on the outer edge moves less than
// .045m per interval; .035m padding covers the nearest sample plus small
// visual tolerances. The four separating axes test each oriented rectangle.
const {hingeX,hingeZ,panelOffset,openAngle,width,minZ,maxZ}=SECRET_DOOR;
const halfWidth=width/2+.035,halfDepth=(maxZ-minZ)/2+.035;
const offsetZ=(minZ+maxZ)/2;
const samples=Array.from({length:83},(_,i)=>{
  const angle=openAngle*i/82,c=Math.cos(angle),s=Math.sin(angle);
  return {c,s,x:hingeX+panelOffset*c+offsetZ*s,
    z:hingeZ-panelOffset*s+offsetZ*c};
});
export function secretDoorSweepTouches(b:FurnitureBounds):boolean{
  const x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;
  const hx=(b.maxX-b.minX)/2,hz=(b.maxZ-b.minZ)/2;
  return samples.some(({c,s,x:cx,z:cz})=>{
    const dx=x-cx,dz=z-cz,ac=Math.abs(c),as=Math.abs(s);
    return Math.abs(dx)<=hx+ac*halfWidth+as*halfDepth&&
      Math.abs(dz)<=hz+as*halfWidth+ac*halfDepth&&
      Math.abs(dx*c-dz*s)<=halfWidth+ac*hx+as*hz&&
      Math.abs(dx*s+dz*c)<=halfDepth+as*hx+ac*hz;
  });
}
