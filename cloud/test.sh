#!/bin/sh
# מריץ את cloud/test.sql על Postgres זמני. יוצא עם 77 אם אין Postgres במחשב
cd "$(dirname "$0")/.." || exit 1
BIN=$(ls -d /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql*/bin 2>/dev/null | tail -1); [ -n "$BIN" ] || BIN=$(dirname "$(command -v initdb 2>/dev/null)" 2>/dev/null)
[ -x "$BIN/initdb" ] || exit 77
D=$(mktemp -d /tmp/mipg.XXXXXX); mkdir "$D/cloud"; cp cloud/*.sql cloud/questions.csv "$D/cloud/"
run() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/sh -c "$1"; else sh -c "$1"; fi; }
[ "$(id -u)" = 0 ] && chown -R postgres "$D"
trap 'run "$BIN/pg_ctl -D $D/db -m immediate stop" >/dev/null 2>&1; rm -rf "$D"' EXIT INT TERM
run "$BIN/initdb -D $D/db -U postgres -A trust -E UTF8 --locale=C" >/dev/null && run "$BIN/pg_ctl -D $D/db -w -o '-c listen_addresses= -k $D' -l $D/log start" >/dev/null || { cat "$D/log"; exit 1; }
run "cd $D && $BIN/psql -h $D -U postgres -qAt -f cloud/test.sql" 2>&1
