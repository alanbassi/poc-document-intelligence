# Imagem de empacotamento/execução compatível com AWS Lambda Node.js 22.
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM public.ecr.aws/lambda/nodejs:22

COPY --from=build /app/dist/handler.cjs ${LAMBDA_TASK_ROOT}/handler.cjs

CMD ["handler.handler"]
