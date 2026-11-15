# Глава 5: Подключение микросервисов друг к другу
*(Конспект по книге Эммануила Гадзураса «Docker Compose для разработчика» / Emmanouil Gkatziouras — "A Developer's Essential Guide to Docker Compose")*

--- 📋 1. Последовательность команд (запуск через Docker без установки Go)
Все команды выполняются в директории `5/location-service`

### Шаг 1: Инициализация модуля Go
Создает файл `go.mod` с именем модуля `location_service`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go mod init location_service
```
### Шаг 2: Загрузка зависимости (Gin Web Framework)
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/gin-gonic/gin
```

### Шаг 3: Загрузка зависимости REDIS (Gin Web Framework)
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/go-redis/redis/v8
```

--- 📋 2. Последовательность команд (запуск через Docker без установки Go)
Все команды выполняются в директории `5/task-manager`

### Шаг 1: Инициализация модуля Go
Создает файл `go.mod` с именем модуля `task-manager`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go mod init task-manager
```
### Шаг 2: Загрузка зависимости (Gin Web Framework)
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/gin-gonic/gin
```

### Шаг 3: Загрузка зависимости REDIS (Gin Web Framework)
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/go-redis/redis/v8
```

### Шаг 4: Загрузка зависимости prometheus 
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/prometheus/client_golang/prometheus/promhttp
```

--- 📋3 . Последовательность команд (запуск через Docker без установки Go)
Все команды выполняются в директории `5/events-service`

### Шаг 1: Инициализация модуля Go
Создает файл `go.mod` с именем модуля `task-manager`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go mod init events-service
```
### Шаг 2: Загрузка зависимости REDIS 
Скачивает фреймворк `gin-gonic/gin` и фиксирует зависимости в `go.mod` и `go.sum`:
```powershell
docker run --rm -v ${PWD}:/app -w /app golang:alpine go get github.com/go-redis/redis/v8
```