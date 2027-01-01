import {readdir,readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {resolve,relative} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const markers=(process.env.APPLY_PRIVATE_MARKERS??"").split("\n").filter(Boolean).map(x=>x.toLowerCase());
const errors=[];let checked=0;
const skip=new Set(["node_modules",".git"]);
// The release archives are generated from audited files by package-release.mjs.
const forbidden=/\.(?:sqlite(?:-wal|-shm)?|db|pdf|docx|pem|key|p12|pfx|kdbx|apply)$/i;
const potentialSecrets=[
 /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
 /\bgh[pousr]_[a-z0-9]{30,}\b/i,
 /\bgithub_pat_[a-z0-9_]{35,}\b/i,
 /\bsk-(?:proj|svcacct)-[a-z0-9_-]{20,}\b/i,
 /\bAIza[0-9A-Za-z_-]{35}\b/,
 /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/
];
async function scan(dir){
 for(const e of await readdir(dir,{withFileTypes:true})){
  if(skip.has(e.name)||dir===root&&e.name==="release")continue;
  const file=resolve(dir,e.name),rel=relative(root,file);
  if(e.name===".openai"||e.name===".npmrc"||e.name==="ranked-opportunities.ts"||e.name.startsWith("digest-20")||forbidden.test(e.name)||/^(?:credentials|token).*\.json$/i.test(e.name)||e.name.startsWith(".env")&&e.name!==".env.example"){errors.push("Forbidden file "+rel);continue;}
  if(e.isDirectory()){await scan(file);continue;}
  if(!e.isFile()){errors.push("Unexpected link or special file "+rel);continue;}
  checked++;
  const bytes=await readFile(file);
  const raw=e.name==="locations.json.gz"?gunzipSync(bytes).toString("utf8"):bytes.toString("utf8"), lower=raw.toLowerCase();
  for(const m of markers)if(lower.includes(m))errors.push("Private marker in "+rel);
  if(potentialSecrets.some(pattern=>pattern.test(raw)))errors.push("Potential credential in "+rel);
 }
}

import {execFileSync} from "node:child_process";
import {existsSync} from "node:fs";
// Public maintainer attribution should use GitHub's privacy-preserving noreply.
// Other contributors retain control of the email associated with their own commits.
export function auditMaintainerHistory(root){
 if(!existsSync(resolve(root,".git")))return;
 const rows=execFileSync("git",["log","--all","--format=%H%x00%an%x00%ae%x00%cn%x00%ce"],{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim().split(/\r?\n/).filter(Boolean);
 const isMaintainer=name=>/^(?:andrea padolecchia|andreapadz24)$/i.test(name.trim());
 const isNoreply=email=>/^(?:\d+\+)?andreapadz24@users\.noreply\.github\.com$/i.test(email);
 for(const row of rows){const [sha,an,ae,cn,ce]=row.split("\0");if((isMaintainer(an)&&!isNoreply(ae))||(isMaintainer(cn)&&!isNoreply(ce)))errors.push("Maintainer email privacy violation in commit "+sha.slice(0,12));}
 const tags=execFileSync("git",["for-each-ref","--format=%(refname:short)%00%(taggername)%00%(taggeremail)","refs/tags"],{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim().split(/\r?\n/).filter(Boolean);
 for(const row of tags){const [tag,name,email]=row.split("\0");if(isMaintainer(name??"")&&!isNoreply((email??"").replace(/^<|>$/g,"")))errors.push("Maintainer email privacy violation in tag "+tag);}
}
auditMaintainerHistory(root);

await scan(root);if(errors.length){console.error(errors.join("\n"));process.exitCode=1;}else console.log("Privacy file audit passed: "+checked+" files; no forbidden storage, account metadata or configured private markers.");
