import { tr } from "./i18n";
import {isSocialIcon} from "./social-icon";

const MAX_LOGO_BYTES=2*1024*1024;
type RasterMime="image/png"|"image/jpeg"|"image/webp"|"image/gif";
export function rasterMime(bytes:Uint8Array):RasterMime|null{
 const ascii=String.fromCharCode(...bytes.slice(0,16));
 if(bytes[0]===137&&ascii.slice(1,4)==="PNG"&&ascii.slice(12,16)==="IHDR")return "image/png";
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";
 if(ascii.startsWith("RIFF")&&ascii.slice(8,12)==="WEBP")return "image/webp";
 if(ascii.startsWith("GIF87a")||ascii.startsWith("GIF89a"))return "image/gif";
 return null;
}
export async function rasterPreviewBlob(file:Blob):Promise<Blob>{
 if(!file.size||file.size>MAX_LOGO_BYTES)throw Error(tr("Invalid preview size"));
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const mime=rasterMime(bytes);
 if(!mime)throw Error(tr("Invalid raster image"));
 // Ignore a supplied MIME label: use the actual raster signature.
 return file.slice(0,file.size,mime);
}
export function socialPreviewBlob(data:string):Blob{
 if(!isSocialIcon(data))throw Error(tr("Invalid social icon"));
 const [header,base64]=data.split(",");
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 const mime=rasterMime(bytes);
 if(!mime||header!=="data:"+mime+";base64")throw Error(tr("Invalid icon format"));
 return new Blob([bytes],{type:mime});
}
