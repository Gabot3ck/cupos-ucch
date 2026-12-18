#!/usr/bin/env bash
# Verifica el VPS de la demo según deploy/VPS.md.
# Uso, en el VPS como deploy:  bash verificar-vps.sh <HOST>
# Pide la contraseña de sudo una vez. No modifica nada.
set -u

HOST="${1:-}"
if [ -z "$HOST" ]; then
  echo "Uso: bash verificar-vps.sh <HOST>   (ej. 203-0-113-10.sslip.io)"
  exit 2
fi

fallas=0
ok()        { printf '  OK         %s\n' "$1"; }
falla()     { printf '  FALLA      %s\n' "$1"; fallas=$((fallas + 1)); }
pendiente() { printf '  PENDIENTE  %s\n' "$1"; }
revisar()   { if eval "$2" >/dev/null 2>&1; then ok "$1"; else falla "$1"; fi; }

sudo -v || { echo "Se necesita sudo"; exit 2; }

echo "Parte A: servidor"
revisar "usuario actual es deploy"            '[ "$(whoami)" = deploy ]'
revisar "SSH sin login de root"               'sudo sshd -T | grep -qx "permitrootlogin no"'
revisar "SSH sin contraseña"                  'sudo sshd -T | grep -qx "passwordauthentication no"'
revisar "ufw activo"                          'sudo ufw status | grep -q "Status: active"'
revisar "ufw permite SSH"                     'sudo ufw status | grep -q OpenSSH'
revisar "ufw permite 80 y 443"                'sudo ufw status | grep -q "Nginx Full"'
revisar "fail2ban activo"                     'systemctl is-active --quiet fail2ban'
revisar "Docker sin sudo"                     'docker info'
revisar "Docker Compose v2"                   'docker compose version'
revisar "Nginx con configuración válida"      'sudo nginx -t'
revisar "Nginx activo"                        'systemctl is-active --quiet nginx'
revisar "sitio cupos habilitado"              '[ -e /etc/nginx/sites-enabled/cupos ]'
revisar "sitio default deshabilitado"         '[ ! -e /etc/nginx/sites-enabled/default ]'
revisar "certificado para $HOST"              "sudo test -d /etc/letsencrypt/live/$HOST"
revisar "renovación automática del certificado" 'systemctl list-timers | grep -q certbot'
revisar "HTTP redirige a HTTPS"               "curl -sI http://$HOST | head -1 | grep -qE ' 30[18] '"
revisar "HTTPS responde con certificado válido" "curl -sI https://$HOST"
revisar "cabecera noindex"                    "curl -sI https://$HOST | grep -qi 'x-robots-tag: noindex'"
revisar "Node no instalado en el host"        '! command -v node'
revisar "PostgreSQL no instalado en el host"  '! command -v psql && ! command -v postgres'

# Ningún puerto aparte de 22, 80 y 443 debe escuchar fuera de loopback (127.0.0.0/8 o ::1;
# 127.0.0.53 y 127.0.0.54 son el DNS local de systemd-resolved en Ubuntu).
publicos=$(sudo ss -Htlnp | awk '{print $4}' | grep -vE '^(127(\.[0-9]+){3}(%[a-z0-9]+)?|\[::1\]):' \
  | grep -vE ':(22|80|443)$' || true)
if [ -z "$publicos" ]; then ok "solo 22, 80 y 443 expuestos"; else falla "puertos expuestos: $(echo $publicos)"; fi

echo "Parte B: aplicación"
if [ ! -f /home/deploy/cupos/docker-compose.prod.yml ]; then
  pendiente "repositorio con docker-compose.prod.yml en /home/deploy/cupos"
else
  revisar "rama main en el VPS"              '[ "$(git -C /home/deploy/cupos branch --show-current)" = main ]'
  revisar ".env presente y fuera de git"     '[ -f /home/deploy/cupos/.env ] && ! git -C /home/deploy/cupos ls-files --error-unmatch .env'
  revisar "API escucha solo en 127.0.0.1:3000"  'sudo ss -Htln | grep -q "127.0.0.1:3000 "'
  revisar "web escucha solo en 127.0.0.1:8080"  'sudo ss -Htln | grep -q "127.0.0.1:8080 "'
  revisar "PostgreSQL sin puerto publicado"  '! sudo ss -Htln | grep -q ":5432 "'
  revisar "GET /api/salud responde 200"      "curl -sf https://$HOST/api/salud"
  revisar "Swagger en /api/docs/"            "curl -sf -o /dev/null https://$HOST/api/docs/"
  revisar "frontend en /"                    "curl -sf -o /dev/null https://$HOST/"
fi

echo
if [ "$fallas" -eq 0 ]; then echo "Sin fallas."; else echo "$fallas falla(s). Ver deploy/VPS.md → Problemas comunes."; fi
exit $(( fallas > 0 ))
