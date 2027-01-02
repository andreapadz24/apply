import {tr} from "../../lib/apply/i18n";
export async function preparePhoto(file:File){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error(tr("Scegli una foto JPEG, PNG o WebP."));
  let resized:Blob=file;if(file.size>480*1024){const img=await createImageBitmap(file);try{const canvas=document.createElement("canvas");canvas.width=480;canvas.height=480;const ctx=canvas.getContext("2d");if(!ctx)throw new Error(tr("Foto non leggibile."));const side=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,480,480);resized=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error(tr("Foto non leggibile."))),"image/jpeg",.88));}finally{img.close();}}
  const form=new FormData();form.append("file",resized,resized.type==="image/png"?"foto.png":resized.type==="image/webp"?"foto.webp":"foto.jpg");
  return form;
}
