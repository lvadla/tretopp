FROM oven/bun:1.4.4
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile --ignore-scripts
COPY tsconfig.json ./
COPY public ./public
COPY src ./src
ENV TRETOPP_HOST=0.0.0.0
USER bun
EXPOSE 3000
CMD ["bun", "run", "start"]
