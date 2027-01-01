// Both packages in a personal build must use exactly the same GitHub project and relay.
// Only public routing metadata belongs in the client. Never read deployment secrets here.
export function distribution(env){
 const project=env.APPLY_GITHUB_PROJECT;
 if(!project){
  if(env.APPLY_WORKERS_SUBDOMAIN||env.APPLY_REPOSITORY_ID)throw Error('Missing GitHub project');
  return {endpoint:'',mobile:'https://andreapadz24.github.io/apply/'};
 }
 const [owner,repo,...extra]=project.split('/');
 const label=/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i;
 if(!label.test(owner)||owner.includes('--')||!/^apply$/i.test(repo)||extra.length)
  throw Error('Use a GitHub fork named apply');
 const origin='https://'+owner.toLowerCase()+'.github.io';
 const mobile=origin+'/'+repo+'/';
 const sub=env.APPLY_WORKERS_SUBDOMAIN;
 if(!sub)return {endpoint:'',mobile};
 if(!label.test(sub)||!/^\d{1,15}$/.test(env.APPLY_REPOSITORY_ID||''))
  throw Error('Expected the workers.dev subdomain label and numeric GitHub repository ID');
 const worker='apply-'+env.APPLY_REPOSITORY_ID;
 return {endpoint:'wss://'+worker+'.'+sub.toLowerCase()+'.workers.dev',origin,worker,mobile};
}
