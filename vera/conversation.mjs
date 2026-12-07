import {createVera} from './core.mjs';
import {planVera} from './planner.mjs';

// Server-side adapter. The host must authenticate requests and supply trusted policy.
export function createVeraConversation({skills,readPolicy,record,env,fetcher=fetch}) {
 const coordinator=createVera({skills,readPolicy,record});
 const allowedSkills=Object.keys(skills);
 return Object.freeze({
  async converse(message) {
   const policy=await readPolicy();
   if(env.ENVIRONMENT!=='preview'||policy?.environment!=='preview'||policy.stopped!==false) return {ok:false,reason:'blocked'};
   const proposal=await planVera({message,allowedSkills,env,fetcher});
   return {ok:true,proposal,executed:false};
  },
  async executeConfirmed({skill,input,confirmed}) {
   if(confirmed!==true) return {ok:false,reason:'confirmation_required'};
   return coordinator.execute(skill,input,{approved:true,automatic:false});
  }
 });
}
