/** Only small, raster data URLs. Empty and SVG are rejected; never fetch remote images. */
export const SOCIAL_ICON_MAX=12000;
export function isSocialIcon(value:string):boolean{
 if(value.length>SOCIAL_ICON_MAX||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 try{
  const [header,data]=value.split(",");
  const binary=atob(data);
  if(header==="data:image/png;base64")return binary.charCodeAt(0)===137&&binary.slice(1,4)==="PNG"&&binary.slice(12,16)==="IHDR";
  if(header==="data:image/jpeg;base64")return binary.charCodeAt(0)===255&&binary.charCodeAt(1)===216&&binary.charCodeAt(2)===255;
  return binary.startsWith("RIFF")&&binary.slice(8,12)==="WEBP";
 }catch{return false;}
}
