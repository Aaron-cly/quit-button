# Project Rules

## Local Development Server & Phone Access

When starting the local dev servers for this project:

1. **Start both the worker and Vite:**
   - Run `npm run dev:worker` so `wrangler dev` listens on `127.0.0.1:8787` (required for `/api` and `/ws` proxies in `vite.config.ts`).
   - Run `npm run dev -- --host` so Vite binds to all network interfaces instead of only `[::1]`, allowing access from a phone on the same Wi-Fi network as well as `127.0.0.1` / `localhost`.
2. **Share the LAN URL for phone testing:**
   - Check the machine's Wi-Fi IP (e.g. `ipconfig getifaddr en0`) and share `http://<LAN-IP>:<port>/` (using the `Network:` port printed by Vite) along with the local URL.
