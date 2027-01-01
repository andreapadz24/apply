"use client";
import {appUrl} from "../../lib/apply/mobile-runtime";

import {useEffect,useRef,useState} from "react";
import {Combobox} from "@base-ui/react/combobox";
import {MapPin,Globe2} from "lucide-react";
import {tr,language} from "../../lib/apply/i18n";
import type {GeoResult} from "../../server/geo";

type Props={value:string;onChange:(s:string)=>void;kind:"city"|"country";country?:string;withCountry?:boolean;onPick?:(r:GeoResult)=>void;label:string;maxLength?:number};
export function GeoInput({value,onChange,kind,country="",withCountry=false,onPick,label,maxLength=250}:Props){
 const input=useRef<HTMLInputElement>(null);
 const [container,setContainer]=useState<HTMLElement|null>(null);
 const [open,setOpen]=useState(false),[items,setItems]=useState<GeoResult[]>([]),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false);
 const query=value.trim();
 const searchable=kind==="country"||query.length>=2;
 useEffect(()=>{setContainer(input.current?.closest("dialog")??null);},[]);
 useEffect(()=>{
  setItems([]);setFailed(false);
  if(!open||!searchable){setLoading(false);return;}
  const abort=new AbortController();setLoading(true);
  const timer=window.setTimeout(async()=>{
   try{
    const params=new URLSearchParams({kind,q:query,country,locale:language});
    const response=await fetch(appUrl("api/geo")+"?"+params,{credentials:"same-origin",signal:abort.signal,cache:"no-store"});
    if(!response.ok)throw Error();
    const results=await response.json() as GeoResult[];
    if(!abort.signal.aborted)setItems(results);
   }catch{if(!abort.signal.aborted)setFailed(true);}
   finally{if(!abort.signal.aborted)setLoading(false);}
  },150);
  return()=>{window.clearTimeout(timer);abort.abort();};
 },[open,query,country,kind,searchable]);
 function choose(item:GeoResult|null){
  if(!item)return;
  onChange(kind==="city"&&withCountry?item.name+", "+item.country:item.name);
  onPick?.(item);setOpen(false);
 }
 return <Combobox.Root<GeoResult> items={items} filter={null} value={null} inputValue={value} onInputValueChange={(v,e)=>{if(e.reason==="input-change"||e.reason==="clear-press")onChange(v.slice(0,maxLength));}} onValueChange={choose} open={open} onOpenChange={setOpen} modal={false} autoHighlight={false} itemToStringLabel={item=>item.name}>
  <Combobox.Input ref={input} aria-label={label} maxLength={maxLength} autoComplete="off" placeholder={kind==="country"?tr("Cerca un Paese"):tr("Cerca una città")} className="geo-input" />
  <Combobox.Portal container={container??undefined}><Combobox.Positioner className="themed-select-positioner geo-positioner" sideOffset={6} align="start">
   <Combobox.Popup className="themed-select-popup geo-popup">
    <div role="status" className="geo-status">{failed?tr("Ricerca non disponibile. Puoi digitare liberamente."):loading?tr("Ricerca in corso..."):!searchable?tr("Digita almeno 2 caratteri.") : items.length?tr("Seleziona un risultato o scrivi liberamente."):tr("Nessun risultato. Puoi digitare liberamente.")}</div>
    <Combobox.List className="themed-select-list">{items.map(item=><Combobox.Item key={item.id} value={item} className="themed-select-item geo-result"><span className="geo-result-icon" aria-hidden="true">{kind==="country"?<Globe2 size={17}/>:<MapPin size={17}/>}</span><span className="geo-result-title"><strong>{item.name}</strong>{kind==="city"&&<small>{[item.region,item.country].filter(Boolean).join(", ")}</small>}</span></Combobox.Item>)}</Combobox.List>
   </Combobox.Popup>
  </Combobox.Positioner></Combobox.Portal>
 </Combobox.Root>;
}
