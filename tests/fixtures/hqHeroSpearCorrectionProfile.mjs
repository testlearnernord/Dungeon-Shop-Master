/** Review-only correction-space filter. Local wrist rotations are represented
 * by their shortest rotation vectors (axis times angle, radians).
 * A convex average stays inside the 60-degree correction ball. The two
 * directional slew passes and their midpoint bound adjacent vector changes.
 * Linear interpolation in this ball is deterministic for arbitrary seeks.
 * This is a geometric rate limit, not a claim about a comfortable human wrist. */
export const SPEAR_PROFILE_STEPS=60;
export const SPEAR_CORRECTION_LIMIT=Math.PI/3;
export const SPEAR_STEP_LIMIT=Math.PI/18; // 10 degrees per 1/60 clip phase
const norm=v=>Math.hypot(...v);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const finite=v=>Array.isArray(v)&&v.every(Number.isFinite);
function toVector(q){
  if(!finite(q)||q.length!==4||Math.abs(norm(q)-1)>1e-4)throw Error("Invalid wrist correction quaternion");
  const sign=q[3]<0?-1:1;
  const xyz=q.slice(0,3).map(v=>v*sign),length=norm(xyz);
  if(length<1e-10)return [0,0,0];
  const angle=2*Math.atan2(length,Math.max(0,q[3]*sign));
  if(angle>SPEAR_CORRECTION_LIMIT+1e-5)throw Error("Wrist correction exceeds source budget");
  return xyz.map(v=>v*Math.min(angle,SPEAR_CORRECTION_LIMIT)/length);
}
function toQuaternion(v){
  const length=norm(v);
  if(length<1e-10)return [0,0,0,1];
  return [...v.map(x=>x*Math.sin(length/2)/length),Math.cos(length/2)];
}
function slew(values){
  const result=[values[0].slice()];
  for(const v of values.slice(1)){
    const a=result.at(-1),distance=norm(v.map((x,i)=>x-a[i]));
    result.push(mix(a,v,distance>SPEAR_STEP_LIMIT?SPEAR_STEP_LIMIT/distance:1));
  }
  return result;
}
export function buildSpearCorrectionProfile(samples){
  if(!Array.isArray(samples)||samples.length!==SPEAR_PROFILE_STEPS+1)throw Error("Incomplete wrist sample inventory");
  const raw=samples.map(toVector);
  // Centered triangular filter reduces narrow discontinuities before the
  // bidirectional rate limiter. No frame history or forward-only lag.
  const filtered=raw.map((_,i)=>{
    const sum=[0,0,0];let total=0;
    for(let offset=-3;offset<=3;offset++){
      const weight=4-Math.abs(offset),v=raw[Math.max(0,Math.min(raw.length-1,i+offset))];
      for(let j=0;j<3;j++)sum[j]+=weight*v[j];
      total+=weight;
    }
    return sum.map(x=>x/total);
  });
  const forward=slew(filtered),backward=slew([...filtered].reverse()).reverse();
  return forward.map((v,i)=>mix(v,backward[i],.5));
}
export function sampleSpearCorrectionProfile(profile,fraction){
  if(profile.length!==SPEAR_PROFILE_STEPS+1||!Number.isFinite(fraction)||fraction<0||fraction>1)
    throw Error("Invalid wrist profile sample");
  const phase=fraction*SPEAR_PROFILE_STEPS,index=Math.min(SPEAR_PROFILE_STEPS-1,Math.floor(phase));
  return toQuaternion(mix(profile[index],profile[index+1],phase-index));
}
