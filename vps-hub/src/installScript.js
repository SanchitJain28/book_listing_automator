export function renderInstallScript(hubHttpOrigin) {
  const wsOrigin = hubHttpOrigin.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  return `#!/usr/bin/env bash
set -euo pipefail

# Book Listing Automator - Real-Time VPS Agent Installer
HUB_HTTP="${hubHttpOrigin}"
HUB_WS="${wsOrigin}/ws/agent"
TOKEN=""
SERVER_NAME="$(hostname)"
SERVER_ID=""
PROJECT_ROOT="/root/book_listing_automator"
AGENT_DIR="/root/book_listing_automator/vps-agent"
CONFIG_DIR="/etc/vps-agent"
STATE_DIR="/var/lib/vps-agent"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --hub) HUB_WS="$2"; HUB_HTTP="$(echo "$2" | sed -E 's#^wss://#https://#; s#^ws://#http://#; s#/ws/agent$##')"; shift 2 ;;
    --token) TOKEN="$2"; shift 2 ;;
    --name) SERVER_NAME="$2"; shift 2 ;;
    --id) SERVER_ID="$2"; shift 2 ;;
    --project-root) PROJECT_ROOT="$2"; AGENT_DIR="$2/vps-agent"; shift 2 ;;
    *) echo "Unknown flag: $1" >&2; exit 1 ;;
  esac
done

if [[ -z "$TOKEN" ]]; then
  echo "Error: --token <ONE_TIME_ENROLL_TOKEN> is required." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 22+ is required. Run setup_vps.sh first." >&2
  exit 1
fi

echo "==> Enrolling \${SERVER_NAME} with Hub (\${HUB_HTTP})..."
OS_INFO="$(. /etc/os-release 2>/dev/null && echo "\${PRETTY_NAME:-Linux}" || uname -srm)"
ENROLL_PAYLOAD="$(node -e "console.log(JSON.stringify({ token: process.argv[1], serverId: process.argv[2] || undefined, name: process.argv[3], hostname: process.argv[4], osInfo: process.argv[5] }))" "$TOKEN" "$SERVER_ID" "$SERVER_NAME" "$(hostname)" "$OS_INFO")"

ENROLL_RESP="$(curl -fsSL -X POST "\${HUB_HTTP}/api/enroll" \\
  -H "Content-Type: application/json" \\
  -d "$ENROLL_PAYLOAD")"

AGENT_ID="$(node -e "const d = JSON.parse(process.argv[1]); if (!d.serverId || !d.agentToken) process.exit(1); console.log(d.serverId);" "$ENROLL_RESP")"
AGENT_TOKEN="$(node -e "const d = JSON.parse(process.argv[1]); console.log(d.agentToken);" "$ENROLL_RESP")"

mkdir -p "$CONFIG_DIR" "$STATE_DIR"
chmod 700 "$CONFIG_DIR" "$STATE_DIR"

node -e "
const fs = require('node:fs');
const cfg = {
  hubUrl: process.argv[1],
  serverId: process.argv[2],
  agentToken: process.argv[3],
  projectRoot: process.argv[4],
  stateDir: process.argv[5],
};
fs.writeFileSync(process.argv[6], JSON.stringify(cfg, null, 2) + '\\n', { mode: 0o600 });
" "$HUB_WS" "$AGENT_ID" "$AGENT_TOKEN" "$PROJECT_ROOT" "$STATE_DIR" "$CONFIG_DIR/config.json"

chmod 600 "$CONFIG_DIR/config.json"

echo "==> Installing vps-agent dependencies in \${AGENT_DIR}..."
if [[ ! -d "$AGENT_DIR" ]]; then
  echo "Error: \${AGENT_DIR} not found. Pull the latest repository in \${PROJECT_ROOT} first." >&2
  exit 1
fi
npm --prefix "$AGENT_DIR" install --omit=dev --no-audit --no-fund

echo "==> Writing systemd unit /etc/systemd/system/vps-agent.service..."
NODE_BIN="$(command -v node)"
cat >/etc/systemd/system/vps-agent.service <<EOF
[Unit]
Description=Real-Time VPS Control Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=\${AGENT_DIR}
Environment=VPS_AGENT_CONFIG=\${CONFIG_DIR}/config.json
ExecStart=\${NODE_BIN} \${AGENT_DIR}/src/index.js
Restart=always
RestartSec=3
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable vps-agent.service
systemctl restart vps-agent.service

echo "✅ Enrolled as \${AGENT_ID} and started vps-agent.service!"
systemctl --no-pager --lines=10 status vps-agent.service || true
`;
}
