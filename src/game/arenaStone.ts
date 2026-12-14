/** Seamless colour and relief maps in texture space. CPU tiles are reused
 * across rooms and arenas. Nothing here consumes a campaign seed or a clock. */
export const stoneSize=512;
type Cut="ashlar"|"basalt"|"flags"|"oak";
type Maps={colour:Uint8ClampedArray;normal:Uint8ClampedArray;heat?:Uint8ClampedArray};
const tiles=new Map<Cut,Maps>();
const side=stoneSize,mask=side-1;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(t:number)=>t*t*(3-2*t);
function sample(x:number,y:number):number{
  let h=Math.imul(117+x,374761393)+Math.imul(y+51,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}

/** Integer powers of two divide the tile exactly, including the last texel. */
function field(x:number,y:number,scale:number):number{
  const repeat=side/scale-1;
  const u=Math.floor(x/scale),v=Math.floor(y/scale);
  const a=smooth(x/scale-u),b=smooth(y/scale-v);
  return ((1-a)*sample(u&repeat,v&repeat)+a*sample((u+1)&repeat,v&repeat))*(1-b)
    +((1-a)*sample(u&repeat,(v+1)&repeat)+a*sample((u+1)&repeat,(v+1)&repeat))*b-.5;
}

export function arenaStone(cut:Cut):Maps{
  const cached=tiles.get(cut);
  if(cached)return cached;
  const colour=new Uint8ClampedArray(side*side*4);
  const normal=new Uint8ClampedArray(colour.length);
  const heat=cut==="basalt"?new Uint8ClampedArray(colour.length):undefined;
  const heights=new Float32Array(side*side);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=y*side+x,j=i*4;
    const broad=field(x,y,64),vein=field(x,y,16),chip=field(x,y,4);
    const dust=sample(x,y)-.5;
    const wear=vein*2+chip*2.7+dust*.85;
    if(cut==="oak"){
      // Long fibres bend around a knot. Warp, pores and board joints wrap at the edges.
      const level=y+3.8*broad+vein;
      const plank=Math.floor(level/128);
      const gap=Math.abs(level-Math.round(level/128)*128);
      const split=1-smooth(clamp((gap-.6)/3.2));
      const dx=x-261,dy=y-187;
      const knot=Math.exp(-dx*dx/5200-dy*dy/500);
      const rings=(y+dy*knot*2+10*broad+2*vein+chip)*Math.PI/8;
      const grain=Math.sin(rings)*.64+Math.sin(3*rings)*.21+Math.sin(7*rings)*.15;
      const rays=field(x,y,2); // short, fine pores
      const shade=(93+28*(sample(8,plank&3)-.5)+broad*44+vein*19+grain*15+
        chip*12+rays*12+dust*14-knot*34)*(1-split*.71);
      colour[j]=shade*1.14;colour[j+1]=shade*.69;colour[j+2]=shade*.43;colour[j+3]=255;
      heights[i]=grain*.32+chip*.42+vein*.9+dust*.22-split*2.7;
      continue;
    }
    const u=x+wear+(cut==="basalt"?broad*15:0);
    const v=y+field(y,x,8)*2.8+dust+(cut==="basalt"?field(y,x,32)*13:0);
    let joint:number,stone:number;
    if(cut==="ashlar"){
      const row=Math.floor(v/64);
      const column=(u+sample(row&7,3)*128)/128;
      const du=128*Math.abs(column-Math.round(column));
      const dv=Math.abs(v-Math.round(v/64)*64);
      joint=Math.min(du,dv,(du+dv)*.72-1.6);
      stone=sample(Math.floor(column)&3,row&7);
    }else if(cut==="flags"){
      // Stagger half-metre flagstones, occasionally using two narrow infills.
      const row=Math.floor(v/128);
      const offset=(row&1)*64,cell=Math.floor((u+offset)/128);
      const split=sample(cell&3,row&3)<.24;
      const span=split?64:128;
      const col=(u+offset)/span;
      const du=span*Math.abs(col-Math.round(col));
      const dv=Math.abs(v-Math.round(v/128)*128);
      joint=Math.min(du,dv,(du+dv)*.62-2);
      stone=sample(Math.floor(col)&(split?7:3),(row&3)+17);
    }else{
      // Two nearest fractured columns. Wrap their identity, not their distance.
      const col=Math.floor(u/64),row=Math.floor(v/64);
      let nearest=Infinity,next=Infinity;
      stone=0;
      for(let b=row-1;b<=row+1;b++)for(let a=col-1;a<=col+1;a++){
        const key=sample(a&7,b&7);
        const dx=u-(a+.2+key*.6)*64,dy=v-(b+.2+sample(b&7,(a&7)+9)*.6)*64;
        const d=dx*dx+dy*dy;
        if(d<nearest){next=nearest;nearest=d;stone=key;}
        else if(d<next)next=d;
      }
      joint=(Math.sqrt(next)-Math.sqrt(nearest))*.52;
    }
    const bevel=smooth(clamp((joint+chip*2-.45)/4));
    const crevice=1-smooth(clamp((joint-.14)/1.7));
    const seam=clamp(1-Math.abs(vein+.5*broad+.14*chip)*38);
    const grit=field(x,y,2);
    const light=82+39*(stone-.5)+38*broad+24*vein+19*chip+16*grit+16*dust-seam*13;
    heights[i]=3.1*bevel-1.7*crevice+stone*2.6+vein*2.4+chip*1.35+.52*grit+.29*dust-seam*.66;
    const relief=.36+.64*bevel+.21*(1-bevel)*(1-crevice);
    const tone=light*relief;
    colour[j]=tone*(heat?1.02:.98)+vein*6;
    colour[j+1]=tone*(heat?.97:1.04)+broad*8;
    colour[j+2]=tone*(heat?.99:1.09)-vein*9;
    colour[j+3]=255;
    if(heat){
      // A black crust, a soft warm rim, then white-hot fissures.
      const t=clamp(1.04-joint*.064+.65*broad+.43*vein+.16*chip+.09*dust);
      heat[j]=62+283*t;heat[j+1]=9+164*t*t;heat[j+2]=6+55*t**5;heat[j+3]=255;
    }
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=y*side+x,j=4*i;
    const a=heights[y*side+((x-1)&mask)]-heights[y*side+((x+1)&mask)];
    const b=heights[((y+1)&mask)*side+x]-heights[((y-1)&mask)*side+x];
    const scale=127/Math.sqrt(a*a+b*b+9);
    normal[j]=128+a*scale;normal[j+1]=128+b*scale;normal[j+2]=128+3*scale;normal[j+3]=255;
  }
  const maps={colour,normal,heat};
  tiles.set(cut,maps);
  return maps;
}
