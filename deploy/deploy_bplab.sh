#!/bin/sh
# 사내 서버 API 배포 — HEAD 의 server/ 를 10.0.9.243 에 올리고 재시작한다.
#   sh deploy/deploy_bplab.sh        (ssh root@10.0.9.243 가 되어야 한다)
# 커밋된 것만 올라간다 (git archive).
set -eu
HOST=${PMP_HOST:-root@10.0.9.243}
cd "$(git rev-parse --show-toplevel)"
REV=$(git rev-parse --short HEAD)
echo "배포 $REV → $HOST"
git archive --format=tar HEAD server package.json package-lock.json deploy | ssh "$HOST" "
  set -e
  rm -rf /opt/pmp-prep/app.new && mkdir -p /opt/pmp-prep/app.new
  tar -x -C /opt/pmp-prep/app.new
  cd /opt/pmp-prep/app.new && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null
  rm -rf /opt/pmp-prep/app.old
  [ -d /opt/pmp-prep/app ] && mv /opt/pmp-prep/app /opt/pmp-prep/app.old
  mv /opt/pmp-prep/app.new /opt/pmp-prep/app
  chown -R pmpprep:pmpprep /opt/pmp-prep
  install -m 644 /opt/pmp-prep/app/deploy/pmp-prep.service /etc/systemd/system/pmp-prep.service
  systemctl daemon-reload
  systemctl restart pmp-prep
  for i in 1 2 3 4 5 6 7 8 9 10; do
    sleep 1
    curl -fs -o /dev/null -w '%{http_code}' http://127.0.0.1:8530/api/me 2>/dev/null; [ \$? -eq 22 ] && break
  done
  systemctl is-active pmp-prep
"
