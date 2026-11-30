/** Bound full-snapshot writes to one in flight and one latest pending.
 * Each snapshot includes all earlier committed game events and ownership.
 * Do not change simulation or cadence; serialize only when the writer is free.
 * The returned drain settles after the latest requested snapshot is attempted.
 */
export function createLatestSaveQueue<T>(write:(snapshot:T)=>Promise<void>,
  succeeded:(snapshot:T)=>void,failed:(snapshot:T,error:unknown)=>void){
  let next:{snapshot:T}|null=null;
  let draining:Promise<void>|null=null;
  const drain=async()=>{
    while(next){
      const {snapshot}=next;
      next=null;
      try{await write(snapshot);succeeded(snapshot);}
      catch(error){failed(snapshot,error);}
    }
    draining=null;
  };
  return {
    request(snapshot:T):Promise<void>{
      next={snapshot};
      // Defer start to a microtask so even a synchronous writer failure
      // cannot clear the drain before this reference is assigned.
      if(!draining)draining=Promise.resolve().then(drain);
      return draining;
    },
  };
}
