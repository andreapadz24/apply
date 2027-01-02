import en from "../../app/i18n/en.json";
import fr from "../../app/i18n/fr.json";
import es from "../../app/i18n/es.json";
import de from "../../app/i18n/de.json";

export const LOCALES = [
 {id:"it",name:"Italiano",intl:"it-IT"},
 {id:"en",name:"English",intl:"en-GB"},
 {id:"fr",name:"Français",intl:"fr-FR"},
 {id:"es",name:"Español",intl:"es-ES"},
 {id:"de",name:"Deutsch",intl:"de-DE"},
] as const;
export type Locale = typeof LOCALES[number]["id"];
export const LANGUAGE_KEY = "apply.language";

const catalogs: Record<Exclude<Locale,"it">,Record<string,string>> = {en,fr,es,de};
export function isLocale(value: unknown): value is Locale {
 return LOCALES.some(l=>l.id===value);
}
export function savedLanguage(): Locale|null {
 if(typeof window==="undefined")return null;
 try{const value=window.localStorage.getItem(LANGUAGE_KEY);if(isLocale(value))return value;}catch{}
 const device=typeof document==="undefined"?null:document.querySelector?.('meta[name="apply-language"]')?.getAttribute("content");
 return isLocale(device)?device:null;
}
export function preferredLanguage(): Locale {
 if(typeof navigator==="undefined"||typeof window==="undefined")return "it";
 const languages=navigator.languages?.length?navigator.languages:[navigator.language];
 for(const value of languages){const base=value.toLowerCase().split("-")[0];if(isLocale(base))return base;}
 return "it";
}
// Locale changes are synchronous, observable UI preferences.
export let language: Locale = typeof window==="undefined"?"it":savedLanguage()??preferredLanguage();
export const intlLocale = (locale:Locale=language) => LOCALES.find(l=>l.id===locale)!.intl;
const languageListeners=new Set<()=>void>();
export const subscribeLanguage=(listener:()=>void)=>{languageListeners.add(listener);return ()=>{languageListeners.delete(listener);};};
export const currentLanguage=()=>language;
export function saveLanguage(locale:Locale,storedOnDevice=false):boolean {
 if(!isLocale(locale)||typeof window==="undefined")return false;
 try{window.localStorage.setItem(LANGUAGE_KEY,locale);}catch{if(!storedOnDevice)return false;}
 language=locale;document.documentElement.lang=locale;
 for(const listener of languageListeners)listener();
 return true;
}
const canonical = (s:string)=>s.replace(/[\u2018\u2019]/g,"'").replace(/\u2013/g,"-").replace(/\u2014/g,"-").replace(/\u2026/g,"...");
const lookups=Object.fromEntries(Object.entries(catalogs).map(([id,catalog])=>[id,new Map(Object.entries(catalog).map(([key,value])=>[canonical(key),value]))])) as Record<Exclude<Locale,"it">,Map<string,string>>;
export function translateFor(locale:Locale,source:string,...values:unknown[]):string{
 const translation=locale==="it"?source:catalogs[locale][source]??lookups[locale].get(canonical(source))??source;
 return values.length?translation.replace(/\{(\d+)\}/g,(token,index)=>Number(index)<values.length?String(values[Number(index)]):token):translation;
}
export function tr(source:string,...values:unknown[]):string{return translateFor(language,source,...values);}
