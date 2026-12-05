/** Preview-only roll height correction, never a gameplay or source-GLB mutation. */
export function liftAt(profile,fraction){
  const u=Math.max(0,Math.min(1,fraction))*(profile.length-1);
  const a=Math.floor(u),b=Math.min(a+1,profile.length-1);
  return profile[a]+(profile[b]-profile[a])*(u-a);
}
export function buildLiftProfile(minima,duration,{tolerance=.005,maxLift=.09,maxSpeed=.7}={}){
  if(minima.length<2||!minima.every(Number.isFinite)||!(duration>0)||!(maxSpeed>0)||!(maxLift>0))throw Error("Invalid lift inputs");
  const step=maxSpeed*duration/(minima.length-1);
  // Least nonnegative sampled majorant with bounded slope. Leave aerial
  // clearance intact; no blanket floor snap or horizontal/root rotation change.
  // A capped preview can remain insufficient; the independent report records
  // residual penetration rather than pretending that a capped repair passed.
  const profile=minima.map(y=>Math.min(maxLift,Math.max(0,-y-tolerance)));
  for(let i=1;i<profile.length;i++)profile[i]=Math.max(profile[i],profile[i-1]-step);
  for(let i=profile.length-2;i>=0;i--)profile[i]=Math.max(profile[i],profile[i+1]-step);
  return profile;
}
