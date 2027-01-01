"use client";
import { tr } from "../../lib/apply/i18n";
import {useRef,useEffect,useState,type ReactNode,type PointerEvent,type KeyboardEvent} from "react";
import {flushSync} from "react-dom";
import {GripVertical} from "lucide-react";
import {reorder} from "../../lib/apply/reorder";
import {sortDestination,type SortSlot} from "../../lib/apply/sort-geometry";

type Drag={from:number;to:number;pointer:number|null;x:number;y:number;lastX:number;lastY:number;grabX:number;grabY:number;scroller:HTMLElement|null;active:boolean;row:HTMLElement;handle:HTMLButtonElement;rows:HTMLElement[];slots:SortSlot[];frame:number};

/** Project a live layout using CSS order (never moving the captured DOM node).
 * FLIP animates neighboring items out of the way; the translucent source follows
 * the pointer while its real layout slot becomes a placeholder. React receives
 * the reordered data exactly once on drop. */
export function SortableItems<T>({items,onChange,render,label,name,className="",layout="list",itemKey,scrollWithin=true}:{
 items:T[];onChange:(items:T[])=>void;render:(item:T,index:number,handle:ReactNode)=>ReactNode;
 label:string;name:(item:T,index:number)=>string;className?:string;layout?:"list"|"grid"|"rail";itemKey?:(item:T,index:number)=>string;scrollWithin?:boolean;
}){
 const list=useRef<HTMLDivElement>(null);
 const drag=useRef<Drag|null>(null);
 const animations=useRef(new Map<HTMLElement,Animation>());
 const [announcement,setAnnouncement]=useState("");
 const settings=useRef({items,onChange,name});settings.current={items,onChange,name};
 const rows=()=>Array.from(list.current?.children??[]).filter((e):e is HTMLElement=>e instanceof HTMLElement&&e.hasAttribute("data-sort-row"));
 const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 function stopAnimation(row:HTMLElement){const anim=animations.current.get(row);if(anim){animations.current.delete(row);anim.cancel();}}
 function animateFrom(row:HTMLElement,before:DOMRect,duration=210){
  if(reducedMotion())return;
  const after=row.getBoundingClientRect(),dx=before.left-after.left,dy=before.top-after.top;
  if(Math.abs(dx)+Math.abs(dy)<.7)return;
  const anim=row.animate([{transform:`translate3d(${dx}px,${dy}px,0)`},{transform:"translate3d(0,0,0)"}],{duration,easing:"cubic-bezier(.22,.75,.22,1)"});
  animations.current.set(row,anim);
  anim.onfinish=()=>{if(animations.current.get(row)===anim)animations.current.delete(row);};
 }
 function positionInList(row:HTMLElement):SortSlot{return {left:row.offsetLeft,top:row.offsetTop,width:row.offsetWidth,height:row.offsetHeight};}
 function syncGhost(d:Drag){
  const root=list.current;if(!root||d.pointer===null)return;
  const slot=positionInList(d.row),bounds=root.getBoundingClientRect();
  const x=d.lastX-d.grabX-bounds.left-root.clientLeft-slot.left;
  const y=d.lastY-d.grabY-bounds.top-root.clientTop-slot.top;
  d.row.style.transform=`translate3d(${x}px,${y}px,0)`;
  root.style.setProperty("--sort-slot-left",slot.left+"px");root.style.setProperty("--sort-slot-top",slot.top+"px");
  root.style.setProperty("--sort-slot-width",slot.width+"px");root.style.setProperty("--sort-slot-height",slot.height+"px");
 }
 function project(next:number){
  const d=drag.current,root=list.current;if(!d||!root||next===d.to)return;
  const before=d.rows.map(r=>r.getBoundingClientRect());d.rows.forEach(stopAnimation);
  d.to=next;
  // CSS order works for the list grid, tool grid and wrapping category rail.
  const projected=reorder(d.rows,d.from,next);
  projected.forEach((row,i)=>{row.style.order=String(i);});
  syncGhost(d);
  d.rows.forEach((row,i)=>{if(row!==d.row||d.pointer===null)animateFrom(row,before[i]);});
 }
 function locate(d:Drag){
  const root=list.current;if(!root)return;
  const b=root.getBoundingClientRect(),x=d.lastX-b.left-root.clientLeft,y=d.lastY-b.top-root.clientTop;
  // Allow vertical auto-scroll near the edges; dropping well outside the rail cancels.
  const target=x< -45||x>b.width+45||y< -45||y>b.height+45?d.from:sortDestination(d.slots,x,y,layout,d.from);
  project(target);syncGhost(d);
 }
 function tick(){
  const d=drag.current;if(!d||d.pointer===null||!d.active)return;
  const edge=64,r=d.scroller?.getBoundingClientRect(),top=r?.top??0,bottom=r?.bottom??window.innerHeight;
  const amount=d.lastY<top+edge?-Math.min(18,(top+edge-d.lastY)*.32):d.lastY>bottom-edge?Math.min(18,(d.lastY-bottom+edge)*.32):0;
  if(amount){if(d.scroller)d.scroller.scrollTop+=amount;else window.scrollBy(0,amount);}
  locate(d);d.frame=requestAnimationFrame(tick);
 }
 function clear(commit=false,unmount=false){
  const d=drag.current;if(!d)return;
  const before=d.rows.map(r=>r.getBoundingClientRect());drag.current=null;cancelAnimationFrame(d.frame);
  d.rows.forEach(row=>{stopAnimation(row);row.style.removeProperty("order");});
  d.row.style.removeProperty("transform");d.row.classList.remove("sort-dragging","sort-keyboard");
  const root=list.current;root?.classList.remove("sort-live-drag");
  for(const key of ["left","top","width","height"])root?.style.removeProperty("--sort-slot-"+key);
  if(d.pointer!==null&&d.handle.hasPointerCapture(d.pointer))d.handle.releasePointerCapture(d.pointer);
  if(unmount)return;
  const latest=settings.current;
  const changed=commit&&d.active&&d.to!==d.from&&latest.items.length===d.rows.length;
  const oldPositions=changed?reorder(before,d.from,d.to):before;
  if(changed){
   const next=reorder(latest.items,d.from,d.to);
   flushSync(()=>latest.onChange(next));
   if(d.pointer===null)setAnnouncement(tr("{0}: posizione {1} di {2}.",latest.name(next[d.to],d.to),d.to+1,next.length));
  }else if(d.active&&d.pointer===null)setAnnouncement(tr("Riordino annullato."));
  if(d.active){
    const finalRows=rows();
    finalRows.forEach((row,i)=>{if(oldPositions[i])animateFrom(row,oldPositions[i],225);});
    finalRows[changed?d.to:d.from]?.querySelector<HTMLButtonElement>(".sort-grip")?.focus({preventScroll:true});
  }
 }
 function begin(i:number,handle:HTMLButtonElement,pointer:number|null,x=0,y=0){
  const root=list.current,all=rows(),row=all[i];if(!root||!row)return null;
  all.forEach(stopAnimation);
  const rect=row.getBoundingClientRect();
  const scroller=scrollWithin?root.closest<HTMLElement>(".dialog-body"):null;
  const d:Drag={from:i,to:i,pointer,x,y,lastX:x,lastY:y,grabX:x-rect.left,grabY:y-rect.top,scroller,active:pointer===null,row,handle,rows:all,slots:all.map(positionInList),frame:0};
  drag.current=d;return d;
 }
 function start(e:PointerEvent<HTMLButtonElement>,i:number){
  if(e.button!==0||!e.isPrimary||items.length<2||drag.current)return;
  e.preventDefault();e.currentTarget.focus({preventScroll:true});
  if(begin(i,e.currentTarget,e.pointerId,e.clientX,e.clientY))e.currentTarget.setPointerCapture(e.pointerId);
 }
 function pointerMove(e:PointerEvent<HTMLButtonElement>){
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;d.lastX=e.clientX;d.lastY=e.clientY;
  if(!d.active&&Math.hypot(d.lastX-d.x,d.lastY-d.y)>=5){
   d.active=true;d.row.classList.add("sort-dragging");list.current?.classList.add("sort-live-drag");syncGhost(d);tick();
  }else if(d.active)locate(d);
 }
 function keyboard(e:KeyboardEvent<HTMLButtonElement>,i:number){
  const d=drag.current;
  if(e.key==="Escape"&&d){e.preventDefault();e.stopPropagation();clear();return;}
  if(e.key===" "||e.key==="Enter"){
   e.preventDefault();if(d){if(d.pointer===null)clear(true);return;}if(items.length<2)return;
   const next=begin(i,e.currentTarget,null);if(!next)return;next.row.classList.add("sort-keyboard");setAnnouncement(tr("Elemento selezionato. Usa i tasti direzionali, Invio per confermare, Esc per annullare."));return;
  }
  if(d?.pointer===null&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(e.key)){
   e.preventDefault();const step=e.key==="ArrowUp"||e.key==="ArrowLeft"?-1:1;
   const next=e.key==="Home"?0:e.key==="End"?items.length-1:Math.max(0,Math.min(items.length-1,d.to+step));
   project(next);d.row.scrollIntoView({block:"nearest",inline:"nearest"});setAnnouncement(tr("Posizione {0} di {1}.",next+1,items.length));
  }
 }
 useEffect(()=>{
  const cancel=(e:globalThis.KeyboardEvent)=>{if(e.key==="Escape"&&drag.current){e.preventDefault();clear();}};
  const blur=()=>clear();const resize=()=>clear();
  window.addEventListener("keydown",cancel);window.addEventListener("blur",blur);window.addEventListener("resize",resize);
  return()=>{window.removeEventListener("keydown",cancel);window.removeEventListener("blur",blur);window.removeEventListener("resize",resize);clear(false,true);animations.current.forEach(anim=>anim.cancel());animations.current.clear();};
 },[]);
 return <><div ref={list} className={`sortable-items sort-${layout} ${className}`} aria-label={label}>{items.map((item,i)=><div className="sort-row" data-sort-row="" key={itemKey?itemKey(item,i):i}>{render(item,i,<button type="button" className="sort-grip" disabled={items.length<2} title={tr("Trascina per riordinare")} aria-label={tr("Riordina {0}",name(item,i))} onPointerDown={e=>start(e,i)} onPointerMove={pointerMove} onPointerUp={e=>{const d=drag.current;if(d?.pointer===e.pointerId){if(d.active){d.lastX=e.clientX;d.lastY=e.clientY;locate(d);}clear(true);}}} onBlur={()=>{if(drag.current?.pointer===null)clear();}} onPointerCancel={()=>clear()} onLostPointerCapture={()=>clear()} onKeyDown={e=>keyboard(e,i)}><GripVertical size={19}/></button>)}</div>)}</div><span className="sort-announcement" role="status" aria-live="polite">{announcement}</span></>;
}
