declare const __APPLY_BUILD_ID__: string;
declare const __APPLY_VERSION__: string;
export const currentBuild = {version: typeof __APPLY_VERSION__ === 'string' ? __APPLY_VERSION__ : 'development', build: typeof __APPLY_BUILD_ID__ === 'string' ? __APPLY_BUILD_ID__ : ''};
export type BuildInfo = {version:string; build:string};
export function parseBuild(value:unknown):BuildInfo|null {
  if (!value || typeof value !== 'object') return null;
  const {version,build}=value as Partial<BuildInfo>;
  return typeof version==='string' && /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version) && typeof build==='string' && /^[a-f0-9]{64}$/.test(build) ? {version,build} : null;
}
export function availableUpdate(value:unknown, current:BuildInfo=currentBuild):BuildInfo|null {
  const next=parseBuild(value);
  return next && current.build && next.build!==current.build ? next : null;
}
