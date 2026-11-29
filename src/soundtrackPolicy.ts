export type SoundtrackScene="menu"|"shop"|"dungeon"|"combat"|"boss";
export type MusicTrack={readonly title:string;readonly file:string};
export const SCENE_TRACKS:Readonly<Record<SoundtrackScene,readonly MusicTrack[]>>={
  menu:[{title:"The Things That Remain",file:"the-things-that-remain.mp3"}],
  shop:[{title:"Behind the Fifth Door – Quiet Hours",file:"behind-the-fifth-door-quiet-hours.mp3"},
    {title:"The Lean Season",file:"the-lean-season.mp3"}],
  dungeon:[{title:"Beneath the Threshold V2",file:"beneath-the-threshold-v2.mp3"},
    {title:"Beneath the Surface",file:"beneath-the-surface.mp3"}],
  combat:[{title:"Blood on Credit",file:"blood-on-credit.mp3"},
    {title:"No Safe Passage",file:"no-safe-passage.mp3"}],
  boss:[{title:"Blood on Credit",file:"blood-on-credit.mp3"},
    {title:"Desperate Measures",file:"desperate-measures.mp3"}],
};
export const SCENE_FADE_MS=1100;
export const AMBIENT_FADE_MS=2400;
// Initial alignment assumes matching musical zero. Listening acceptance can
// tune these offsets without changing game state or the scene selection.
export const AMBIENT_OFFSETS={shop:0,dungeon:0} as const;
export type AmbientScene=keyof typeof AMBIENT_OFFSETS;
export const isAmbientScene=(scene:SoundtrackScene):scene is AmbientScene=>
  scene==="shop"||scene==="dungeon";
export function alignedAmbientTime(seconds:number,from:AmbientScene,to:AmbientScene,duration:number):number{
  const time=Math.max(0,Number.isFinite(seconds)?seconds:0)-AMBIENT_OFFSETS[from]+AMBIENT_OFFSETS[to];
  return Number.isFinite(duration)&&duration>0?((time%duration)+duration)%duration:Math.max(0,time);
}
/** Only the cellar level can hear the table. Hysteresis prevents oscillation
 * at the threshold; the saved furniture coordinates follow relocation. */
export function tableMusicNear(
  player:{x:number;y:number;z:number},table:{x:number;z:number},cellarY:number,wasNear:boolean,
):boolean{
  const height=player.y-cellarY;
  return height>=.25&&height<=3.0&&
    Math.hypot(player.x-table.x,player.z-table.z)<=(wasNear?4.2:3.2);
}
