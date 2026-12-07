import editorialWorker from './worker-cloudflare-preview.mjs';

// VERA QA: hard stop for ALL scheduled execution, regardless of inherited
// RSS_AUTOMATION_ENABLED, BLOGGER_DRAFT_WRITES_ENABLED or other Worker bindings.
// Deliberately separate entrypoint so legacy editorial QA stays unchanged.
const veraQaWorker = {
  ...editorialWorker,
  async scheduled() {
    // No cron effects in VERA QA. Manual authenticated HTTP routes remain.
    return;
  }
};
export default veraQaWorker;
