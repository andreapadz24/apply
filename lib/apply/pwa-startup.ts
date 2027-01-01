/** Reject instead of waiting forever when an install is rejected or cannot finish. */
export function deadline<T>(task:Promise<T>,ms:number,error:string):Promise<T>{
 return new Promise<T>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(error)),ms);task.then(value=>{clearTimeout(timer);resolve(value);},cause=>{clearTimeout(timer);reject(cause);});});
}
export function waitForVerifiedController(container:Pick<ServiceWorkerContainer,'controller'|'addEventListener'|'removeEventListener'>,registration:Pick<ServiceWorkerRegistration,'installing'|'waiting'|'active'|'addEventListener'|'removeEventListener'>,timeout=60000):Promise<void>{
 const controlled=()=>!!container.controller&&container.controller===registration.active;
 if(controlled())return Promise.resolve();
 return new Promise((resolve,reject)=>{
  let worker:ServiceWorker|null=null,finished=false;
  const cleanup=()=>{clearTimeout(timer);clearInterval(poll);container.removeEventListener('controllerchange',inspect);registration.removeEventListener('updatefound',inspect);worker?.removeEventListener('statechange',inspect);};
  const finish=(error?:Error)=>{if(finished)return;finished=true;cleanup();error?reject(error):resolve();};
  const inspect=()=>{
   if(controlled()){finish();return;}
   const pending=registration.installing;
   if(pending&&pending!==worker){
    worker?.removeEventListener('statechange',inspect);
    worker=pending;
    worker.addEventListener('statechange',inspect);
   }
   if(worker?.state==='redundant'&&!registration.active&&!registration.waiting&&!pending)finish(Error('Apply installation failed'));
  };
  const timer=setTimeout(()=>finish(Error('Apply installation timed out')),timeout),poll=setInterval(inspect,200);
  container.addEventListener('controllerchange',inspect);registration.addEventListener('updatefound',inspect);inspect();
 });
}
