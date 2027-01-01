declare const __APPLY_MOBILE__: boolean;
export const mobileEdition=typeof __APPLY_MOBILE__==='boolean'&&__APPLY_MOBILE__;
export const appUrl=(path:string)=>mobileEdition?new URL(path.replace(/^\//,''),document.baseURI).href:'/'+path.replace(/^\//,'');

declare const __APPLY_REPO__:string;
export const personalProject=typeof __APPLY_REPO__==='string'?__APPLY_REPO__:'';
export const githubRepo='https://github.com/'+(personalProject||'andreapadz24/apply');
export const desktopDownload=githubRepo+(personalProject&&personalProject.toLowerCase()!=='andreapadz24/apply'?'/actions/workflows/personal.yml':'/releases');
