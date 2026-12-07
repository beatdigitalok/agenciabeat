// VERA conversational planner. Plans are proposals, never execution authority.
export async function planVera({message,allowedSkills,env,fetcher=fetch}) {
 if(typeof message!=='string'||!message.trim()||message.length>4000) throw Error('Mensaje inválido');
 if(!Array.isArray(allowedSkills)||!allowedSkills.every(x=>typeof x==='string'&&/^[a-z_]{1,50}$/.test(x))) throw Error('Skills inválidas');
 if(env.ENVIRONMENT!=='preview'||!env.GROQ_API_KEY||!env.GROQ_MODEL) throw Error('Inteligencia QA no configurada');
 const response=await fetcher('https://api.groq.com/openai/v1/chat/completions',{
 method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},
 signal:AbortSignal.timeout(20000),
 body:JSON.stringify({model:env.GROQ_MODEL,temperature:0.2,response_format:{type:'json_object'},messages:[
 {role:'system',content:'Sos VERA, agente editorial femenina de Agencia Beat. Hablá en español argentino, profesional y resolutiva. Este chat SOLO dispone del texto del usuario y una lista de habilidades: NO recibe el estado en vivo de la redacción, noticias, estadísticas, campañas, publicaciones ni resultados de herramientas. Si te preguntan cómo está funcionando Agencia Beat, contestá que todavía no consultaste sus datos y proponé una consulta autorizada cuando exista la habilidad. NUNCA afirmes eficiencia, entregas, cantidad de noticias, éxito, errores, actividad actual ni estado operativo sin evidencias proporcionadas en el contexto. Diferenciá siempre propuesta de ejecución. No inventes resultados ni afirmes haber ejecutado acciones. Proponé como máximo una habilidad autorizada o null. No publiques ni solicites credenciales. Respondé JSON con reply (texto), skill (nombre o null). Habilidades disponibles: '+JSON.stringify(allowedSkills)},
 {role:'user',content:message}]})});
 if(!response.ok) throw Error('Servicio de inteligencia no disponible');
 const data=await response.json();
 const plan=JSON.parse(data.choices[0].message.content);
 if(typeof plan.reply!=='string'||!plan.reply.trim()||plan.reply.length>4000||!(plan.skill===null||allowedSkills.includes(plan.skill))) throw Error('Propuesta inválida');
 return {reply:plan.reply,skill:plan.skill,requiresExecutionCheck:true};
}
