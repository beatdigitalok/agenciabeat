import {createVera} from './core.mjs';
import {createVeraMemory} from './memory.mjs';

// Uses only existing preview Worker credentials, never browser-provided credentials.
export function createVeraBridge({env,fetcher=fetch}) {
 if(env.ENVIRONMENT!=='preview'||
    env.SUPABASE_PREVIEW_URL!=='https://tqxbwgirsytlplmxswyt.supabase.co'||
    !env.SUPABASE_PREVIEW_SERVICE_KEY) throw Error('VERA preview only');
 const memory=createVeraMemory({env:{
  ENVIRONMENT:'preview',
  VERA_SUPABASE_URL:env.SUPABASE_PREVIEW_URL,
  VERA_SUPABASE_SERVICE_KEY:env.SUPABASE_PREVIEW_SERVICE_KEY
 },fetcher});
 const base=env.SUPABASE_PREVIEW_URL+'/rest/v1/';
 async function read(path) {
  const r=await fetcher(base+path,{method:'GET',headers:{
   apikey:env.SUPABASE_PREVIEW_SERVICE_KEY,
   authorization:'Bearer '+env.SUPABASE_PREVIEW_SERVICE_KEY
  }});
  if(!r.ok) throw Error('Consulta QA no disponible');
  return r.json();
 }
 const skills={
  resumen_editorial:{effect:'read',run:async()=>{
   const [news,feeds]=await Promise.all([
    read('beat_manual_preview?sitio_id=eq.agenciabeat&deleted_at=is.null&select=id,titulo,estado,categoria,updated_at&order=updated_at.desc&limit=100'),
    read('beat_rss_sources_preview?sitio_id=eq.agenciabeat&select=nombre,active,auto_enabled&limit=100')
   ]);
   if(!Array.isArray(news)||!Array.isArray(feeds))throw Error('Datos QA inválidos');
   return {ok:true,total:news.length,counts:{
    borradores:news.filter(x=>x.estado==='borrador').length,
    revision:news.filter(x=>x.estado==='revision').length,
    publicados_qa:news.filter(x=>x.estado==='publicado').length
   },recent:news.slice(0,5).map(x=>({titulo:x.titulo,categoria:x.categoria,estado:x.estado})),
   feeds:feeds.length,feeds_active:feeds.filter(x=>x.active===true).length,
   note:news.length===100?'Conteo parcial: límite de 100 registros':'Datos del entorno QA'};
  }}
 };
 const runner=createVera({skills,readPolicy:memory.readPolicy,record:memory.record});
 return Object.freeze({
  async status(){return {agent:'VERA',policy:await memory.readPolicy(),skills:Object.keys(skills)};},
  async briefing(){return runner.execute('resumen_editorial',{}, {automatic:false});},
  // Authenticated chat may read aggregate QA context while skills remain stopped.
  // No drafts, names, article bodies, secrets or editorial writes leave the server.
  async chatContext(){
   const [news,feeds]=await Promise.all([
    read('beat_manual_preview?sitio_id=eq.agenciabeat&deleted_at=is.null&select=estado&limit=101'),
    read('beat_rss_sources_preview?sitio_id=eq.agenciabeat&select=active&limit=101')
   ]);
   if(!Array.isArray(news)||!Array.isArray(feeds))throw Error('Contexto QA inválido');
   const limitedNews=news.slice(0,100),limitedFeeds=feeds.slice(0,100);
   return Object.freeze({
    environment:'preview',source:'Supabase QA',read_only:true,
    news_sampled:limitedNews.length,news_partial:news.length>100,
    drafts:limitedNews.filter(x=>x.estado==='borrador').length,
    in_review:limitedNews.filter(x=>x.estado==='revision').length,
    published_qa:limitedNews.filter(x=>x.estado==='publicado').length,
    feeds_sampled:limitedFeeds.length,feeds_partial:feeds.length>100,
    feeds_active:limitedFeeds.filter(x=>x.active===true).length
   });
  }
 });
}
