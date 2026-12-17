FROM node:24-slim
WORKDIR /app
COPY package.json server.mjs ./
COPY lib lib
COPY public public
COPY scripts scripts
RUN mkdir /data && chown node /data
ENV HOST=0.0.0.0 TRACKARR_DB=/data/trackarr.db
VOLUME /data
EXPOSE 8075
USER node
CMD ["node", "server.mjs"]
