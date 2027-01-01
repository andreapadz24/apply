import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
const built=await build({entryPoints:["lib/apply/raster-preview.ts"],bundle:true,format:"esm",platform:"node",write:false});
const {rasterMime,rasterPreviewBlob,socialPreviewBlob}=await import("data:text/javascript;base64,"+Buffer.from(built.outputFiles[0].text).toString("base64"));
const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDfoAAAAASUVORK5CYII=";
test("Preview bytes are validated and MIME is chosen from the raster signature",async()=>{
 const b=Buffer.from(png,"base64");
 assert.equal(rasterMime(b),"image/png");
 assert.equal((await rasterPreviewBlob(new Blob([b],{type:"text/html"}))).type,"image/png");
 await assert.rejects(rasterPreviewBlob(new Blob(["<svg onload='alert(1)'/>"],{type:"image/png"})));
 await assert.rejects(rasterPreviewBlob(new Blob(["<html>"],{type:"image/svg+xml"})));
 assert.equal(socialPreviewBlob("data:image/png;base64,"+png).type,"image/png");
 for(const bad of ["javascript:alert(1)","https://example.invalid/icon.png","data:image/svg+xml;base64,PHN2Zy8+","data:image/jpeg;base64,"+png])assert.throws(()=>socialPreviewBlob(bad));
});
