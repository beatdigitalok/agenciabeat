import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('VERA draft workspace: authorization, provenance, safe edits and no editorial writes', async () => {
 const page = readFileSync(new URL('../redactar-preview.html',import.meta.url),'utf8');
 const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
 const source=scripts[0][1].split('const veraDraft=document.createElement')[1]?.split('let veraChatBusy=false;')[0];
 assert.ok(source);
 const ids=new Map();
 function by(id){if(!ids.has(id))ids.set(id,{value:'',hidden:true,addEventListener(k,h){this[k]=h;}});return ids.get(id);}
 let calls=[],copied='',result;
 const valid={ok:true,json:async()=>({saved:false,requires_review:true,draft:{titulo:'Propuesta',bajada:'Bajada',contenido:'Texto',pendientes:['Revisar fecha']}})};
 const workspace={prepend(x){this.child=x;}};
 new Function('document','views','by','fetch','navigator','AbortSignal','const veraDraft=document.createElement'+source)(
  {createElement:()=>({})},{vera:workspace},by,async(...x)=>{calls.push(x);return await result;},
  {clipboard:{writeText:async s=>{copied=s;}}},{timeout:()=>({})});
 const submit=()=>by('veraDraftForm').submit({preventDefault(){}});
 assert.match(workspace.child.innerHTML,/Preparar un borrador/);
 by('veraDraftSource').value='Comunicado A';
 by('veraDraftMaterial').value='Texto literal de la fuente con más de cuarenta caracteres.';
 result=valid;
 await submit();
 assert.equal(calls.length,0,'require editorial authentication');
 by('token').value='synthetic-test-only';
 await submit();
 assert.equal(by('veraDraftTitle').value,'Propuesta');
 assert.equal(by('veraDraftEvidence').textContent,by('veraDraftMaterial').value);
 by('veraDraftSource').value='Otro';
 by('veraDraftTitle').value='Edición humana';
 by('veraDraftTitle').input();
 await by('veraDraftCopy').click();
 assert.match(copied,/Edición humana/);
 assert.match(copied,/Comunicado A/);
 assert.doesNotMatch(copied,/Otro/);
 await submit();
 assert.equal(calls.length,1,'replacement requires explicit opt-in');
 by('veraDraftReplace').checked=true;
 result={ok:true,json:async()=>({saved:true})};
 await submit();
 assert.equal(by('veraDraftTitle').value,'Edición humana');
 assert.match(by('veraDraftNotice').textContent,/No se modificó/);
 let resolve;
 result=new Promise(r=>{resolve=r;});
 const pending=submit();
 by('veraDraftTitle').value='Edición durante la espera';
 by('veraDraftTitle').input();
 resolve(valid);
 await pending;
 assert.equal(by('veraDraftTitle').value,'Edición durante la espera');
 assert.equal(calls.length,3);
 for(const [url, options] of calls) {
  assert.equal(url,'https://beat-editorial-preview.beatdigitalok-bac.workers.dev/api/manual/generate');
  assert.deepEqual(Object.keys(JSON.parse(options.body)).sort(),['material','provider']);
 }
});
