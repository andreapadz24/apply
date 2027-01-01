// Encrypted portable backup. Password and plaintext never leave the device.
// A versioned format prevents silently accepting the wrong cryptographic parameters.
const encoder=new TextEncoder(),decoder=new TextDecoder(),ITERATIONS=600000,MAX=72*1024*1024;
const toBase64=(bytes:Uint8Array)=>{let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);};
export const MAX_BACKUP_FILE=MAX*1.5;
const fromBase64=(text:string)=>{
 const binary=atob(text),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
};
const choices={
 'apply.language':['it','en','fr','es','de'],
 'apply.theme':['light','dark','system'],
 'apply.view':['cards','kanban','list']
} as const;
export type Preferences=Partial<Record<keyof typeof choices,string>>;
export function backupPreferences(read:(key:string)=>unknown):Preferences{
 const result:Preferences={};
 for(const key of Object.keys(choices) as (keyof typeof choices)[]){
  const value=read(key);
  if(typeof value==='string'&&(choices[key] as readonly string[]).includes(value))result[key]=value;
 }
 return result;
}
function passwordCheck(password:string){if(typeof password!=='string'||password.length<12||password.length>512)throw Error('Usa una password di almeno 12 caratteri.');}
async function key(password:string,salt:Uint8Array){passwordCheck(password);const material=await crypto.subtle.importKey('raw',encoder.encode(password).buffer,'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:salt.buffer as ArrayBuffer,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
export async function encryptBackup(value:unknown,password:string){const plain=encoder.encode(JSON.stringify(value));if(plain.length>MAX)throw Error('Archivio troppo grande.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const aes=await key(password,salt);const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv.buffer,additionalData:encoder.encode('ApplyBackup:1').buffer},aes,plain.buffer);return JSON.stringify({format:'ApplyBackup',version:1,salt:toBase64(salt),iv:toBase64(iv),ciphertext:toBase64(new Uint8Array(cipher))});}
export async function decryptBackup(text:string,password:string):Promise<unknown>{passwordCheck(password);if(text.length>MAX_BACKUP_FILE)throw Error('Archivio troppo grande.');try{const x=JSON.parse(text);if(x.format!=='ApplyBackup'||x.version!==1||typeof x.salt!=='string'||typeof x.iv!=='string'||typeof x.ciphertext!=='string'||x.salt.length!==24||x.iv.length!==16||x.ciphertext.length>4*Math.ceil((MAX+16)/3))throw Error('format');const salt=fromBase64(x.salt),iv=fromBase64(x.iv),cipher=fromBase64(x.ciphertext);if(salt.length!==16||iv.length!==12||cipher.length>MAX+16)throw Error('format');const aes=await key(password,salt);return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:iv.buffer as ArrayBuffer,additionalData:encoder.encode('ApplyBackup:1').buffer},aes,cipher.buffer as ArrayBuffer)));}catch{throw Error('Password errata o backup non valido.');}}
