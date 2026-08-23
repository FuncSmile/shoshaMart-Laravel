#!/usr/bin/env bash
#
# Shared entrypoint for every PHP container (app, queue, migrate).
# Blocks until the backing services answer, warms the caches, then hands over
# to whatever command the service defined.

set -euo pipefail

wait_for() {
    local label="$1" host="$2" port="$3"
    local attempts="${WAIT_ATTEMPTS:-60}" i

    for ((i = 1; i <= attempts; i++)); do
        if php -r 'exit(@fsockopen($argv[1], (int) $argv[2], $errno, $errstr, 2) ? 0 : 1);' "$host" "$port"; then
            echo "[entrypoint] $label siap di $host:$port"
            return 0
        fi
        sleep 2
    done

    echo "[entrypoint] $label tidak merespons di $host:$port setelah $((attempts * 2)) detik" >&2
    return 1
}

wait_for "MySQL" "${DB_HOST:-mysql}" "${DB_PORT:-3306}"
wait_for "Redis" "${REDIS_HOST:-redis}" "${REDIS_PORT:-6379}"

php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "[entrypoint] menjalankan: $*"
exec "$@"
