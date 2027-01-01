"use client";
import {appUrl} from "../../lib/apply/mobile-runtime";

import { tr } from "../../lib/apply/i18n";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {ArrowDownToLine,ChevronLeft,ChevronRight,Copy,Check,FileText} from "lucide-react";
import {Busy,ErrorBox,Empty} from "./elements";
import {docFile,errorText} from "../../lib/apply/client";
import {copyText} from "./profile-copy";
import {officePreview} from "../../lib/apply/document-preview";
import type {DocumentDetail} from "../../lib/apply/model";

type Viewport={width:number;height:number};
type RenderTask={promise:Promise<void>;cancel:()=>void};
type PdfPage={getViewport:(args:{scale:number})=>Viewport;render:(args:{canvasContext:CanvasRenderingContext2D;canvas:HTMLCanvasElement;viewport:Viewport})=>RenderTask};
type PdfDoc={numPages:number;getPage:(n:number)=>Promise<PdfPage>};
type PdfLoader={promise:Promise<PdfDoc>;destroy:()=>Promise<void>};
type PdfModule={GlobalWorkerOptions:{workerSrc:string};getDocument:(options:Record<string,unknown>)=>PdfLoader};
const base=appUrl("vendor/pdfjs/");
let library:Promise<PdfModule>|undefined;
function pdfLibrary(){return library??=(import(/* @vite-ignore */base+"build/pdf.min.mjs") as Promise<PdfModule>).then(pdf=>{pdf.GlobalWorkerOptions.workerSrc=base+"build/pdf.worker.min.mjs";return pdf;}).catch(e=>{library=undefined;throw e;});}
function useStage(){const ref=useRef<HTMLDivElement>(null);const [size,setSize]=useState<Viewport>({width:0,height:0});useEffect(()=>{const el=ref.current;if(!el)return;const observe=new ResizeObserver(([entry])=>{if(!entry)return;const width=Math.floor(entry.contentRect.width),height=Math.floor(entry.contentRect.height);setSize(s=>s.width===width&&s.height===height?s:{width,height});});observe.observe(el);return()=>observe.disconnect();},[]);return {ref,size};}
function PageControls({page,total,setPage,extra}:{page:number;total:number;setPage:(n:number)=>void;extra?:ReactNode}){return <div className="full-doc-pagination"><div className="full-doc-page-controls" role="group" aria-label={tr("Pagine documento")}><button type="button" className="icon-button" disabled={page<=1} onClick={()=>setPage(page-1)} aria-label={tr("Pagina precedente")}><ChevronLeft size={20}/></button><span aria-live="polite">{tr("Pagina")+" "}<strong>{page}</strong> {tr("di")+" "}{total||1}</span><button type="button" className="icon-button" disabled={page>=total} onClick={()=>setPage(page+1)} aria-label={tr("Pagina successiva")}><ChevronRight size={20}/></button></div>{extra&&<div className="full-doc-extra">{extra}</div>}</div>;}
function PdfReader({doc}:{doc:DocumentDetail}){
 const {ref,size}=useStage();const [pdf,setPdf]=useState<PdfDoc|null>(null),[page,setPage]=useState(1),[error,setError]=useState(""),[ready,setReady]=useState(false);const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{let active=true;let loader:PdfLoader|undefined;pdfLibrary().then(lib=>{if(!active)return;loader=lib.getDocument({url:docFile(doc.id),withCredentials:true,cMapUrl:base+"cmaps/",cMapPacked:true,standardFontDataUrl:base+"standard_fonts/",wasmUrl:base+"wasm/",isEvalSupported:false,enableXfa:false});return loader.promise;}).then(p=>{if(active&&p)setPdf(p);}).catch(()=>{if(active)setError(tr("Non è stato possibile visualizzare questo PDF. Puoi scaricare l’originale."));});return()=>{active=false;void loader?.destroy().catch(()=>{});};},[doc.id]);
 useEffect(()=>{if(!pdf||!size.width||!size.height)return;let active=true;let render:RenderTask|undefined;setReady(false);setError("");pdf.getPage(page).then(p=>{if(!active)return;const v=p.getViewport({scale:1});const scale=Math.min((size.width-14)/v.width,(size.height-14)/v.height);if(scale<=0)return;const dpr=Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(10000000/(v.width*v.height*scale*scale)));const viewport=p.getViewport({scale:scale*dpr});const scratch=document.createElement("canvas");scratch.width=Math.ceil(viewport.width);scratch.height=Math.ceil(viewport.height);const ctx=scratch.getContext("2d");if(!ctx)throw Error(tr("Canvas non disponibile"));render=p.render({canvasContext:ctx,canvas:scratch,viewport});return render.promise.then(()=>{if(!active||!canvas.current)return;const dest=canvas.current;dest.width=scratch.width;dest.height=scratch.height;dest.style.width=`${v.width*scale}px`;dest.style.height=`${v.height*scale}px`;dest.getContext("2d")?.drawImage(scratch,0,0);setReady(true);});}).catch(()=>{if(active)setError(tr("Anteprima della pagina non disponibile. Scarica il PDF per leggerla."));});return()=>{active=false;render?.cancel();};},[pdf,page,size.width,size.height]);
 return <><div className="full-doc-stage" ref={ref}>{error?<ErrorBox message={error}/>:!ready?<div className="full-doc-loading"><Busy label={tr("Preparo la pagina…")}/></div>:null}<canvas ref={canvas} className="full-pdf-page" aria-label={tr("Anteprima pagina {0}",page)} style={{visibility:ready&&!error?"visible":"hidden"}}/></div><PageControls page={page} total={pdf?.numPages??1} setPage={setPage}/></>;
}
function TextReader({doc,text}:{doc:DocumentDetail;text:string}){
 const {ref,size}=useStage();const [page,setPage]=useState(1),[copied,setCopied]=useState(false);const [pages,setPages]=useState<string[]>([]);
 const width=Math.max(0,Math.min(size.width-14,(size.height-14)*.7071)),height=width/.7071,pad=Math.max(12,width*.065),font=Math.max(10,Math.min(16,width*.026)),lineHeight=font*1.52;
 useEffect(()=>{if(width<50||height<50)return;const ctx=document.createElement("canvas").getContext("2d");if(!ctx)return;ctx.font=`${font}px Arial`;const maxWidth=width-2*pad-3;const maxLines=Math.max(1,Math.floor((height-2*pad-3)/lineHeight));const lines:string[]=[];for(const paragraph of text.replace(/\r\n?/g,"\n").split("\n")){let row="";for(const word of paragraph.split(/(\s+)/)){if(!word)continue;if(ctx.measureText(row+word).width<=maxWidth){row+=word;continue;}if(row){lines.push(row.trimEnd());row="";}if(ctx.measureText(word).width<=maxWidth){row=word.trimStart();continue;}for(const ch of Array.from(word)){if(row&&ctx.measureText(row+ch).width>maxWidth){lines.push(row);row="";}row+=ch;}}lines.push(row);}const result:string[]=[];for(let i=0;i<lines.length;i+=maxLines)result.push(lines.slice(i,i+maxLines).join("\n"));setPages(result.length?result:[""]);setPage(p=>Math.max(1,Math.min(p,result.length||1)));},[text,width,height,pad,font,lineHeight]);
 return <><div className="full-doc-stage" ref={ref}>{pages.length>0&&<article className="full-text-page" aria-label={tr("Pagina testo {0}",page)} style={{width,height,padding:pad,fontSize:font,lineHeight:`${lineHeight}px`}}>{pages[Math.min(page,pages.length)-1]}</article>}</div><PageControls page={page} total={pages.length} setPage={setPage} extra={<button type="button" className="button secondary" onClick={async()=>setCopied(await copyText(text))}>{copied?<Check size={17}/>:<Copy size={17}/>}<span>{copied?tr("Copiato"):tr("Copia testo")}</span></button>}/></>;
}
export function FullDocument({doc}:{doc:DocumentDetail}){
 const [text,setText]=useState<string|null>(null),[error,setError]=useState("");const mime=doc.mime;const office=mime.includes("wordprocessingml")||mime.includes("opendocument.text"),plain=mime==="text/plain"||mime==="text/markdown",serverPreview=office||(plain&&doc.size<=1500000);
 useEffect(()=>{if(doc.body!==null||!serverPreview)return;let active=true;const controller=new AbortController();fetch(docFile(doc.id),{credentials:"same-origin",signal:controller.signal}).then(async response=>{if(!response.ok)throw Error(tr("Anteprima non disponibile."));return office?officePreview(await response.arrayBuffer(),mime):response.text();}).then(t=>{if(active)setText(t);}).catch(e=>{if(active)setError(errorText(e));});return()=>{active=false;controller.abort();};},[doc.id,doc.body,mime,office,serverPreview]);
 if(mime==="application/pdf")return <PdfReader doc={doc}/>;
 if(mime.startsWith("image/"))return <div className="full-doc-stage full-image-stage">{error?<ErrorBox message={error}/>:<img src={docFile(doc.id)} alt={doc.name} onError={()=>setError(tr("Impossibile visualizzare l’immagine. Puoi scaricare l’originale."))}/>}</div>;
 if(doc.body!==null||text!==null)return <TextReader doc={doc} text={doc.body??text??""}/>;
 return <div className="full-doc-stage">{error?<ErrorBox message={error}/>:serverPreview?<Busy label={tr("Caricamento anteprima…")}/>:<Empty compact icon={<FileText size={28}/>} title={tr("Anteprima non disponibile")} description={tr("Scarica il file originale per aprirlo.")}/>}</div>;
}
