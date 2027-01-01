import {LOCALES,isLocale,type Locale} from "./i18n";
type City=[id:number,name:string,country:string,region:string,population:number,keys:string[]];
export type Dataset={countries:Record<string,string>;regions:Record<string,string>;cities:City[]};
export type GeoResult={id:string;name:string;country:string;countryCode:string;region?:string};
const normalize=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const display=Object.fromEntries(LOCALES.map(l=>[l.id,new Intl.DisplayNames([l.id],{type:"region",fallback:"none"})])) as Record<Locale,Intl.DisplayNames>;
const localized=(code:string,locale:Locale,d:Dataset)=>display[locale].of(code)||d.countries[code]||code;
const countryAliases:Record<string,string[]>={GB:["UK","Great Britain","Britain"],US:["USA","United States of America"],AE:["UAE"],CZ:["Czech Republic"],KR:["Republic of Korea","South Korea"],CV:["Cape Verde"],CI:["Ivory Coast"],TR:["Turkey"],MK:["North Macedonia"],VN:["Vietnam"],TW:["Taiwan"]};
const countryKeys=(code:string,d:Dataset)=>[code,d.countries[code],...LOCALES.map(l=>localized(code,l.id,d)),...(countryAliases[code]??[])].map(normalize);
function matchRank(keys:string[],query:string){
 if(keys.includes(query))return 0;
 if(keys.some(k=>k.startsWith(query)))return 1;
 if(keys.some(k=>k.split(" ").some(s=>s.startsWith(query))))return 2;
 return -1;
}
export function searchGeoDataset(params:URLSearchParams,d:Dataset):GeoResult[]{
 const kind=params.get("kind"),raw=(params.get("q")??"").slice(0,200),localeRaw=params.get("locale");
 const locale=isLocale(localeRaw)?localeRaw:"en";
 if(kind!=="country"&&kind!=="city")return [];
 const q=normalize(raw.split(",")[0]);
 if(kind==="city"&&q.length<2)return [];
 if(kind==="country"){
  return Object.keys(d.countries).flatMap(code=>{const rank=q?matchRank(countryKeys(code,d),q):0;return rank<0?[]:[{rank,id:code,name:localized(code,locale,d),country:localized(code,locale,d),countryCode:code}];}).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name,locale)).slice(0,16).map(({rank,...r})=>r);
 }
 const country=normalize((params.get("country")||raw.split(",").slice(1).join(",")).slice(0,200));
 const selected=country?Object.keys(d.countries).find(code=>countryKeys(code,d).includes(country)):undefined;
 const found:{row:City;rank:number}[]=[];
 for(const row of d.cities){
  if(selected&&row[2]!==selected)continue;
  const keys=row[5],primary=keys[0]??"";
  const rank=primary===q?0:keys.includes(q)?1:primary.startsWith(q)?2:keys.some(k=>k.startsWith(q))?3:primary.split(" ").some(k=>k.startsWith(q))?4:keys.some(k=>k.split(" ").some(k=>k.startsWith(q)))?5:-1;
  if(rank>=0)found.push({row,rank});
 }
 return found.sort((a,b)=>a.rank-b.rank||b.row[4]-a.row[4]||a.row[0]-b.row[0]).slice(0,12).map(({row:[id,name,code,region]})=>({id:String(id),name,country:localized(code,locale,d),countryCode:code,region:d.regions[code+"."+region]}));
}
