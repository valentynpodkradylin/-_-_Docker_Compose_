# Location Service на TypeScript

Перенос `5/location-service` на Express 5 и node-redis. Для локального запуска нужны Node.js 24+, pnpm и Redis 6.2+.

Из этой папки в PowerShell:

```powershell
pnpm install --frozen-lockfile
$env:REDIS_URL = 'redis://localhost:6379/0'
$env:PORT = '8081'
pnpm run build
pnpm start
```

По умолчанию: `REDIS_URL=redis://localhost:6379/0`, `PORT=8080`. Переменные Go `REDIS_HOST`, `REDIS_PASSWORD`, `REDIS_DB` заменены на `REDIS_URL`; пароль и номер базы указываются в URL. При потере соединения Redis запросы получают `500`; для восстановления соединения перезапусти сервис.

| Метод | Путь | Ответ |
| --- | --- | --- |
| GET | `/ping` | `pong` |
| POST | `/location` | `201`, `{ location, created: true, message }` |
| GET | `/location/:id` | `{ location }` или `404` |
| GET | `/location/nearby?longitude=-0.082966&latitude=51.517336&distance=1&unit=km` | `{ locations: [{ location, distance }] }` |

Тело POST:

```json
{
  "id": "station-1",
  "name": "Liverpool Street Station",
  "description": "Station for Tube and National Rail",
  "longitude": -0.082966,
  "latitude": 51.517336
}
```

Повторный POST обновляет локацию и GEO-индекс. Поля обязательны; `id` — непустая строка. Долгота от −180 до 180, широта от −85.05112878 до 85.05112878. Ошибочный JSON и входные данные дают `400`. Расстояние положительное, единицы: `m`, `km` (по умолчанию), `mi`, `ft`. Результаты отсортированы по расстоянию, исходная точка включается.

Сохранены ключи Go: Hash `location:<id>` с полями `Id`, `Name`, `Description`, `Longitude`, `Latitude` и GEO `locations`. Запись Hash и GEO последовательная: при ошибке второй команды возможна частичная запись. Ссылка GEO на отсутствующий Hash даёт `500`. `/metrics` из Go в этот перенос не включён.

Проверка типов:

```powershell
pnpm run typecheck
```

Для ручных запросов импортируй [Location Service.postman_collection.json](<Location Service.postman_collection.json>) через **Import** в Postman. В переменной коллекции `baseUrl` по умолчанию указан `http://localhost:8081` для локального запуска. Для Docker Compose установи `http://localhost:8888`.

Запускай запросы по порядку или через Collection Runner: проверка `/ping`, три запроса создания локаций, чтение и поиск рядом, затем ошибки `400` и `404`. В коллекции 13 запросов с автоматическими проверками статусов и ответов. В радиусе 1 км будут исходная и близкая точки; далёкая не попадёт в результат. Созданные локации остаются в Redis; повторный POST с тем же ID обновляет запись.
