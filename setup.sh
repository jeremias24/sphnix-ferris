#!/usr/bin/env sh
# One-command setup: env files, app key, containers, database tables and demo data.
#
#   ./setup.sh
#
# Safe to run again: existing .env files and data are kept.
set -eu

cd "$(dirname "$0")"

copy_env() {
    if [ ! -f "$1/.env" ]; then
        cp "$1/.env.example" "$1/.env"
        echo "created $1/.env"
    fi
}

copy_env .
copy_env src/backend
copy_env src/frontend

# Laravel's APP_KEY: 32 random bytes, base64. Encrypts cookies and signed data.
if grep -q '^APP_KEY=$' src/backend/.env; then
    key="base64:$(head -c 32 /dev/urandom | base64 | tr -d '\n')"
    sed -i.bak "s|^APP_KEY=\$|APP_KEY=$key|" src/backend/.env && rm -f src/backend/.env.bak
    echo "generated APP_KEY"
fi

# Containers run as you, so files they write in src/ stay yours.
if ! grep -q "^UID=$(id -u)\$" .env; then
    sed -i.bak "s|^UID=.*|UID=$(id -u)|; s|^GID=.*|GID=$(id -g)|" .env && rm -f .env.bak
fi

docker compose up -d --build

echo
echo "Waiting for the API. The first start compiles every Rust dependency: 5-10 minutes."
until docker exec sphnix-ferris-api curl -sf http://127.0.0.1:8000/up >/dev/null 2>&1; do
    printf '.'
    sleep 5
done
echo

docker exec sphnix-ferris-api laravel migrate --seed

web_port=$(sed -n 's/^WEB_PORT=//p' .env)
echo
echo "Done. Open http://localhost:${web_port:-3020} and sign in as admin."
echo "The admin password is printed above (or ADMIN_PASSWORD in src/backend/.env)."
