/** Explicit diagnostic opt-out; the ordinary HQ release now includes faces. */
export function hqAnatomyEnabled(search:string):boolean{
  return new URLSearchParams(search).get("hq-anatomy")!=="0";
}
