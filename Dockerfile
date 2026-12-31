FROM node:22
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --omit=dev
COPY app/ ./
EXPOSE 5151
CMD ["node", "server.js"]
