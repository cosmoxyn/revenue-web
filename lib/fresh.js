import { meta } from "./db";

// When the Mac last copied data (meta/last_sync, written by pipeline1/mongo_sync.py) and the TRUE loop state.
export const STALE_MIN = 15; // header turns red after this
const HEARTBEAT_MAX_MIN = 60; // loop "running" with an older heartbeat = stopped

export const minutesSince = (iso, now = Date.now()) => {
  const t = Date.parse(iso || "");
  return isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 60000));
};

export async function lastSync() {
  const [ls, st] = await Promise.all([meta("last_sync"), meta("status")]);
  const at = [ls.at, st.synced_at].filter(Boolean).sort().pop() || null; // newest of both
  const loop = ls.loop || { flag_running: st.loop_running, heartbeat: st.loop_heartbeat || st.synced_at };
  const hb = minutesSince(loop.heartbeat);
  const running = Boolean(loop.flag_running) && loop.pid_alive !== false && hb != null && hb < HEARTBEAT_MAX_MIN;
  return { at, full_at: ls.full_at || st.synced_at || null, outreach_at: ls.outreach_at || null, loop: { ...loop, running, heartbeat_min: hb },
    paused: ls.paused_sources || st.paused_sources || {}, li_last_check: ls.li_last_check || null };
}
