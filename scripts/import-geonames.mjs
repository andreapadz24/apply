// Rebuild the local, read-only location index from official GeoNames dumps.
import {readFile,mkdir,writeFile,lstat} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL("../",import.meta.url));
if(process.argv.length!==2)throw new Error("This importer accepts no path arguments. Place the three official files in .geo-import/ at the checkout root.");
const input=resolve(root,".geo-import");
const info=await lstat(input);if(!info.isDirectory()||info.isSymbolicLink())throw new Error("Expected a regular .geo-import directory.");
const norm=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const names=["cities500.txt","countryInfo.txt","admin1CodesASCII.txt"];
const sources=Object.fromEntries(await Promise.all(names.map(async name=>{const file=resolve(input,name),info=await lstat(file);if(!info.isFile()||info.isSymbolicLink())throw new Error("Expected a regular input file: "+name);return [name,await readFile(file)];})));
const rows=name=>sources[name].toString("utf8").replace(/^\uFEFF/,"").split(/\r?\n/).filter(s=>s&&!s.startsWith("#")).map(s=>s.split("\t"));
const regions=Object.fromEntries(rows("admin1CodesASCII.txt").map(r=>[r[0],r[1]]));
const countries=Object.fromEntries(rows("countryInfo.txt").filter(r=>/^[A-Z]{2}$/.test(r[0])).map(r=>[r[0],r[4]]));
const cities=[];
for(const r of rows("cities500.txt")){
 const [id,name,ascii,aliases,,,,,country,,admin1,,,,population]=r;
 if(!id||!name||!/^[A-Z]{2}$/.test(country??""))continue;
 const keys=[...new Set([name,ascii,...(aliases??"").split(",")].filter(s=>s&&s.length<=120&&!/^https?:/i.test(s)).map(norm).filter(s=>s.length>=1))];
 cities.push([Number(id),name,country,admin1||"",Number(population)||0,keys]);
 countries[country]??=country;
}
cities.sort((a,b)=>a[0]-b[0]);
const dataset={countries,regions,cities};
const content=Buffer.from(JSON.stringify(dataset),"utf8");
const out=resolve(root,"geo");await mkdir(out,{recursive:true});
await writeFile(resolve(out,"locations.json.gz"),gzipSync(content,{level:9}));
const meta={source:"https://download.geonames.org/export/dump/",license:"CC BY 4.0",snapshot:new Date().toISOString().slice(0,10),cities:cities.length,countries:Object.keys(countries).length,inputSHA256:Object.fromEntries(names.map(name=>[name,createHash("sha256").update(sources[name]).digest("hex")])),uncompressedSHA256:createHash("sha256").update(content).digest("hex")};
await writeFile(resolve(out,"metadata.json"),JSON.stringify(meta,null,2)+"\n");
console.log(meta);
