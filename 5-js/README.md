# Глава 5 на TypeScript: последовательный план реализации

**Реализовано:** [Location Service на TypeScript](location-service/README.md) — HTTP API, хранение в Redis, GEO-поиск и интеграционный тест. Запускается локально; Dockerfile для него не добавлен. Остальные этапы ниже остаются планом.

Цель — самостоятельно повторить приложение из [папки `5`](../5) на TypeScript и разобраться, как Docker Compose соединяет сервисы. Ниже — порядок написания кода, соответствия с Go и проверки после каждого этапа. Это план: перечисленные исходники, Dockerfile и Compose-файл ещё предстоит создать.

## 1. Разобраться, что переносим

Приложение состоит из трёх контейнеров:

```text
Компьютер → localhost:8090 → task-manager:8080
                               │         │
                               │ HTTP    │ Redis
                               ▼         ▼
                      location-service → redis:6379
                             :8080
```

`task-manager` создаёт, читает и удаляет задачи. При сохранении задачи с локацией он обращается к `location-service` по HTTP. Этот сервис хранит локации и ищет соседние точки через Redis GEO. События сохранения задач попадают в Redis Streams; потребителя событий в примере нет.

Здесь нет MongoDB: все данные находятся в Redis. Сервис локаций и Redis не публикуют порты на компьютер.

Сначала прочитай исходники в таком порядке:

1. [`5/compose.yml`](../5/compose.yml) — контейнеры, адреса, сети и проверки здоровья.
2. [`location-service/main.go`](../5/location-service/main.go) — модель локации, Redis и HTTP API.
3. [`task-manager/location/location_service.go`](../5/task-manager/location/location_service.go) — HTTP-клиент соседнего сервиса.
4. [`task-manager/stream/task_stream.go`](../5/task-manager/stream/task_stream.go) — публикация событий.
5. [`task-manager/task/task_service.go`](../5/task-manager/task/task_service.go) — работа с задачами.
6. [`task-manager/main.go`](../5/task-manager/main.go) — соединение модулей и HTTP-маршруты.

## 2. Выбрать прямые аналоги Go

| В примере Go | В версии TypeScript | Для чего |
| --- | --- | --- |
| Gin | Express 5 | Маршруты и JSON |
| go-redis/v8 | Пакет `redis` (node-redis) | Hash, Sorted Set, GEO, Streams |
| `net/http` как клиент | Встроенный `fetch` Node.js | Запросы к Location Service |
| Структуры Go | `interface` / `type` | Описание данных |
| Возврат `error` | `throw` и `async/await` | Передача ошибок |
| `os.Getenv` | `process.env` | Настройки контейнера |
| `go build` | `tsc`, затем `node dist/main.js` | Компиляция и запуск |

Для учебного переноса достаточно двух самостоятельных pnpm-проектов. Не нужны общий workspace, NestJS, ORM, брокер сообщений или отдельный пакет с типами. Используй небольшие функции и существующее разделение на `task`, `location`, `stream`.

## 3. Подготовить каталоги и зависимости

Итоговая структура, которую будешь создавать по шагам:

```text
5-js/
├── README.md
├── compose.yml
├── location-service/
│   ├── src/
│   │   ├── main.ts                  # HTTP-маршруты и запуск
│   │   └── location-service.ts      # Типы локаций и операции Redis
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── tsconfig.json
│   ├── Dockerfile
│   └── .dockerignore
└── task-manager/
    ├── src/
    │   ├── main.ts
    │   ├── task/task-service.ts
    │   ├── location/location-service.ts
    │   └── stream/task-stream.ts
    ├── package.json
    ├── pnpm-lock.yaml
    ├── tsconfig.json
    ├── Dockerfile
    └── .dockerignore
```

Node.js и pnpm запускаются локально, из PowerShell, без контейнера. Проверь установленные инструменты:

```powershell
node --version
pnpm --version
```

Ориентир для этого плана — Node.js 24. Создай `location-service/src` и `task-manager/src`. В каталоге **каждого сервиса** выполни локально:

```powershell
pnpm init
pnpm add express@5 redis
pnpm add -D typescript @types/node @types/express@5
```

Сохраняй `pnpm-lock.yaml`. Проверь поле `packageManager` в каждом `package.json`: оно должно содержать `pnpm@<точная версия>`, соответствующую используемому pnpm. Если поле отсутствует, добавь его с версией из `pnpm --version`. Это позволит использовать ту же версию при сборке образа. Для повторной установки зависимостей используй `pnpm install --frozen-lockfile`.

В `package.json` каждого сервиса добавь `"type": "module"` и команды:

```json
{
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit",
    "start": "node dist/main.js"
  }
}
```

Это фрагмент для добавления к существующему `package.json`, а не его полная замена.

В обоих `tsconfig.json` задай:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "esModuleInterop": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts"]
}
```

При такой ESM-конфигурации относительные импорты пиши с расширением результата сборки: `import ... from './location-service.js'`, даже если исходник называется `.ts`.

**Готово, когда:** в каждом сервисе есть минимальный `src/main.ts`, а локальные `pnpm run typecheck` и `pnpm run build` завершаются успешно.

## 4. Описать контракты данных

Начни с типов, сохрани имена JSON-полей исходника:

```typescript
interface Location {
  id: string;
  name: string;
  description: string;
  longitude: number;
  latitude: number;
}

interface LocationNearMe {
  location: Location;
  distance: number;
}

interface Task {
  id: string;
  name: string;
  description: string;
  timestamp: number;
  location?: Location | null;
}
```

Типы локаций нужны обоим сервисам; для этого небольшого примера допустимо повторить определения в их модулях `location-service.ts`. Не импортируй файлы из соседнего Docker build context. В запросе `location` можно опустить; в ответе задачи без локации возвращай `location: null`, как при сериализации структуры Go.

`id` и `timestamp` передаёт клиент. Для учебных запросов договорись использовать Unix-миллисекунды, как в коллекции Postman. Проверяй `Number.isSafeInteger(timestamp)`: JavaScript `number` не покрывает весь диапазон Go `int64`.

TypeScript не проверяет входящий JSON во время выполнения. До записи в Redis проверяй непустые идентификаторы, строковые поля, конечность чисел и структуру необязательной локации. Для Redis GEO допустимы долгота от −180 до 180 и широта примерно от −85.05112878 до 85.05112878.

**Готово, когда:** корректный объект проходит проверку, а пустой ID, строка вместо координаты и небезопасный timestamp отклоняются с `400`.

## 5. Подключить Redis и поднять два HTTP-сервера

В `main.ts` каждого сервиса:

1. Прочитай настройки из окружения.
2. Создай Redis-клиент, зарегистрируй обработчик `error`, затем выполни `await client.connect()`.
3. Создай Express-приложение и подключи `express.json()` перед маршрутами.
4. Добавь `GET /ping`, возвращающий текст `pong`.
5. Запусти сервер на `0.0.0.0` и порту из `PORT`: локально сервисам нужны разные порты, внутри отдельных контейнеров оба могут использовать `8080`.
6. После маршрутов добавь обработчик ошибок с четырьмя аргументами `(err, req, res, next)`.

Для TypeScript-версии удобно использовать `REDIS_URL=redis://redis:6379/0` вместо отдельного разбора Go-переменных `REDIS_HOST`, `REDIS_PASSWORD`, `REDIS_DB`. Это осознанная замена конфигурации: в новом `compose.yml` нужно передавать именно `REDIS_URL`. Локальный вариант — `redis://localhost:6379/0`. URL с паролем не выводи в логи.

Для Task Manager сохрани `LOCATION_HOST`; в Compose это `http://location-service:8080`. Для порта выбери `PORT` с умолчанием `8080` вместо Go-формата `TASK_MANAGER_HOST=:8080`.

Для разработки сначала запускай приложения локально. Нужен Redis, доступный по `localhost:6379`. Если он не установлен локально, можно запустить только Redis в Docker:

```powershell
docker run --rm -d --name chapter5-ts-redis -p 127.0.0.1:6379:6379 redis:7-alpine
```

Это временное учебное хранилище без гарантии сохранения данных после удаления контейнера. Не запускай второй Redis на уже занятом порту.

В первом терминале, из `5-js/location-service`:

```powershell
$env:REDIS_URL = "redis://localhost:6379/0"
$env:PORT = "8081"
pnpm run build
pnpm start
```

Во втором терминале, из `5-js/task-manager`:

```powershell
$env:REDIS_URL = "redis://localhost:6379/0"
$env:LOCATION_HOST = "http://localhost:8081"
$env:PORT = "8090"
pnpm run build
pnpm start
```

Проверяй `http://localhost:8081/ping` и `http://localhost:8090/ping`. После изменения исходников повтори сборку и запуск; процесс останавливается через `Ctrl+C`. Переменные PowerShell задаются отдельно в каждом терминале. Контейнеризация приложений появится на шаге 11 как часть урока Compose.

Express 5 передаёт исключения и отклонения Promise из `async`-обработчиков в middleware ошибок. Некорректный JSON и ошибки проверки входа возвращай с `400`, отсутствие объекта — с `404`, неожиданные ошибки — с `500`. Подробности внутренних ошибок оставляй в логах.

**Готово, когда:** оба сервиса подключаются к Redis, `/ping` отвечает, ошибки имеют JSON-формат. `pong` означает доступность HTTP-сервера; он сам по себе не проверяет соседние сервисы.

## 6. Реализовать Location Service

В `location-service/src/location-service.ts` последовательно напиши:

1. `persistLocation(location)` — `HSET location:<id>`, затем `GEOADD locations`.
2. `fetchLocation(id)` — `HGETALL location:<id>`. Пустой Hash означает отсутствие локации; числовые строки преобразуй обратно в числа.
3. `nearByLocations(longitude, latitude, unit, distance)` — геопоиск с расстояниями по возрастанию, затем чтение Hash каждой найденной локации.

Сохрани структуру Redis из Go:

| Ключ | Тип | Содержимое |
| --- | --- | --- |
| `location:<id>` | Hash | `Id`, `Name`, `Description`, `Longitude`, `Latitude` |
| `locations` | GEO / Sorted Set | ID локации и её координаты |

В node-redis используй `hSet`, `hGetAll`, `geoAdd`. Вместо устаревшего Redis `GEORADIUS` можно использовать `GEOSEARCH` через клиентский метод с возвратом расстояний, например `geoSearchWith`; сверь аргументы с типами установленного `redis`. Порядок координат — **longitude, latitude**.

Добавь маршруты в `main.ts`:

| Метод | Путь | Успешный ответ |
| --- | --- | --- |
| `POST` | `/location` | `201`, `{ location, created: true, message }` |
| `GET` | `/location/nearby?longitude=...&latitude=...&distance=1&unit=km` | `200`, `{ locations: [{ location, distance }] }` |
| `GET` | `/location/:id` | `200`, `{ location }`; отсутствующая локация — `404` |

В Express зарегистрируй `/location/nearby` **раньше** `/location/:id`, иначе `nearby` может быть принят за ID. `unit` читай из query string; разреши `m`, `km`, `mi`, `ft`, по умолчанию `km`. Проверяй положительное конечное расстояние и наличие координат до преобразования: `Number('')` возвращает `0`.

**Готово, когда:** две близкие локации находятся в радиусе 1 км, далёкая не находится, а неизвестный ID даёт `404`. Если GEO-индекс ссылается на отсутствующий Hash, обработай это явно, не разыменовывай отсутствующий объект.

## 7. Написать HTTP-клиент Location Service

В `task-manager/src/location/location-service.ts` перенеси функции Go:

1. `findLocation(id)` — `GET /location/:id`; `404` превращается в `null`, остальные неуспешные статусы — в ошибку.
2. `addLocation(location)` — сначала `findLocation`; если такой ID уже есть, ничего не добавляй. Иначе отправь `POST /location` и проверь статус.
3. `findLocationNearMe(...)` — сформируй query string и верни массив из поля `locations` ответа.

Используй встроенный `fetch`, кодируй ID через `encodeURIComponent`, параметры — через `URLSearchParams`. Задай ограничение времени запроса, например через `AbortSignal.timeout(5000)`. Проверяй HTTP-статус и ожидаемую форму JSON: `as Location` не выполняет проверку ответа.

**Готово, когда:** Task Manager получает локацию по HTTP, не создаёт существующую повторно и возвращает контролируемую ошибку при недоступном Location Service.

## 8. Реализовать публикацию в Redis Streams

В `task-manager/src/stream/task-stream.ts` напиши аналоги `CreateTaskMessage` и `Publish`:

1. Собери сообщение из `task_id`, `timestamp`, `location_id`.
2. Для задачи без локации используй пустую строку `location_id`, как в Go.
3. Выполни `XADD task-stream * ...` через `client.xAdd`. Числовой timestamp передавай строкой.

Это Streams, а не Redis Pub/Sub. На этом этапе не пиши потребителя: в папке `5` его нет.

**Готово, когда:** после публикации `XRANGE task-stream - +` показывает нужные поля и автоматически созданный ID события.

## 9. Реализовать хранение задач

В `task-manager/src/task/task-service.ts` пиши функции в таком порядке:

1. `persistTask(task)` — при наличии локации вызови `addLocation`; сохрани Hash задачи; обнови Sorted Set; опубликуй событие.
2. `fetchTask(id)` — прочитай Hash; если он пустой, верни `null`; преобразуй timestamp в число; при наличии ссылки получи локацию по HTTP.
3. `fetchTasks()` — прочитай ID через `ZRANGE tasks 0 -1`, затем собери задачи через `fetchTask`. Порядок — по возрастанию timestamp.
4. `deleteTask(id)` — `UNLINK task:<id>`, затем `ZREM tasks <id>`.

| Ключ | Тип | Содержимое |
| --- | --- | --- |
| `task:<id>` | Hash | `Id`, `Name`, `Description`, `Timestamp`, необязательное поле `location` с ID |
| `tasks` | Sorted Set | member = ID задачи, score = timestamp |
| `task-stream` | Stream | `task_id`, `timestamp`, `location_id` |

Сохрани регистр полей Hash: JSON использует `id`, а Redis Hash — `Id`. Для отсутствующего объекта проверяй пустоту результата `hGetAll`, а не только его truthiness.

Повторный POST того же ID перезаписывает поля и создаёт новое событие. В Go при сохранении без локации старая ссылка `location` остаётся в Hash. В TS-варианте явно удаляй её через `HDEL`, если выбранная семантика POST — полная замена задачи; это исправление исходного поведения.

Удаление задачи сохраняет локацию и историю событий. Сохранение Hash, индекса и события выполняется последовательно: сбой может оставить частичный результат. Не обещай атомарность между HTTP и Redis.

**Готово, когда:** задачи читаются в нужном порядке, неизвестная задача возвращает `null`, после удаления ID исчезает из Hash и индекса, событие остаётся.

## 10. Собрать HTTP API Task Manager

В `task-manager/src/main.ts` соедини Redis, HTTP-клиент, публикацию событий и функции задач. Добавь маршруты:

| Метод | Путь | Результат |
| --- | --- | --- |
| `GET` | `/task` | `200`, `{ tasks: [...] }` |
| `POST` | `/task` | `201`, `{ task, created: true, message: "Task Created Successfully" }` |
| `GET` | `/task/:id` | `200`, `{ task }`, либо `404` |
| `DELETE` | `/task/:id` | `200`, `{ id, message: "Task deleted" }`, даже если ID отсутствовал |

Для `GET /task/:id` с локацией дополнительно запроси соседей в радиусе 1 км и добавь `locationsNearMe`. Удали собственную локацию через `filter` по ID во всём массиве. Для списка `/task` соседей не запрашивай.

**Готово, когда:** ответы имеют те же JSON-обёртки, что в Go; без локации нет поля `locationsNearMe`.

## 11. Упаковать каждый сервис в Docker

После локальной проверки переходи к контейнерам. Создай в каждом сервисе `.dockerignore` с `node_modules`, `dist`, логами и `.env`. Простой Dockerfile для обоих проектов:

```dockerfile
FROM node:24-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
RUN pnpm run build && pnpm prune --prod
USER node
EXPOSE 8080
CMD ["node", "dist/main.js"]
```

Corepack использует версию pnpm из `packageManager`. Зависимости копируются раньше исходников, чтобы изменение `.ts` не сбрасывало слой установки pnpm. В отличие от Go, скомпилированному JavaScript нужен Node.js во время исполнения. `EXPOSE` описывает порт, а публикует его секция Compose `ports`. Команды установки зависимостей и сборки внутри Dockerfile нужны для самостоятельной сборки образа; при разработке ты выполняешь их локально.

**Готово, когда:** каждый образ собирается из собственной папки, содержит `dist/main.js` и запускается с переданными настройками Redis.

## 12. Написать `5-js/compose.yml`

Начни с трёх сервисов: `redis`, `location-service`, `task-manager`. Это новый файл, исходный `5/compose.yml` менять не требуется.

1. Для Redis оставь `image: redis:7-alpine` и добавь healthcheck через `redis-cli ping`.
2. У приложений укажи `build.context` на их каталоги. Если используешь `image`, дай TS-образам отдельные имена, например `task-manager-ts:0.1`.
3. Передай обоим приложениям `REDIS_URL: redis://redis:6379/0` и `PORT: "8080"`.
4. Task Manager передай `LOCATION_HOST: http://location-service:8080`.
5. Опубликуй только `task-manager`: `"8090:8080"`.
6. Воспроизведи сети исходника: Redis и Task Manager подключи к `redis-network`, Location Service — к `redis-network` и `location-network`.
7. Для зависимости приложений от Redis используй расширенную форму `depends_on` с `condition: service_healthy`. Task Manager также может ожидать здорового Location Service.
8. Добавь обоим приложениям healthcheck `/ping` средствами Node.js: в этом образе мы не устанавливаем `curl`.

Пример команды healthcheck приложений:

```yaml
healthcheck:
  test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:8080/ping').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
  interval: 10s
  timeout: 5s
  retries: 5
  start_period: 5s
```

Пример зависимости:

```yaml
depends_on:
  redis:
    condition: service_healthy
```

В текущем Go Compose все три контейнера уже имеют общую `redis-network`. Отдельная `location-network` подключена только к Location Service и не изолирует его от Task Manager. Имена сервисов работают через общую сеть; `localhost` внутри контейнера указывает на сам контейнер.

`depends_on` с коротким списком задаёт порядок запуска, но не готовность Redis. Проверки здоровья при старте также не заменяют обработку отказов во время работы.

Для первого прохода можно сохранить отсутствие настроенного тома, как в исходнике. Не рассчитывай на сохранность данных при пересоздании Redis. Если нужно сохранять учебные данные, отдельным следующим упражнением добавь именованный volume на `/data` и настрой AOF; это дополнение к примеру книги.

**Готово, когда:** `docker compose -p chapter5-ts config` проходит, а контейнеры видят друг друга по именам сервисов без публикации Redis и Location Service на хост.

## 13. Пройти сквозную проверку

Следующие команды выполняются **из `5-js` после написания кода и конфигурации**:

Перед запуском полного Compose останови локальные Node.js-процессы, чтобы освободить `8090`. Если запускал временный Redis командой выше, останови его через `docker stop chapter5-ts-redis`; из-за `--rm` контейнер будет удалён. Для Compose используются адреса контейнеров из шага 12, а не локальные настройки терминалов.

```powershell
docker compose -p chapter5-ts config
docker compose -p chapter5-ts up --build -d
docker compose -p chapter5-ts ps
docker compose -p chapter5-ts logs task-manager location-service
Invoke-RestMethod http://localhost:8090/ping
```

Отдельное имя проекта отделяет контейнеры и сети от Go-варианта, но не освобождает порт `8090`. Если Go-версия уже занимает его, останови её либо выбери другой порт хоста для TS и измени URL проверок.

Создай задачу без локации:

```powershell
$body = @{
  id = "task-ts-001"
  name = "Read chapter 5"
  description = "Port the example to TypeScript"
  timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method Post -Uri http://localhost:8090/task -ContentType "application/json" -Body $body
Invoke-RestMethod http://localhost:8090/task
Invoke-RestMethod http://localhost:8090/task/task-ts-001
docker compose -p chapter5-ts exec redis redis-cli HGETALL task:task-ts-001
docker compose -p chapter5-ts exec redis redis-cli ZRANGE tasks 0 -1 WITHSCORES
docker compose -p chapter5-ts exec redis redis-cli XRANGE task-stream - +
Invoke-RestMethod -Method Delete -Uri http://localhost:8090/task/task-ts-001
```

Затем добавь к телу задачи поле `location`:

```json
{
  "location": {
    "id": "location-ts-001",
    "name": "Shop",
    "description": "A shop near home",
    "longitude": 30.5234,
    "latitude": 50.4501
  }
}
```

Это дополнение к полному телу задачи, а не самостоятельный `POST /task`. Создай вторую задачу с другой локацией рядом, например `30.5240, 50.4505`, и третью с далёкой локацией. При чтении первой задачи ожидай рядом вторую локацию; собственная и далёкая точки должны отсутствовать.

При локальном запуске проверь Location Service напрямую из PowerShell:

```powershell
Invoke-RestMethod "http://localhost:8081/location/nearby?longitude=30.5234&latitude=50.4501&distance=1&unit=km"
```

В полном Compose этот порт не опубликован: для прямой проверки Location Service потребуется временно опубликовать его порт. Запросы Task Manager проверяют межсервисную связь и без этого.

Повтори сценарии из существующих коллекций [Task Manager](../5/task-manager/Task-Manager.postman_collection.json) и [Location Service](<../5/location-service/Location Service.postman_collection.json>). Для первой выставь `baseUrl` на опубликованный порт; для второй нужен доступ из Docker-сети либо временная публикация порта только для локальной проверки. Статус `400` для некорректного JSON — намеренное отличие от ошибочного `500` в Go.

Минимальные проверки, которые стоит сохранить как повторяемый сценарий с assertions:

- Создание → чтение → список → удаление → `404` при повторном чтении.
- Сортировка двух задач с разными timestamp.
- Поиск соседей: своя локация исключена, близкая есть, далёкой нет.
- Событие содержит `task_id`, строковый `timestamp` и `location_id`; без локации последнее поле пустое.
- Невалидный вход даёт `400`; недоступный Redis или Location Service не приводит к ложному успешному ответу.

Коллекции могут быть основой проверок, но сначала сверяй их ожидания с выбранными исправлениями поведения. Для небольших проверок функций достаточно встроенных `node:test` и `node:assert/strict`; отдельный тестовый фреймворк не обязателен.

После урока останови TS-проект:

```powershell
docker compose -p chapter5-ts down
```

## 14. Что сохранить, а какие ошибки исходника не повторять

| Место в Go | Решение для TS |
| --- | --- |
| В `PersistTask` после ошибки `ZADD` возвращается ошибка предыдущего `HSET` | Использовать `await` и передавать фактическую ошибку операции |
| HTTP-клиент не проверяет все неуспешные статусы | Проверять статус каждого запроса; только ожидаемый `404` превращать в отсутствие |
| `unit` читается как параметр пути, хотя передаётся в query string | Читать `req.query.unit` |
| `excludeSelf` удаляет себя только с первой позиции | Фильтровать весь список по ID |
| Некорректное тело запроса обрабатывается как ошибка сервера | Возвращать `400` |
| Повторный POST без локации оставляет старую ссылку в Hash | При полной замене явно удалять поле `location` |
| Hash, индексы и Stream обновляются раздельно | Сохранить простую последовательность, явно учитывать частичные записи |

Не добавляй пока авторизацию, UI, обновление через отдельный PUT, потребителя Streams и распределённые транзакции. Учебный результат — тот же путь данных: **HTTP → Task Manager → Location Service → Redis + событие Stream**, с запуском через Compose.

## Документация для реализации

План сопоставлен с локальным кодом главы 5; детали Express, node-redis и Compose сверены через Context7. Аргументы методов сверяй с установленными версиями и их TypeScript-типами.

- [Express: обработка ошибок](https://expressjs.com/en/guide/error-handling.html) — передача ошибок из async-обработчиков Express 5.
- [node-redis](https://github.com/redis/node-redis#readme) — подключение, обработчик `error`, команды и формат Redis URL.
- [pnpm: команды](https://pnpm.io/cli/add) и [Docker](https://pnpm.io/docker) — зависимости, lock-файл и сборка образов.
- [Docker Compose: порядок запуска](https://docs.docker.com/compose/how-tos/startup-order/) — `depends_on` и `service_healthy`.
- [Docker Compose: сети](https://docs.docker.com/compose/how-tos/networking/) — обращения по именам сервисов.
- [Docker Compose: имя проекта](https://docs.docker.com/compose/how-tos/project-name/) — изоляция учебных запусков через `-p`.
