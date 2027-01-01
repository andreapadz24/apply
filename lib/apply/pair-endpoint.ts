declare const __APPLY_PAIR_SERVICE__:string;
const bundled=typeof __APPLY_PAIR_SERVICE__==='string'?__APPLY_PAIR_SERVICE__:'';
export const personalEndpoint=!bundled&&typeof document!=='undefined'
 ?document.querySelector<HTMLMetaElement>('meta[name="apply-service"]')?.content||'':'';
export const endpoint=bundled||personalEndpoint;
