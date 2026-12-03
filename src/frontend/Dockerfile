# Development image for the Vite dev server.
#
# Node 22, not 20: React 19 and the current toolchain want >= 20.19, and 22 is
# the active LTS. Your previous image used node:20 with --legacy-peer-deps,
# which was a workaround for React 19 peer ranges that is no longer needed.
FROM node:22-alpine

WORKDIR /app

# package.json alone first, so `npm install` is only re-run when dependencies
# change. Copying the whole project first would invalidate this layer on every
# source edit and reinstall from scratch each build.
COPY package*.json ./

RUN npm install

# Source is bind-mounted by compose at runtime, so it is deliberately NOT
# copied here - copying it would just be stale weight in the image.

EXPOSE 3000

# --host 0.0.0.0 is REQUIRED in a container. Vite otherwise binds to the
# container's own loopback, and a published port reaches nothing - the
# classic "port is mapped but the page never loads".
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]
