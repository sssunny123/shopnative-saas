FROM node:22-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production
EXPOSE 4100
CMD ["node", "src/server.mjs"]
