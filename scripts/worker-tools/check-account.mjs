// Validate the public routing label before publishing, without printing account data.
const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:id,APPLY_WORKERS_SUBDOMAIN:label}=process.env;
if(!token||!/^[a-f0-9]{32}$/i.test(id||''))throw Error('Missing Cloudflare environment secrets');
const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+id+'/workers/subdomain',{
 headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)
});
if(!response.ok||!label||(await response.json()).result?.subdomain!==label.toLowerCase())
 throw Error('Check the workers.dev subdomain and account permissions before deploying.');
