export type SortSlot={left:number;top:number;width:number;height:number};
/** Locate a stable original slot, independent of temporary FLIP transforms. */
export function sortDestination(slots:readonly SortSlot[],x:number,y:number,layout:"list"|"grid"|"rail",origin:number){
  if(slots.length<2||!Number.isFinite(x)||!Number.isFinite(y))return origin;
  let nearest=origin,score=Infinity;
  for(let i=0;i<slots.length;i++){
    const s=slots[i];
    const inside=x>=s.left&&x<=s.left+s.width&&y>=s.top&&y<=s.top+s.height;
    if(inside)return i;
    const dx=layout==="list"?0:x-(s.left+s.width/2);
    const dy=y-(s.top+s.height/2);
    const value=dx*dx+dy*dy;
    if(value<score){score=value;nearest=i;}
  }
  return nearest;
}
