import {ACTIVE,FOLLOW_UP_DAYS,daysSince,isOpportunity,romeNow,type ApplicationSummary} from "./model";

export type Preset="sent"|"active"|"meetings"|"offers"|"rejected";
export function futureInterview(app:ApplicationSummary,wall:string){return !!app.interviewAt&&app.interviewAt>=wall&&app.status!=="rejected"&&app.status!=="withdrawn";}
export function matchesPreset(app:ApplicationSummary,metric:Preset,wall:string){
 if(metric==="sent")return app.everSent;
 if(metric==="active")return !!app.status&&ACTIVE.includes(app.status);
 if(metric==="meetings")return futureInterview(app,wall);
 if(metric==="rejected")return app.status==="rejected";
 return app.status==="offer";
}
/** The UI and MCP rely on the same rules, not agent inference. */
export function followUps(applications:ApplicationSummary[],wall:string){
 return applications.flatMap(app=>{
  if(app.status==="rejected"||app.status==="withdrawn")return [];
  if(app.followUpDate)return [{app,due:app.followUpDate,explicit:true}];
  const latest=app.lastUpdated??app.appliedDate;
  if(!app.status||!ACTIVE.includes(app.status)||!latest||futureInterview(app,wall))return [];
  // A suggested follow-up becomes due seven calendar days after the last update;
  // derive the actual due date, not the date of the last activity.
  const age=daysSince(latest,wall);if(!Number.isFinite(age)||age<FOLLOW_UP_DAYS)return [];
  const day=latest.endsWith("Z")?romeNow(new Date(latest)).slice(0,10):latest.slice(0,10);
  const due=new Date(Date.parse(day)+FOLLOW_UP_DAYS*86400000).toISOString().slice(0,10);
  return [{app,due,explicit:false}];
 }).sort((a,b)=>a.due.localeCompare(b.due)||Number(b.explicit)-Number(a.explicit));
}
export function applicationQueues(applications:ApplicationSummary[],wall:string){
 const submitted=applications.filter(a=>!isOpportunity(a));
 const prospects=applications.filter(isOpportunity);
 const pending=prospects.filter(a=>a.status!=="withdrawn");
 const archived=prospects.filter(a=>a.status==="withdrawn");
 const recent=[...submitted].sort((a,b)=>(b.appliedDate??"").localeCompare(a.appliedDate??"")||b.createdAt-a.createdAt);
 const ongoing=recent.filter(a=>a.status!=="rejected"&&a.status!=="withdrawn");
 const rejected=recent.filter(a=>a.status==="rejected").sort((a,b)=>(b.lastUpdated??b.appliedDate??"").localeCompare(a.lastUpdated??a.appliedDate??""));
 const upcoming=submitted.filter(a=>futureInterview(a,wall)).sort((a,b)=>a.interviewAt!.localeCompare(b.interviewAt!));
 const reminders=followUps(submitted,wall);
 return {submitted,pending,archived,ongoing,rejected,upcoming,reminders,
  counts:{submitted:submitted.filter(a=>a.everSent).length,active:submitted.filter(a=>matchesPreset(a,"active",wall)).length,meetings:upcoming.length,offers:submitted.filter(a=>a.status==="offer").length,rejected:rejected.length,pending:pending.length,archived:archived.length,followUps:reminders.length,dueNow:reminders.filter(r=>r.due.slice(0,10)<=wall.slice(0,10)).length}};
}
