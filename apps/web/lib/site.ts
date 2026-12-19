/** Origin for canonical URLs and JSON-LD. The demo runs on this machine only. */
export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3200").replace(/\/$/, "");
