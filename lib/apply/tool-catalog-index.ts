import {toolCatalog,type ToolCatalogEntry} from "./tool-catalog-data";

/** Standard tools keep the bundled brand mark, including recognized aliases.
 * Normalization never conflates punctuation-sensitive names (e.g. C and C++). */
export const normalizeTool=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ");
const byName=new Map<string,ToolCatalogEntry>(toolCatalog.map(t=>[normalizeTool(t.name),t]));
for(const tool of toolCatalog)for(const alias of tool.aliases??[])if(!byName.has(normalizeTool(alias)))byName.set(normalizeTool(alias),tool);
const condensed=new Map<string,ToolCatalogEntry|null>();
for(const [name,tool] of byName){
 const key=name.replace(/\s/g,"");
 if(!condensed.has(key))condensed.set(key,tool);
 else if(condensed.get(key)!==tool)condensed.set(key,null);
}
export function catalogTool(name:string):ToolCatalogEntry|undefined{
 const key=normalizeTool(name);
 return byName.get(key)??condensed.get(key.replace(/\s/g,""))??undefined;
}
export const isCatalogTool=(name:string)=>!!catalogTool(name);
export function customToolIcons(tools:string[],icons:Record<string,string>|undefined):Record<string,string>|undefined{
 if(!icons)return undefined;
 return Object.fromEntries(Object.entries(icons).filter(([name])=>tools.includes(name)&&!isCatalogTool(name)));
}
export const hasCatalogIconOverride=(icons:Record<string,string>|undefined)=>Object.keys(icons??{}).some(isCatalogTool);
