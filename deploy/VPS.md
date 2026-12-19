# VPS de la demo (Contabo + sslip.io)

Servidor donde corre la demo pública que revisa el jurado. Debe seguir activo al
menos hasta el **08-01-2027** (Build Day).

- **VPS nuevo.** El VPS del staging de Strapi (`cms-strapi-dev`) era de prueba y
  ya se eliminó: no hay nada que reutilizar en el servidor, solo la experiencia.
- Esta guía se divide en dos partes:
  - **Parte A, servidor listo:** se puede hacer ya, en paralelo con el desarrollo.
  - **Parte B, levantar la aplicación:** cuando exista `docker-compose.prod.yml`
    en la rama `main`.
- Cada paso termina con una **verificación**. No se pasa al siguiente si falla.
  Al final de la parte A está `deploy/verificar-vps.sh`, que repite todas las
  verificaciones.

En los comandos, `<IP>` es la IP pública del VPS (ej. `203.0.113.10`) y `<HOST>`
es la misma IP con guiones más `.sslip.io` (ej. `203-0-113-10.sslip.io`).
sslip.io resuelve ese nombre a la IP sin configurar DNS, y Let's Encrypt emite
certificado para él. No se usa Cloudflare porque no hay dominio propio.

## Qué espera la aplicación del servidor

Este es el contrato entre el VPS y el código. Si algo cambia, se cambia aquí y en
`docs/superpowers/specs/2026-12-17-cupos-no-show-design.md` (sección 10).

| Pieza | Valor |
|---|---|
| Sistema | Ubuntu 24.04, usuario `deploy`, SSH solo por llave |
| En el host | Docker con Compose v2, Nginx, certbot, ufw, fail2ban |
| **No** se instala en el host | Node ni PostgreSQL: van dentro de los contenedores |
| Contenedor `api` | Express, escucha en `127.0.0.1:3000` |
| Contenedor `web` | Archivos del frontend, escucha en `127.0.0.1:8080` |
| Contenedor `db` | PostgreSQL, sin puerto publicado (solo red interna de Docker) |
| Nginx | `/api/` → `127.0.0.1:3000`; `/` → `127.0.0.1:8080` |
| Cabeceras al proxy | `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` (la API limita por IP real) |
| Carpeta | `/home/deploy/cupos` (clon del repositorio, rama `main`) |
| Secretos | `/home/deploy/cupos/.env`, creado en el servidor, nunca en git |
| Puertos abiertos | 22, 80 y 443 |

---

# Parte A: servidor listo

## A1. Contratar el VPS (panel de Contabo)

- Plan: **Cloud VPS 10** (4 vCPU / 8 GB RAM) basta: la base es pequeña y el
  build del frontend no necesita más.
- Imagen: **Ubuntu 24.04**.
- Región: US East o US Central (menor latencia a Chile).
- Pegar la **llave SSH pública** al contratar. Si no hay una, en el PC (Git Bash):
  `ssh-keygen -t ed25519 -C "demo-cupos"` y usar `~/.ssh/id_ed25519.pub`.

**Verificación:** llega el correo de Contabo con la IP y `ssh root@<IP>` entra sin
contraseña.

## A2. Preparar el servidor

Como root:

```bash
apt update && apt upgrade -y
apt install -y ufw fail2ban unattended-upgrades git nginx certbot python3-certbot-nginx

adduser deploy
usermod -aG sudo deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
install -m 600 -o deploy -g deploy ~/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys

ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

Si `apt upgrade` actualizó el kernel, `reboot` al terminar.

Desde **otra terminal**, confirmar `ssh deploy@<IP>` sin contraseña y que
`sudo whoami` responde `root`. Solo entonces cerrar el acceso de root y por
contraseña:

```bash
# Ubuntu lee sshd_config.d/*.conf en orden y la imagen puede traer
# 50-cloud-init.conf con PasswordAuthentication yes: este archivo va antes.
echo -e "PermitRootLogin no\nPasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/00-hardening.conf
sudo sshd -t && sudo systemctl restart ssh
```

**Verificación:**

```bash
sudo sshd -T | grep -E "permitrootlogin|passwordauthentication"   # ambos "no"
sudo ufw status            # activo, con OpenSSH y Nginx Full
ssh root@<IP>              # desde el PC: debe ser rechazado
```

## A3. Instalar Docker

Como `deploy`:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy
exit    # volver a entrar para tomar el grupo docker
```

**Verificación:**

```bash
docker compose version          # v2.x
docker run --rm hello-world     # sin sudo
```

## A4. Nginx y HTTPS

```bash
sudo nano /etc/nginx/sites-available/cupos
```

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name <HOST>;

    # Demo con datos ficticios: que los buscadores no la indexen
    add_header X-Robots-Tag "noindex, nofollow" always;

    client_max_body_size 1M;

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

`proxy_pass` sin barra final en `/api/`: la API recibe la ruta completa
(`/api/salud`), que es como la define el código.

```bash
sudo ln -s /etc/nginx/sites-available/cupos /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d <HOST> --redirect --agree-tos -m <CORREO>
```

`<CORREO>` es el del usuario, solo para avisos de Let's Encrypt. No se escribe en
este repositorio.

**Verificación** (desde el PC):

```bash
curl -sI http://<HOST>  | head -1       # 301 hacia https
curl -sI https://<HOST> | head -1       # 502 es correcto: aún no hay aplicación
sudo systemctl list-timers | grep certbot   # en el VPS: renovación automática
```

## A5. Clonar el repositorio

Cuando el repositorio exista en GitHub. Si es privado, crear una *deploy key* de
solo lectura en el VPS (`ssh-keygen -t ed25519`) y agregarla en
GitHub → Settings → Deploy keys.

```bash
git clone <URL-DEL-REPO> /home/deploy/cupos
cd /home/deploy/cupos && git checkout main
```

**Verificación:** `git -C /home/deploy/cupos branch --show-current` responde `main`.

## A6. Verificación completa de la parte A

```bash
bash /home/deploy/cupos/deploy/verificar-vps.sh <HOST>
```

Si el repositorio aún no está clonado, copiar el script con
`scp deploy/verificar-vps.sh deploy@<IP>:~` y ejecutarlo desde `~`.
Todas las líneas deben decir `OK` (las de la aplicación dicen `PENDIENTE` hasta
la parte B).

---

# Parte B: levantar la aplicación

Requiere que `main` tenga `docker-compose.prod.yml` (desde la versión `v0.1.0`).

```bash
cd /home/deploy/cupos
git pull --ff-only origin main
cp .env.production.example .env
nano .env
```

`.env` tiene tres variables. Cada contraseña se genera con `openssl rand -hex 24`
(hex y no base64: los caracteres `+ / =` rompen las URL de conexión):

| Variable | Uso |
|---|---|
| `POSTGRES_PASSWORD` | Dueño de las tablas (`cupos_admin`): solo migra y carga datos al iniciar |
| `APP_DB_PASSWORD` | Rol de la API (`cupos_app`): sin permiso para borrar ni modificar el registro de ofertas |
| `LIMITE_DEMOS_POR_HORA` | Demos nuevas por IP y hora (30) |

Para completarlas sin que las contraseñas aparezcan en pantalla:

```bash
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^APP_DB_PASSWORD=.*/APP_DB_PASSWORD=$(openssl rand -hex 24)/" .env
chmod 600 .env
```

> [!CAUTION]
> **Completa el `.env` antes del primer `up`: después cambiarlo no basta.**
>
> PostgreSQL guarda sus datos en el volumen de Docker `cupos_datos_db`, que
> sobrevive aunque el contenedor se borre o se reconstruya. Solo la **primera vez**,
> con el volumen vacío, crea los usuarios `cupos_admin` y `cupos_app` con las
> contraseñas del `.env` (el segundo, en `backend/sql/init/01-rol-app.sh`). Desde ahí
> las contraseñas viven dentro de la base y en los arranques siguientes el `.env`
> ya no se lee para eso.
>
> Si después cambias una contraseña en `.env`, la API se conecta con la nueva, la
> base sigue esperando la antigua y la API falla con `password authentication failed`
> (el sitio responde 502). Para cambiarla de verdad:
>
> - **Conservando los datos:** primero dentro de la base, después en `.env`:
>   ```bash
>   docker compose -f docker-compose.prod.yml exec db psql -U cupos_admin -d cupos \
>     -c "alter role cupos_app password '<nueva>'"
>   # (o cupos_admin para POSTGRES_PASSWORD); luego editar .env y:
>   docker compose -f docker-compose.prod.yml up -d --force-recreate api
>   ```
> - **Empezando de cero** (se pierden las demos creadas; los datos originales se
>   vuelven a cargar solos): `docker compose -f docker-compose.prod.yml down -v` y
>   luego `up` de nuevo.

```bash
docker compose -f docker-compose.prod.yml up -d --build --wait
```

Al iniciar, la API aplica las migraciones y carga los datos originales; si ya
estaban, no hace nada. Se ve en `docker compose -f docker-compose.prod.yml logs api`:

```
Migraciones aplicadas: 001_esquema.sql, 002_garantias.sql
Datos originales cargados
API escuchando en el puerto 3000 · documentación en /api/docs
```

**Verificación:**

```bash
docker compose -f docker-compose.prod.yml ps        # api, web y db "healthy"; db sin puertos publicados
curl -s https://<HOST>/api/salud                    # {"estado":"ok","base":"ok"}
curl -s -X POST https://<HOST>/api/demos            # 201 con demoId
curl -sI https://<HOST>/api/docs/ | head -1         # 200: Swagger
curl -sI https://<HOST>/ | head -1                  # 200: frontend
bash deploy/verificar-vps.sh <HOST>                 # todo OK
```

## Actualizar a una versión nueva

El VPS solo sigue `main` (ver *Ramas* en el README). Antes de actualizar, respaldo
de la base:

```bash
cd /home/deploy/cupos
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U cupos_admin cupos > ~/respaldo-$(date +%F-%H%M).sql
git pull --ff-only origin main
docker compose -f docker-compose.prod.yml up -d --build --wait
bash deploy/verificar-vps.sh <HOST>
```

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| `certbot` falla | El puerto 80 no está abierto (`ufw status`) o se alcanzó el límite de Let's Encrypt: esperar y reintentar |
| 502 en `/` o `/api/` | El contenedor no está corriendo o no escucha en el puerto del contrato: `docker compose ps` y `docker compose logs api` |
| 404 en todas las rutas de la API | `proxy_pass` con barra final en `location /api/`: quitarla |
| La API limita a todos como si fueran uno | Falta `X-Forwarded-For` en Nginx o `trust proxy` en Express |
| Un puerto de Docker se ve desde internet | Docker se salta `ufw`: el puerto debe ir ligado a `127.0.0.1` en el compose |
