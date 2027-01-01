"use client";
import { tr } from "../../lib/apply/i18n";
import {RasterPreview} from "./raster-preview";
import {isSocialIcon} from "../../lib/apply/social-icon";
import {Globe2,Link2,Mail,Phone,Code2,Rss,Send,Camera,Play,MessageCircle} from "lucide-react";
export const socialPlatforms=()=>[
 ["linkedin","LinkedIn","#0a66c2"],["github","GitHub","#24292f"],["gitlab","GitLab","#e24329"],["website",tr("Sito web"),"#6550d6"],["portfolio",tr("Portfolio"),"#6d54d4"],["x","X / Twitter","#111111"],["wellfound","Wellfound","#111111"],["behance","Behance","#1769ff"],["dribbble","Dribbble","#ea4c89"],["notion","Notion","#111111"],["medium","Medium","#111111"],["substack","Substack","#ff6719"],["stackoverflow","Stack Overflow","#f48024"],["youtube","YouTube","#ff0033"],["instagram","Instagram","#c13584"],["facebook","Facebook","#0866ff"],["threads","Threads","#111111"],["telegram","Telegram","#229ed9"],["discord","Discord","#5865f2"],["bluesky","Bluesky","#1185fe"],["other",tr("Altro"),"#6550d6"]
] as const;
export function socialPlatform(id:string){const items=socialPlatforms();return items.find(x=>x[0]===id)??items[items.length-1];}
export function SocialIcon({platform,custom}:{platform:string;custom?:string}){
 const [,label,color]=socialPlatform(platform);
 let glyph:React.ReactNode;
 switch(platform){
 case "github":case "gitlab":case "stackoverflow":case "portfolio":glyph=<Code2 size={19}/>;break;
 case "instagram":case "behance":case "dribbble":glyph=<Camera size={19}/>;break;
 case "youtube":glyph=<Play size={19}/>;break;
 case "telegram":glyph=<Send size={18}/>;break;
 case "substack":case "medium":glyph=<Rss size={18}/>;break;
 case "discord":case "x":case "threads":case "bluesky":glyph=<MessageCircle size={18}/>;break;
 case "website":glyph=<Globe2 size={19}/>;break;
 default:glyph=<span className="social-brand-letter">{label.slice(0,2).toUpperCase()}</span>;
 }
 if(custom && isSocialIcon(custom))return <span aria-hidden="true" className="social-brand-icon custom-social-icon"><RasterPreview data={custom} alt="" size={80} fallback={glyph}/></span>;
 return <span aria-hidden="true" className="social-brand-icon" style={{"--brand-color":color} as React.CSSProperties}>{glyph}</span>;
}
