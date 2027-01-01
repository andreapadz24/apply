import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,mkdir,writeFile,readFile,symlink,rm,chmod,lstat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

function rejected(dir){
 return new Promise((resolvePromise,reject)=>{
  const child=spawn(process.execPath,[resolve("dist/server.mjs")],{env:{...process.env,APPLY_DATA_DIR:dir},stdio:["ignore","ignore","pipe"]});
  let error="";child.stderr.on("data",b=>{error+=b});
  const timer=setTimeout(()=>{child.kill();reject(Error("Unsafe data path was not rejected"));},5000);
  child.once("error",e=>{clearTimeout(timer);reject(e)});
  child.once("exit",code=>{clearTimeout(timer);try{assert.notEqual(code,0);resolvePromise(error)}catch(e){reject(e)}});
 });
}
test("Unsafe data directories and symbolic links fail closed without modifying unrelated files",async()=>{
 const root=await mkdtemp(join(tmpdir(),"apply-path-test-"));
 try{
  assert.match(await rejected("relative-unsafe"),/absolute path/i);
  const unrelated=join(root,"unrelated");await mkdir(unrelated,{mode:0o700});await writeFile(join(unrelated,"keep.txt"),"do not touch");
  assert.match(await rejected(unrelated),/empty dedicated directory/i);
  assert.equal(await readFile(join(unrelated,"keep.txt"),"utf8"),"do not touch");
  await assert.rejects(lstat(join(unrelated,"apply.sqlite")),{code:"ENOENT"});
  const target=join(root,"target");await mkdir(target,{mode:0o700});
  const linked=join(root,"linked");await symlink(target,linked,process.platform==="win32"?"junction":"dir");
  assert.match(await rejected(linked),/real local directory|symlink/i);
  await assert.rejects(lstat(join(target,"apply.sqlite")),{code:"ENOENT"});
  if(process.platform!=="win32"){
   const shared=join(root,"shared");await mkdir(shared);await chmod(shared,0o755);
   assert.match(await rejected(shared),/must be private/i);
   assert.equal((await lstat(shared)).mode&0o777,0o755);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
