/** Register-specific acoustic reach in world metres. Other combat and
 * creature audio keeps its existing distance policy. */
export function registerSoundGain(distance:number):number{
  if(!Number.isFinite(distance)||distance<0||distance>=20)return 0;
  return 1/(1+(distance/5)**2)*Math.min(1,(20-distance)/8);
}
