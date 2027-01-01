"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {rasterPreviewBlob,socialPreviewBlob} from "../../lib/apply/raster-preview";

/** Render only decoded raster pixels. No user-supplied URL becomes a DOM src. */
export function RasterPreview({file,data,alt,size=120,fallback,className=""}:{file?:Blob;data?:string;alt:string;size?:number;fallback?:ReactNode;className?:string}){
 const ref=useRef<HTMLCanvasElement|null>(null);
 const [ready,setReady]=useState(false);
 const safeSize=Math.max(16,Math.min(256,Math.round(size)));
 useEffect(()=>{
  let stopped=false;setReady(false);
  async function decode(){
   let bitmap:ImageBitmap|undefined;
   try{
    const blob=file?await rasterPreviewBlob(file):socialPreviewBlob(data??"");
    bitmap=await createImageBitmap(blob);
    if(stopped||!ref.current||!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>25000000)return;
    const canvas=ref.current,ctx=canvas.getContext("2d");if(!ctx)return;
    const scale=Math.min(safeSize/bitmap.width,safeSize/bitmap.height),w=Math.max(1,bitmap.width*scale),h=Math.max(1,bitmap.height*scale);
    ctx.clearRect(0,0,safeSize,safeSize);ctx.drawImage(bitmap,(safeSize-w)/2,(safeSize-h)/2,w,h);setReady(true);
   }catch{/* Invalid or unsupported image: keep the original visual fallback. */}
   finally{bitmap?.close();}
  }
  void decode();return()=>{stopped=true;};
 },[file,data,safeSize]);
 return <span className={"raster-preview "+className}><canvas ref={ref} width={safeSize} height={safeSize} role="img" aria-label={alt} hidden={!ready}/>{!ready&&fallback}</span>;
}
