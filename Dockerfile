FROM node:26.7.0-alpine3.24 AS development
RUN mkdir -p /home/node/node_modules && chown node:node /home/node/node_modules
USER node
WORKDIR /home/node

FROM node:26.7.0-alpine3.24 AS build
USER node
WORKDIR /home/node
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node packages/framework/package.json packages/framework/
COPY --chown=node:node apps/api/package.json apps/api/
RUN npm ci
COPY --chown=node:node . .
RUN npm run build

FROM node:26.7.0-alpine3.24 AS production
ENV NODE_ENV=production
USER node
WORKDIR /home/node
RUN mkdir uploads
COPY --from=build --chown=node:node /home/node/dist ./dist
CMD ["node", "dist/index.js"]