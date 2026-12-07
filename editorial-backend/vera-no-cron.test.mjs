import test from 'node:test';
import assert from 'node:assert/strict';
import veraQaWorker from './worker-vera-qa.mjs';

test('VERA QA scheduled never dispatches RSS or Blogger regardless of inherited flags', async () => {
  const forbiddenFetch = globalThis.fetch;
  let outbound = 0;
  globalThis.fetch = async () => { outbound++; throw Error('Scheduled network call forbidden'); };
  try {
    for (const flags of [
      {RSS_AUTOMATION_ENABLED:'true',BLOGGER_DRAFT_WRITES_ENABLED:'true',BLOGGER_CENTRAL_CONTROL_ENABLED:'false'},
      {RSS_AUTOMATION_ENABLED:'true',BLOGGER_DRAFT_WRITES_ENABLED:'true',BLOGGER_CENTRAL_CONTROL_ENABLED:'true'},
      {RSS_AUTOMATION_ENABLED:'false',BLOGGER_DRAFT_WRITES_ENABLED:'false'}
    ]) {
      const env={ENVIRONMENT:'preview',...flags};
      await veraQaWorker.scheduled({cron:'*/15 * * * *'},env,{waitUntil:()=>{throw Error('Unexpected job')}});
    }
    assert.equal(outbound,0);
    assert.equal(typeof veraQaWorker.fetch,'function');
  } finally { globalThis.fetch=forbiddenFetch; }
});
