import {searchGeoDataset,type Dataset,type GeoResult} from '../../lib/apply/geo-core';
let pending:Promise<Dataset>|undefined;
export async function searchGeo(params:URLSearchParams):Promise<GeoResult[]>{
 pending??=(async()=>{const resource=new URL('geo/locations.json.gz',globalThis.location.href);const cache=await caches.open('apply-static-'+BUILD_ID);const result=await cache.match(resource);if(!result?.body)throw Error('Geo snapshot missing');return JSON.parse(await new Response(result.body.pipeThrough(new DecompressionStream('gzip'))).text()) as Dataset;})().catch(e=>{pending=undefined;throw e;});return searchGeoDataset(params,await pending);
}
declare const BUILD_ID:string;
