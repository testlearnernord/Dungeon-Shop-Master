/** Common units are implicit in the existing quantity. Only premium units
 * carry metadata. A stack is ordered best first for stocking and sales. */
export const WORKMANSHIP=["Common","Fine","Superior","Masterwork"] as const;
export type Grade=typeof WORKMANSHIP[number];
export type Quality=Exclude<Grade,"Common">;
export type QualityMap=Readonly<Partial<Record<string,readonly Quality[]>>>;
export interface EquipmentQuality {
  readonly weaponQuality?:Quality;
  readonly armorQuality?:Quality;
}
export const isQuality=(value:unknown):value is Quality=>
  value==="Fine"||value==="Superior"||value==="Masterwork";
export const premium=(grade?:Grade):Quality|undefined=>grade==="Common"?undefined:grade;
export const rank=(grade?:Quality)=>grade?WORKMANSHIP.indexOf(grade):0;
export const qualityTag=(quality?:Quality)=>quality?{quality}:{};
export const gradedLabel=(name:string,grade?:Quality)=>grade?name+" · "+grade:name;

export function qualityBonus(slot:"weapon"|"armor",grade?:Quality){
  const level=rank(grade);
  return slot==="armor"?{damage:0,armor:level}:
    {damage:Math.ceil(level/2),armor:level>=2?1:0};
}

export function sortedGrades(grades:readonly Quality[]){
  return [...grades].sort((a,b)=>rank(b)-rank(a));
}
export function changeGrades<T extends {grades?:QualityMap}>(
  owner:T,id:string,values:readonly Quality[],
):T{
  if(!values.length&&!owner.grades?.[id])return owner;
  const grades={...owner.grades};
  if(values.length)grades[id]=sortedGrades(values);
  else delete grades[id];
  const next={...owner};
  if(Object.keys(grades).length)next.grades=grades;
  else delete next.grades;
  return next;
}
export function slotGrades<T extends {qualities?:readonly Quality[]}>(slot:T,values:readonly Quality[]):T{
  if(!values.length&&!slot.qualities)return slot;
  const next={...slot};
  if(values.length)next.qualities=sortedGrades(values);
  else delete next.qualities;
  return next;
}
export function removeGrade(values:readonly Quality[]=[],quality?:Quality){
  if(!quality)return values;
  const i=values.indexOf(quality);
  if(i<0)throw new Error("Missing physical quality in stock");
  return [...values.slice(0,i),...values.slice(i+1)];
}
export function validEquipmentQuality(raw:Record<string,unknown>){
  return (["weapon","armor"] as const).every(slot=>{
    const key=slot+"Quality";
    return !(key in raw)||(typeof raw[slot]==="string"&&isQuality(raw[key]));
  });
}
