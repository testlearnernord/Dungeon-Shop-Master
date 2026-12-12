import {prepareHqAnatomical,hqPreparedTransfers,type HqAnatomicalSource} from "./hqHeroAnatomicalPreparation.ts";
import type {HqAnatomicalAsset,HqOralAsset} from "./hqHeroAnatomicalHead.ts";
type Request={id:number;source:HqAnatomicalSource;asset:HqAnatomicalAsset;oral:HqOralAsset};
const port=self as unknown as {onmessage:((event:MessageEvent<Request>)=>void)|null;postMessage(message:unknown,transfer?:Transferable[]):void};
port.onmessage=({data})=>{
  const start=performance.now();
  try{
    const prepared=prepareHqAnatomical(data.source,data.asset,data.oral);
    port.postMessage({id:data.id,prepared,workerMs:performance.now()-start},hqPreparedTransfers(prepared));
  }catch(error){port.postMessage({id:data.id,error:String(error)});}
};
