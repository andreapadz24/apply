import {fileURLToPath} from "node:url";
import {resolve,join,relative,isAbsolute,sep} from "node:path";
import {homedir,platform,tmpdir} from "node:os";
import {existsSync,realpathSync} from "node:fs";
const entry=fileURLToPath(new URL("../dist/mcp.mjs",import.meta.url));
if(!existsSync(entry))throw Error("Run npm run build first.");
const args=process.argv.slice(2);
const enable=args.includes("--write");
const dataIndex=args.indexOf("--data-dir");
if(dataIndex>=0&&!args[dataIndex+1])throw Error("--data-dir requires a path");
const home=homedir();
const defaultDir=platform()==="win32"?join(process.env.LOCALAPPDATA||join(home,"AppData","Local"),"Apply"):platform()==="darwin"?join(home,"Library","Application Support","Apply"):join(process.env.XDG_DATA_HOME||join(home,".local","share"),"apply");
const dataDir=resolve(dataIndex>=0?args[dataIndex+1]:(process.env.APPLY_DATA_DIR||defaultDir));
// Some MCP hosts intentionally inherit only a minimal environment. Explicit
// archive and (for temporary test archives) OS temp paths keep UI and agent
// aligned without passing the rest of the user's environment or credentials.
const env={APPLY_MCP_WRITE:enable?"1":"0",APPLY_DATA_DIR:dataDir};
const underTemp=root=>{const rel=relative(root,dataDir);return rel&&!isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+sep)};
if(underTemp(resolve(tmpdir()))||underTemp(realpathSync.native(tmpdir()))){
 if(platform()==="win32"){env.TEMP=tmpdir();env.TMP=tmpdir();}else env.TMPDIR=tmpdir();
}
const config={command:process.execPath,args:[entry],env};
if(args.includes("--codex")){
 console.log('[mcp_servers.apply]\ncommand = '+JSON.stringify(config.command)+'\nargs = '+JSON.stringify(config.args)+'\n\n[mcp_servers.apply.env]\n'+Object.entries(env).map(([k,v])=>k+' = '+JSON.stringify(v)).join("\n"));
}else console.log(JSON.stringify({mcpServers:{apply:config}},null,2));
