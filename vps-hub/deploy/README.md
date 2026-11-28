# Deploying the Real-Time VPS Hub & Agents

## 1. Local Quick Test (Before Deploying to a Hub VPS)

Start the Hub locally (open mode on `127.0.0.1:8787`):

```bash
npm run vps-hub
```

Start the Dashboard in another terminal and open **VPS Hub (Live)** in the sidebar:

```bash
npm run dashboard
```

Optional: spin up a local test agent pointing at your local Hub:

```bash
# 1. Register a local test server
curl -s -X POST http://127.0.0.1:8787/api/servers/register \
  -H 'Content-Type: application/json' \
  -d '{"id":"local-dev","name":"Local Dev Mac","tags":["dev"]}'

# 2. Run the agent with the returned agentToken
VPS_HUB_URL=ws://127.0.0.1:8787/ws/agent \
VPS_AGENT_ID=local-dev \
VPS_AGENT_TOKEN="<RETURNED_AGENT_TOKEN>" \
VPS_PROJECT_ROOT="$PWD" \
VPS_STATE_DIR="/tmp/vps-agent-dev" \
npm run vps-agent
```

---

## 2. Production Deployment on a Dedicated Hub VPS (24/7)

1. Point a DNS `A` record (e.g. `hub.yourdomain.com`) to your dedicated Hub VPS IP.
2. On the Hub VPS, install Node.js 22+ and [Caddy](https://caddyserver.com/docs/install), then clone this repo into `/root/book_listing_automator` and run:
   ```bash
   npm --prefix /root/book_listing_automator/vps-hub install --omit=dev
   # Optional: also build static dashboard to host it directly from the Hub VPS
   npm --prefix /root/book_listing_automator/dashboard install
   VITE_VPS_HUB_URL=https://hub.yourdomain.com npm --prefix /root/book_listing_automator/dashboard run build
   ```
3. Create `/etc/vps-hub/env` (`chmod 600 /etc/vps-hub/env`):
   ```ini
   VPS_HUB_HOST=127.0.0.1
   VPS_HUB_PORT=8787
   VPS_HUB_PUBLIC_URL=https://hub.yourdomain.com
   VPS_HUB_DB_PATH=/var/lib/vps-hub/hub.db
   VPS_HUB_PASSWORD=CHANGE_ME_TO_A_STRONG_PASSWORD
   VPS_HUB_ADMIN_TOKEN=CHANGE_ME_TO_A_RANDOM_64_CHAR_TOKEN
   # Optional: serve the React dashboard directly at https://hub.yourdomain.com
   VPS_HUB_STATIC_DIR=/root/book_listing_automator/dashboard/dist
   ```
4. Enable `systemd` and Caddy:
   ```bash
   mkdir -p /var/lib/vps-hub && chmod 700 /var/lib/vps-hub
   cp /root/book_listing_automator/vps-hub/deploy/vps-hub.service /etc/systemd/system/
   systemctl daemon-reload
   systemctl enable --now vps-hub.service

   sed 's/hub.yourdomain.com/YOUR_REAL_DOMAIN/g' /root/book_listing_automator/vps-hub/deploy/Caddyfile > /etc/caddy/Caddyfile
   systemctl reload caddy
   ```
5. Open the Dashboard → **VPS Hub (Live)** → **Hub settings** → set URL to `https://hub.yourdomain.com` and sign in!

---

## 3. Enrolling Managed VPSes (Up to 50 VPSes)

- **Single VPS:** Click **Enroll VPS** in the Dashboard, copy the one-time `curl ... | sudo bash` command, and run it on the VPS.
- **Bulk enroll existing VPSes from `VPSInfo.md`:**
  ```bash
  VPS_HUB_URL=https://hub.yourdomain.com \
  VPS_HUB_ADMIN_TOKEN="<YOUR_ADMIN_TOKEN>" \
  node vps-hub/scripts/bootstrap-from-vpsinfo.mjs
  ```
