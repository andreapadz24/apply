import {readFile} from "node:fs/promises";
import {gunzip} from "node:zlib";
import {promisify} from "node:util";
import {fileURLToPath} from "node:url";
import {searchGeoDataset,type Dataset,type GeoResult} from "../lib/apply/geo-core";
export type {GeoResult} from "../lib/apply/geo-core";
let pending:Promise<Dataset>|undefined;
const unzip=promisify(gunzip);
function dataset(){
  pending??=readFile(fileURLToPath(new URL("./geo/locations.json.gz",import.meta.url))).then(unzip).then(b=>JSON.parse(b.toString("utf8")) as Dataset).catch(error=>{pending=undefined;throw error;});
  return pending;
}

export async function searchGeo(params:URLSearchParams):Promise<GeoResult[]>{return searchGeoDataset(params,await dataset());}
