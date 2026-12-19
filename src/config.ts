export const SITE_URL = 'thequitbutton.app';

export const PRESENCE_THRESHOLD = 15;

export const BUCKET_MS = 5 * 60 * 1000; // 5-minute buckets
export const ROLLING_WINDOW_BUCKETS = 288; // 24 hours (288 * 5m)
export const PRUNE_AFTER_BUCKETS = 300; // 25 hours
export const RECENT_EVENTS_LIMIT = 20;

export const PRESS_SOCKET_COOLDOWN_MS = 60_000; // 1 global press per 60s per WS
export const PRESS_IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const PRESS_IP_MAX_IN_WINDOW = 5; // max 5 presses per 10 min per ipHash

export const SIGNAL_MERGE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes in-place upsert window
export const ENRICH_IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const ENRICH_IP_MAX_IN_WINDOW = 10; // max 10 enrichment updates per 10 min per ipHash

export const SENT_IP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
export const SENT_IP_MAX_IN_WINDOW = 2; // max 2 sent confirmations per 24h per ipHash

export const MAX_PAYLOAD_BYTES = 256;
export const HOLD_CONFIRM_MS = 1500;

export const SPIKE_THRESHOLD_PER_SEC = 10;
export const SPIKE_COALESCE_MS = 500;
export const SPIKE_MAX_TICKER_PER_SEC = 4;
export const PRESENCE_BROADCAST_COOLDOWN_MS = 2000;
