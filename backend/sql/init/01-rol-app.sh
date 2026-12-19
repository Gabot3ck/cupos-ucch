#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen de PostgreSQL.
# Crea el rol de la aplicación (sin ser dueño de nada) y la base de pruebas.
set -eu

: "${APP_DB_PASSWORD:?Falta APP_DB_PASSWORD}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_password="$APP_DB_PASSWORD" <<'SQL'
create role cupos_app login password :'app_password';
create database cupos_test owner cupos_admin;
revoke all on database cupos from public;
revoke all on database cupos_test from public;
grant connect on database cupos to cupos_app;
grant connect on database cupos_test to cupos_app;
SQL
