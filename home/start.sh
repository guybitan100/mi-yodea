#!/usr/bin/env bash
# התקנה, הפעלה ועדכון על שרת ביתי. אפשר להריץ שוב בכל פעם, הסיסמה והחידונים נשמרים.
#   ./start.sh            הפעלה ועדכון, באותו מצב כמו בפעם הקודמת. בפעם הראשונה: רשת ביתית
#   ./start.sh local      חזרה לרשת ביתית בלבד
#   ./start.sh internet   גם מהאינטרנט, אחרי שמגדירים ב-.env את TUNNEL_TOKEN ואת INTERNET_URL
#   ./start.sh backup     גיבוי החידונים והמאגר לקובץ
#   ./start.sh stop
set -euo pipefail
cd "$(dirname "$0")"
die() { echo "$*" >&2; exit 1; }
command -v docker >/dev/null || die "Docker לא מותקן. התקנה: https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || die "חסר Docker Compose גרסה 2"
docker info >/dev/null 2>&1 || die "אין גישה ל-Docker. בדקו שהוא פועל, ושהמשתמש שלכם בקבוצת docker"

get() { sed -n "s/^$1=//p" .env 2>/dev/null | tail -1; }
put() { touch .env; chmod 600 .env; grep -v "^$1=" .env > .env.new || true; echo "$1=$2" >> .env.new; chmod 600 .env.new; mv .env.new .env; }

case "${1:-}" in
  stop) docker compose --profile internet down; exit ;;
  backup)
    F="mi-yodea-$(date +%Y%m%d-%H%M%S).tgz"
    docker compose exec -T game tar czf - -C /app data > "$F" || { rm -f "$F"; die "הגיבוי נכשל. המשחק צריך לפעול בזמן הגיבוי"; }
    echo "הגיבוי נשמר: $PWD/$F"; exit ;;
  ""|internet|local) ;;
  *) die "פקודה לא מוכרת: $1" ;;
esac

lan_ip() {
  if [ "$(uname)" = Darwin ]; then
    # קודם כרטיסי הרשת עצמם, כי עם VPN ברירת המחדל מצביעה על המנהרה ולא על ה-Wi-Fi
    for i in $(networksetup -listallhardwareports 2>/dev/null | awk '/^Device: en/{print $2}'); do ipconfig getifaddr "$i" 2>/dev/null && return; done; return 1
  fi
  ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1
}
[ -n "$(get PORT)" ] || put PORT 3000
[ -n "$(get HOST_PASSWORD)" ] || put HOST_PASSWORD "$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')"
PORT=$(get PORT)
MODE=${1:-$(get MODE)}; MODE=${MODE:-local}
[ -z "${LAN_IP:-}" ] || put LAN_IP "$LAN_IP"
if [ "$MODE" = internet ]; then
  [ -n "$(get TUNNEL_TOKEN)" ] || die "חסר TUNNEL_TOKEN בקובץ home/.env. ההוראות ב-home/README.md"
  case "$(get INTERNET_URL)" in https://*) ;; *) die "חסר INTERNET_URL=https://... בקובץ home/.env" ;; esac
  put TRUST_PROXY 1; put PUBLIC_URL "$(get INTERNET_URL)"
else
  put TRUST_PROXY 0
  IP=$(get LAN_IP); [ -n "$IP" ] || IP=$(lan_ip || true); [ -n "$IP" ] || die "לא מצאתי את כתובת השרת ברשת. הריצו: LAN_IP=192.168.1.20 ./start.sh"
  # הכתובת מתעדכנת אם הנתב נתן לשרת כתובת חדשה
  put PUBLIC_URL "http://$IP:$PORT"
fi
put MODE "$MODE"

if [ "$MODE" = internet ]; then docker compose --profile internet up -d --build; else docker compose --profile internet stop tunnel >/dev/null 2>&1 || true; docker compose up -d --build game; fi
for _ in $(seq 30); do docker compose exec -T game wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1 && OK=1 && break; sleep 1; done
[ "${OK:-}" ] || { docker compose logs --tail 40 game; die "המשחק לא עלה"; }

URL=$(get PUBLIC_URL)
echo
echo "מי יודע? פועל"
echo "  מנהל:      $URL/#host"
echo "  משתתפים:   $URL"
echo "  סיסמה:     $(get HOST_PASSWORD)"
echo
if [ "$(uname)" = Darwin ]; then echo "ב-Mac: כדי שהמשחק לא ייעצר כשהמחשב נרדם, השאירו חלון פתוח עם: caffeinate -s"; echo; fi
