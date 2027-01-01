export type InstallContext={mobileEdition:boolean;standalone:boolean;dismissed:boolean;platform:string;userAgent:string;maxTouchPoints:number};
export function shouldShowAppleInstallAdvice(context:InstallContext):boolean{
 if(!context.mobileEdition||context.standalone||context.dismissed)return false;
 return /iPhone|iPad|iPod/i.test(context.userAgent)||context.platform==='MacIntel'&&context.maxTouchPoints>1;
}
