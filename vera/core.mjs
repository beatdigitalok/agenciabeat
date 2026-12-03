// VERA: deterministic skill coordinator. No network or credentials in this module.
export function createVera({skills, readPolicy, record}) {
  if(typeof readPolicy!=='function'||typeof record!=='function') throw new Error('Missing policy or audit adapter');
  const registry = new Map(Object.entries(skills));
  let running=false;
  return Object.freeze({
    async execute(name,input,context={}) {
      if(running) return {ok:false,reason:'busy'};
      const skill=registry.get(name);
      if(!skill||typeof skill.run!=='function') return {ok:false,reason:'unknown_skill'};
      running=true;
      try {
        const policy=await readPolicy();
        if(!policy||policy.environment!=='preview'||policy.stopped!==false) return {ok:false,reason:'blocked'};
        if(!['manual','supervised'].includes(policy.mode)) return {ok:false,reason:'mode_blocked'};
        if(context.automatic===true&&(policy.mode!=='supervised'||policy.enabled!==true)) return {ok:false,reason:'automation_disabled'};
        if(!['read','prepare','draft'].includes(skill.effect)) return {ok:false,reason:'effect_blocked'};
        if(skill.effect==='draft'&&(policy.draftWrites!==true||context.automatic!==true&&context.approved!==true)) return {ok:false,reason:'approval_required'};
        await record({agent:'VERA',skill:name,state:'started'});
        const result=await skill.run(input);
        const ok=result?.ok===true;
        await record({agent:'VERA',skill:name,state:ok?'confirmed':'unconfirmed'});
        return {ok,result};
      } catch {
        try {await record({agent:'VERA',skill:name,state:'error_or_uncertain'});} catch {}
        return {ok:false,reason:'error_or_uncertain'};
      } finally {running=false;}
    }
  });
}
