#!/bin/bash
# Runs on EVERY container start. Brings up the project's local services
# (MongoDB 8 replica set + Mailpit from docker-compose.yml) on the inner
# Docker daemon. MongoDB data lives in ./.data/mongo on the bind-mounted
# workspace, so it survives container rebuilds.
set -e

# herdr: authorize the host's dedicated PUBLIC key (from remoteEnv) for sshd,
# then start the headless herdr server so the host sees it immediately and
# Claude panes resume after a container restart. Done on every start so a
# rotated key applies without a rebuild. Never fatal.
if [ -n "${HERDR_SSH_PUBKEY:-}" ]; then
  install -d -m 700 "$HOME/.ssh"
  printf '%s\n' "$HERDR_SSH_PUBKEY" > "$HOME/.ssh/authorized_keys"
  chmod 600 "$HOME/.ssh/authorized_keys"
else
  echo "HERDR_SSH_PUBKEY unset on host; herdr SSH access disabled." >&2
fi
herdr_bin="$HOME/.local/bin/herdr"
if [ -x "$herdr_bin" ] && ! pgrep -u "$(id -u)" -f "herdr server" >/dev/null; then
  # Started from here (not over SSH) so panes inherit remoteEnv (GH_TOKEN etc.).
  (setsid nohup "$herdr_bin" server >/dev/null 2>&1 &) || true
fi

if ! timeout 60 bash -c 'until docker info >/dev/null 2>&1; do sleep 1; done'; then
  echo "inner dockerd did not come up within 60s" >&2
  exit 1
fi

docker compose up -d mongo mailpit

if command -v gh >/dev/null 2>&1 && gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth setup-git --hostname github.com
else
  echo "No valid GitHub auth (GH_TOKEN unset/invalid); skipping git credential setup." >&2
fi
