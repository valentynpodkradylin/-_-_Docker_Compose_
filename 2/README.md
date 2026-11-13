# Глава 2: Запуск первого приложения с помощью Compose
*(Конспект по книге Эммануила Гадзураса «Docker Compose для разработчика» / Emmanouil Gkatziouras — "A Developer's Essential Guide to Docker Compose")*

---

## 📋 1. Последовательность команд (запуск через Docker без установки Go)

Все команды выполняются в директории `2` (где находятся файлы `main.go`, `go.mod`):

### Шаг 1: Инициализация модуля Go
Создает файл `go.mod` с именем модуля `task_manager`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go mod init task_manager
```

### Шаг 2: Загрузка зависимости (Gin Web Framework)
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/gin-gonic/gin
```

### Шаг 3: Сборка приложения (`go build`)

* **Вариант А — сборка под Windows (`.exe` файл):**
  *(для запуска напрямую в Windows)*
  ```powershell
  docker run --rm -v ${PWD}:/app -w /app -e GOOS=windows -e GOARCH=amd64 golang:alpine go build -o app.exe .
  ```

* **Вариант Б — сборка под Linux:**
  *(для работы внутри контейнера Linux или на сервере)*
  ```powershell
  docker run --rm -v ${PWD}:/app -w /app golang:alpine go build -o app .
  ```

### Шаг 4: Запуск приложения на лету (`go run main.go`)
Запускает веб-сервер с пробросом порта `8080`:
```powershell
docker run --rm -it -p 8080:8080 -v ${PWD}:/app -w /app golang:alpine go run main.go
```
*Приложение будет доступно по адресу:* `http://localhost:8080/ping`

---

## 📖 2. Конспект второй главы: «Running the First Application Using Compose»

### Цель главы
Научиться переходить от локальной разработки изолированного микросервиса к оркестрации нескольких связанных сервисов с помощью Docker Compose:
1. Создать базовое REST API приложение (Task Manager).
2. Подключить внешнее хранилище данных (Redis) с помощью Docker Compose.
3. Научиться подключаться внутрь запущенного контейнера и отлаживать его.
4. Упаковать приложение в Dockerfile и настроить его совместный запуск с Redis в одном `docker-compose.yml`.

---

### Основные разделы главы

#### 2.1. Разработка ядра приложения (Core Application)
* **Стек:** Язык Go и легковесный фреймворк **Gin**.
* **Сущность:** `Task` (задача) со следующими полями:
  * `id` (string) — уникальный идентификатор;
  * `name` (string) — название задачи;
  * `description` (string) — описание;
  * `timestamp` (int64) — время создания.
* **REST API эндпоинты:**
  * `GET /ping` — проверка доступности сервиса (возвращает `pong`);
  * `GET /task` — получение списка всех задач;
  * `GET /task/:id` — получение конкретной задачи по id;
  * `POST /task` — создание новой задачи;
  * `DELETE /task/:id` — удаление задачи.
* На начальном этапе данные хранятся в оперативной памяти (`map[string]Task`).

---

#### 2.2. Запуск внешнего сервиса (Redis) через Docker Compose
Для полноценного приложения требуется персистентное хранилище или кэш. В главе в качестве такого сервиса выбирается **Redis**.
Вместо ручного `docker run` создаётся манифест `docker-compose.yml`:

```yaml
version: '3.8'

services:
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
```

**Команды запуска:**
* `docker compose up -d` — запуск Redis в фоновом режиме.
* `docker compose ps` — проверка статуса сервиса.
* `docker compose down` — остановка и удаление контейнеров.

---

#### 2.3. Вход в контейнер (Shelling into a container)
Для проверки состояния и отладки сервисов автор демонстрирует подключение внутрь контейнера:

* **Интерактивный вход в контейнер через Compose:**
  ```bash
  docker compose exec redis sh
  ```
* **Использование CLI утилиты внутри контейнера:**
  ```bash
  redis-cli
  ping
  # Ответ: PONG
  ```
  Или выполнение команды напрямую без входа в оболочку:
  ```bash
  docker compose exec redis redis-cli ping
  ```

---

#### 2.4. Упаковка приложения в Dockerfile
Чтобы приложение могло работать внутри общей сети Compose рядом с Redis, создаётся `Dockerfile`:

```dockerfile
FROM golang:alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/task_manager .

FROM alpine:latest
WORKDIR /root/
COPY --from=builder /app/task_manager .
EXPOSE 8080
CMD ["./task_manager"]
```

---

#### 2.5. Объединение приложения и Redis в `docker-compose.yml`
Финальный этап главы — декларативное описание всего стека в одном файле:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "8080:8080"
    environment:
      - REDIS_HOST=redis
      - REDIS_PORT=6379
    depends_on:
      - redis

  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
```

**Ключевые концепции Compose, рассмотренные в главе:**
1. **Директива `build`**: указывает Compose собрать локальный образ на основе `Dockerfile` перед запуском.
2. **Внутренний DNS Docker**: сервис `app` может обращаться к базе данных просто по имени сервиса (`redis`), без необходимости указывать реальные IP-адреса хоста.
3. **`depends_on`**: задаёт порядок старта контейнеров (сервер ожидает запуска Redis).
4. **`environment`**: передача конфигурации через переменные окружения, что соответствует принципам *12-Factor App*.

---

### Главный вывод главы
Docker Compose позволяет разработчику одной декларативной конфигурацией поднять всё окружение проекта (код приложения + инфраструктурные зависимости вроде Redis), исключая ручную установку зависимостей, компиляторов и баз данных на локальную машину.
