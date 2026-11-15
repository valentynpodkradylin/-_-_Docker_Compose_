# syntax=docker/dockerfile:1
FROM golang:alpine

RUN apk add curl

WORKDIR /app

RUN mkdir location
RUN mkdir stream
RUN mkdir task

COPY go.mod ./
COPY go.sum ./

RUN --mount=type=cache,target=/go/pkg/mod go mod download

COPY *.go ./
COPY location/*.go ./location
COPY stream/*.go ./stream
COPY task/*.go ./task

RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go build -o /task_manager

EXPOSE 8080

CMD ["/task_manager"]

# Последовательность создания образа и запуска контейнера:
# 1. syntax выбирает синтаксис Dockerfile, а FROM — базовый образ с Go и Alpine Linux.
# 2. RUN apk add curl устанавливает curl внутри образа во время сборки.
# 3. WORKDIR создаёт /app, если каталога нет, и задаёт его рабочим каталогом.
# 4. RUN mkdir создаёт в /app каталоги location, stream и task.
# 5. COPY переносит go.mod и go.sum из контекста сборки в /app.
# 6. RUN go mod download загружает зависимости до копирования исходников:
#    при изменении только исходников Docker может повторно использовать этот слой из кеша.
# 7. COPY переносит корневые Go-файлы в /app, а файлы пакетов — в соответствующие каталоги.
# 8. RUN go build компилирует приложение из /app в исполняемый файл /task_manager.
# 9. EXPOSE указывает порт 8080/TCP в метаданных образа; для доступа с хоста нужен проброс порта.
# 10. CMD сохраняет команду по умолчанию: /task_manager запускается при старте контейнера.
#     Во время сборки CMD приложение не запускает.

