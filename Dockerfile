# syntax=docker/dockerfile:1

# Debian based on purpose. package.json pins the linux-x64-gnu builds of
# rollup, lightningcss and @tailwindcss/oxide, which do not resolve on Alpine's
# musl libc and would leave the Vite build without its native binaries.
ARG PHP_VERSION=8.4
ARG NODE_VERSION=22

##
# Base: the PHP runtime plus every extension the application needs.
# Every later stage builds on this so dependencies are resolved against exactly
# the extension set that production runs.
##
FROM php:${PHP_VERSION}-fpm AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
        git \
        unzip \
        default-mysql-client \
        libicu-dev \
        libzip-dev \
        libpng-dev \
        libjpeg62-turbo-dev \
        libfreetype6-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" \
        bcmath \
        gd \
        intl \
        opcache \
        pcntl \
        pdo_mysql \
        zip \
    && rm -rf /var/lib/apt/lists/*

# Redis is reached through predis (pure PHP), so no phpredis extension here.
# REDIS_CLIENT is pinned to predis in docker-compose.yml to keep that true.

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

##
# PHP dependencies.
# Installed without the autoloader first so the composer layer stays cached
# when only application code changes; the classmap is generated afterwards,
# once app/ and database/ are actually present.
##
FROM base AS vendor

COPY composer.json composer.lock ./

RUN composer install \
        --no-dev \
        --no-scripts \
        --no-autoloader \
        --no-interaction \
        --prefer-dist

COPY . .

RUN composer dump-autoload --no-dev --optimize

##
# Front-end bundle.
# Needs PHP as well as Node: the wayfinder Vite plugin shells out to
# `php artisan` during the build, so a Node-only image cannot run it.
##
FROM base AS assets

ARG NODE_VERSION
COPY --from=node:${NODE_VERSION}-bookworm /usr/local/bin/node /usr/local/bin/node
COPY --from=node:${NODE_VERSION}-bookworm /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
COPY --from=vendor /var/www/html/vendor ./vendor

# artisan has to boot for wayfinder, which needs an APP_KEY. This .env never
# leaves the build stage.
RUN mkdir -p storage/framework/cache/data storage/framework/views storage/logs bootstrap/cache \
    && cp .env.example .env \
    && php artisan key:generate \
    && npm run build

##
# Application runtime (php-fpm).
##
FROM base AS runtime

COPY docker/php/php.ini /usr/local/etc/php/conf.d/99-app.ini
COPY docker/entrypoint.sh /usr/local/bin/entrypoint
RUN chmod +x /usr/local/bin/entrypoint

COPY --chown=www-data:www-data . .
COPY --from=vendor --chown=www-data:www-data /var/www/html/vendor ./vendor
COPY --from=assets --chown=www-data:www-data /var/www/html/public/build ./public/build

RUN mkdir -p \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

USER www-data

EXPOSE 9000

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
    CMD php -r 'exit(@fsockopen("127.0.0.1", 9000) ? 0 : 1);'

ENTRYPOINT ["entrypoint"]
CMD ["php-fpm"]

##
# Web front end. Serves the built public/ directory straight from the runtime
# image, so nginx and PHP can never disagree about which assets exist.
##
FROM nginx:1.27-alpine AS web

# 00- prefix: nginx reads conf.d/*.conf alphabetically, and the real-IP
# directives must be in place before the server blocks that rely on them.
COPY docker/nginx/cloudflare-real-ip.conf /etc/nginx/conf.d/00-cloudflare-real-ip.conf
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=runtime /var/www/html/public /var/www/html/public

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
    CMD wget --quiet --spider http://127.0.0.1/up || exit 1
