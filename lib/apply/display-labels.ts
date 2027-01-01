import { defaultCareerProfile, type CareerCopyField, type CareerCopyGroup } from "./career-profile";
import { BUILTIN_MODULES, type OverviewModule } from "./overview-layout";
import { tr } from "./i18n";
const builtinGroups=defaultCareerProfile().applicationGroups;
const builtinFields=builtinGroups.flatMap(g=>g.fields);
export const groupLabel=(g:CareerCopyGroup)=>builtinGroups.some(x=>x.id===g.id&&x.label===g.label)?tr(g.label):g.label;
export const groupDescription=(g:CareerCopyGroup)=>g.description&&builtinGroups.some(x=>x.id===g.id&&x.description===g.description)?tr(g.description):g.description;
export const fieldLabel=(f:CareerCopyField)=>builtinFields.some(x=>x.id===f.id&&x.label===f.label)?tr(f.label):f.label;
export const fieldQuestion=(f:CareerCopyField)=>builtinFields.some(x=>x.id===f.id&&x.question===f.question)?tr(f.question):f.question;
export const moduleTitle=(m:OverviewModule)=>BUILTIN_MODULES.some(x=>x.id===m.id&&x.title===m.title)?tr(m.title):m.title;

const proficiencyLevels=["Madrelingua","A1","A2","B1","B2","C1","C2","C1 autovalutato","Professionale","Fluente"];
export const proficiencyLabel=(level:string)=>proficiencyLevels.includes(level)?tr(level):level;
