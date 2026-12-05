// QA-only persistence adapter. Never accept database URLs or credentials from chat.
export function createVeraMemory({env,fetcher=fetch}) {
 const base='https://tqxbwgirsytlplmxswyt.supabase.co/rest/v1/';
 if(env.ENVIRONMENT!=='preview'||env.VERA_SUPABASE_URL!=='https://tqxbwgirsytlplmxswyt.supabase.co'||!env.VERA_SUPABASE_SERVICE_KEY) throw Error('VERA QA database not configured');
 async function request(path,options={}) {
  const response=await fetcher(base+path,{...options,headers:{apikey:env.VERA_SUPABASE_SERVICE_KEY,Authorization:'Bearer '+env.VERA_SUPABASE_SERVICE_KEY,'Content-Type':'application/json',...options.headers}});
  if(!response.ok) throw Error('VERA memory unavailable');
  return response;
 }
 return Object.freeze({
  async readPolicy(){
   const rows=await (await request('vera_policy_preview?id=eq.true&select=environment,mode,stopped,enabled,draft_writes')).json();
   if(!Array.isArray(rows)||rows.length!==1) throw Error('Missing policy');
   const p=rows[0];
   return {environment:p.environment,mode:p.mode,stopped:p.stopped,enabled:p.enabled,draftWrites:p.draft_writes};
  },
  async record({agent,skill,state}){
   if(agent!=='VERA'||!/^[a-z_]{1,50}$/.test(skill)||!['started','confirmed','unconfirmed','error_or_uncertain'].includes(state)) throw Error('Invalid audit event');
   await request('vera_audit_preview',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({agent,skill,state})});
  }
 });
}
