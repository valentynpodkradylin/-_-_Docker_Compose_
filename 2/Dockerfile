# syntax=docker/dockerfile:1
FROM golang:alpine
RUN apk add curl

WORKDIR /app

COPY go.mod go.sum ./

RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY *.go ./
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go build -o /task_manager
EXPOSE 8080
CMD ["/task_manager"]
