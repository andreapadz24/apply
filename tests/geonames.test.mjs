import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
test("Offline GeoNames snapshot integrity and importer path guard",async()=>{
 const meta=JSON.parse(await readFile(new URL("../geo/metadata.json",import.meta.url),"utf8"));
 const bytes=gunzipSync(await readFile(new URL("../geo/locations.json.gz",import.meta.url)));
 assert.equal(createHash("sha256").update(bytes).digest("hex"),meta.uncompressedSHA256);
 const d=JSON.parse(bytes.toString("utf8"));assert.equal(d.cities.length,meta.cities);assert.equal(Object.keys(d.countries).length,meta.countries);assert.ok(d.cities.length>230000);
 assert.ok(d.cities.every(r=>Object.hasOwn(d.countries,r[2])&&r[5].length>0));
 const result=spawnSync(process.execPath,[fileURLToPath(new URL("../scripts/import-geonames.mjs",import.meta.url)),"../../unrelated-directory"],{encoding:"utf8"});
 assert.notEqual(result.status,0);assert.match(result.stderr,/accepts no path arguments/);
});
