import test from 'node:test';
import assert from 'node:assert/strict';
import {createVeraBridge} from '../vera/bridge.mjs';
import {planVera} from '../vera/planner.mjs';
import {createVera} from '../vera/core.mjs';

const QA='https://tqxbwgirsytlplmxswyt.supabase.co';
const baseEnv={ENVIRONMENT:'preview',SUPABASE_PREVIEW_URL:QA,SUPABASE_PREVIEW_SERVICE_KEY:'synthetic-test-only'};
function mockedBridge(stopped=true){
 const events=[],queries=[];
 const policy={environment:'preview',mode:'manual',stopped,enabled:false,draft_writes:false};
 const fetcher=async (url,options={})=>{
  const path=String(url);queries.push(path);
  const data=path.includes('/vera_policy_preview?')?[policy]:
   path.endsWith('/vera_audit_preview')?(events.push(JSON.parse(options.body)),[]):
   path.includes('/beat_manual_preview?')?[
    {titulo:'Noticia de prueba',estado:'borrador',categoria:'sociedad'},
    {titulo:'Nota a revisar',estado:'revision',categoria:'judiciales'}]:
   path.includes('/beat_rss_sources_preview?')?[{active:true},{active:false}]:null;
  if(data===null)throw Error('Unexpected request '+path);
  return {ok:true,json:async()=>data};
 };
 return {bridge:createVeraBridge({env:baseEnv,fetcher}),events,queries};
}
test('VERA starts stopped and blocks editorial reads',async()=>{
 const {bridge,events,queries}=mockedBridge(true);
 const status=await bridge.status();assert.equal(status.policy.stopped,true);
 const result=await bridge.briefing();assert.equal(result.ok,false);assert.equal(result.reason,'blocked');
 assert.equal(events.length,0);
 assert.equal(queries.filter(x=>x.includes('beat_manual_preview')).length,0);
});
test('read-only editorial skill has grounded totals and audit',async()=>{
 const {bridge,events}=mockedBridge(false);
 const result=await bridge.briefing();
 assert.equal(result.ok,true);assert.equal(result.result.counts.borradores,1);
 assert.equal(result.result.counts.revision,1);assert.equal(result.result.feeds_active,1);
 assert.deepEqual(events.map(x=>x.state),['started','confirmed']);
});
test('production and alternate Supabase fail closed',()=>{
 assert.throws(()=>createVeraBridge({env:{...baseEnv,ENVIRONMENT:'production'}}));
 assert.throws(()=>createVeraBridge({env:{...baseEnv,SUPABASE_PREVIEW_URL:'https://opnuuhnjdbczevvgtnbw.supabase.co'}}));
});
test('Groq may propose only an allowlisted skill; never executes',async()=>{
 let executions=0;
 const fetcher=async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Puedo consultar las noticias.',skill:'resumen_editorial'})}}]})});
 const proposal=await planVera({message:'¿Qué noticias tenemos?',allowedSkills:['resumen_editorial'],env:{ENVIRONMENT:'preview',GROQ_API_KEY:'fake',GROQ_MODEL:'test'},fetcher});
 assert.equal(proposal.skill,'resumen_editorial');assert.equal(proposal.requiresExecutionCheck,true);assert.equal(executions,0);
 await assert.rejects(()=>planVera({message:'Publicá',allowedSkills:['resumen_editorial'],env:{ENVIRONMENT:'preview',GROQ_API_KEY:'fake',GROQ_MODEL:'test'},fetcher:async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'Listo',skill:'publicar'})}}]})})}));
});
test('effect publish remains forbidden even with approval',async()=>{
 let called=false;const runner=createVera({skills:{publicar:{effect:'publish',run:async()=>{called=true;return {ok:true}}}},readPolicy:async()=>({environment:'preview',stopped:false,mode:'manual',enabled:false,draftWrites:false}),record:async()=>{}});
 assert.equal((await runner.execute('publicar',{},{approved:true})).reason,'effect_blocked');assert.equal(called,false);
});
test('prevent simultaneous work within the same coordinator instance',async()=>{
 let release;const gate=new Promise(resolve=>{release=resolve});const audit=[];
 const runner=createVera({skills:{consulta:{effect:'read',run:async()=>{await gate;return {ok:true}}}},readPolicy:async()=>({environment:'preview',stopped:false,mode:'manual'}),record:async(e)=>audit.push(e)});
 const first=runner.execute('consulta',{});await Promise.resolve();const second=await runner.execute('consulta',{});
 assert.equal(second.reason,'busy');release();assert.equal((await first).ok,true);
 assert.deepEqual(audit.map(x=>x.state),['started','confirmed']);
});

test('VERA planner discloses lack of live editorial context to Groq', async()=>{
 let instruction='';
 const fetcher=async (_url,options)=>{
  const body=JSON.parse(options.body);
  instruction=body.messages.find(m=>m.role==='system').content;
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({reply:'No consulté los datos de Agencia Beat. Puedo proponer un resumen editorial.',skill:'resumen_editorial'})}}]})};
 };
 const result=await planVera({message:'¿Cómo está funcionando Agencia Beat?',allowedSkills:['resumen_editorial'],env:{ENVIRONMENT:'preview',GROQ_API_KEY:'fake',GROQ_MODEL:'test'},fetcher});
 assert.match(instruction,/NO recibe el estado en vivo/);
 assert.match(instruction,/sin evidencias/);
 assert.equal(result.requiresExecutionCheck,true);
});
