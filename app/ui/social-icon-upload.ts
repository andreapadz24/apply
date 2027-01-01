"use client";
import {isSocialIcon} from "../../lib/apply/social-icon";
const supported=/\.(?:png|jpe?g|webp|gif|ico)$/i;
export async function makeSocialIcon(file:File):Promise<string>{
 if(file.size>5*1024*1024)throw Error("Scegli un’immagine di massimo 5 MB.");
 if(!supported.test(file.name)&&!/^image\/(?:png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon)$/.test(file.type))throw Error("Usa PNG, JPEG, WebP, GIF o ICO.");
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const ascii=String.fromCharCode(...bytes);
 const raster=(bytes[0]===137&&ascii.slice(1,4)==="PNG")||
   (bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
   ascii.startsWith("GIF87a")||ascii.startsWith("GIF89a")||
   (ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP")||
   (bytes[0]===0&&bytes[1]===0&&bytes[2]===1&&bytes[3]===0);
 if(!raster)throw Error("Il file deve essere una vera immagine PNG, JPEG, WebP, GIF o ICO.");
 // Decode in an image element to support conventional .ico favicons too, then
 // re-encode as a tiny inert raster, preserving transparency and aspect ratio.
 const src=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=src;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>25000000)throw Error("L’immagine è troppo grande o non valida.");
  const canvas=document.createElement("canvas");
  for(const size of [80,64,48,32]){
   canvas.width=size;canvas.height=size;
   const ctx=canvas.getContext("2d");if(!ctx)throw Error("Impossibile elaborare l’immagine.");
   const scale=Math.min(size/img.naturalWidth,size/img.naturalHeight);
   const w=Math.max(1,img.naturalWidth*scale),h=Math.max(1,img.naturalHeight*scale);
   ctx.clearRect(0,0,size,size);ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);
   const png=canvas.toDataURL("image/png");if(isSocialIcon(png))return png;
   const webp=canvas.toDataURL("image/webp",.83);if(isSocialIcon(webp))return webp;
  }
  throw Error("Non è stato possibile comprimere l’icona.");
 }catch(e){if(e instanceof Error&&e.message.startsWith("L’immagine"))throw e;throw Error("Icona non leggibile. Prova con un file PNG o ICO valido.");}
 finally{URL.revokeObjectURL(src);}
}
