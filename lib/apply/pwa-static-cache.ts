/** A static host can redirect /index.html to /. A redirected response cannot
 * be served for a manual-mode navigation from a service worker cache. Verify
 * the public bytes first, then normalize redirected assets to ordinary 200s.
 */
export async function verifiedStaticResponse(response:Response,digest:string,contentType?:string):Promise<Response>{
 if(!response.ok)throw Error('Missing build asset');
 const bytes=await response.clone().arrayBuffer();
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Build changed during installation');
 if(!response.redirected&&!contentType)return response;
 const headers=new Headers(response.headers);
 // Fetch has already decoded the wire representation. Preserve content type
 // and security headers, not the original transfer encoding or length.
 for(const field of ['content-encoding','content-length','transfer-encoding'])headers.delete(field);
 if(contentType){headers.set("Content-Type",contentType);headers.set("X-Content-Type-Options","nosniff");}
 return new Response(bytes,{status:response.status,statusText:response.statusText,headers});
}
