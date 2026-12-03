# sphnix-ferris API dev image: Rust + Node (for nodemon, which `laravel dev` uses to rebuild
# on save) + the Laravel CLI.
FROM node:lts-bookworm-slim AS node

FROM rust:1-bookworm

ARG LARAVEL_CLI_VERSION=0.4.0
ARG UID=1000
ARG GID=1000

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

RUN rustup component add rustfmt clippy

# Laravel CLI, pinned release tarball (what laravel.com/install.sh downloads).
RUN apt-get update && apt-get install -y --no-install-recommends xz-utils \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL "https://github.com/laravel/cli-releases/releases/download/v${LARAVEL_CLI_VERSION}/laravel-cli-x86_64-unknown-linux-gnu.tar.xz" \
    | tar -xJ -C /tmp \
 && find /tmp -type f -name laravel -perm -u+x -exec install -m 0755 {} /usr/local/bin/laravel \; \
 && rm -rf /tmp/laravel-cli-*

# Run as your WSL user so target/ and node_modules/ stay yours. The registry and build
# folders exist up front so the named volumes mounted there inherit this ownership.
RUN groupadd -g ${GID} dev && useradd -m -u ${UID} -g ${GID} -s /bin/bash dev \
 && mkdir -p /usr/local/cargo/registry /usr/local/cargo/build \
 && chown -R dev:dev /usr/local/cargo
USER dev
ENV CARGO_HOME=/usr/local/cargo

WORKDIR /app
EXPOSE 8000

CMD ["sh", "-c", "npm install --no-audit --no-fund && laravel dev"]
