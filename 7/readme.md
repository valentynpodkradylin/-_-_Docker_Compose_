docker compose -f base-compose.yaml \
 -f monitoring/docker-compose.yaml \
 -f event-service/capture-traffic-docker-compose.yaml \
 -f location-service/docker-compose.yaml \
 -f task-manager/capture-traffic-docker-compose.yaml \
 -f hoverfly/docker-compose.yaml \
 up

 <!-- Для вашего Hoverfly v1.3.6 самый быстрый способ — заменить нерабочий импорт Firebase на Bootstrap 3 через Chrome DevTools → Local Overrides. Я проверил Bootstrap 3.4.1 на вашем localhost:8888/dashboard — CSS загрузился и применился к панелям. Документация Bootstrap 3.4

1. Откройте дашборд, нажмите F12 → Network и обновите страницу.
2. Нажмите правой кнопкой на styles.67987d6340d50edd5d8c.css → Override content. Если Chrome попросит выбрать папку, выберите пустую папку и разрешите доступ.
3. В открывшемся CSS замените только первый @import на эту строку, сохраните через Ctrl+S и обновите страницу с открытым DevTools.

   @import url("https://cdn.jsdelivr.net/npm/bootstrap@3.4.1/dist/css/bootstrap.min.css");

Подмена действует в Chrome при открытом DevTools. Она возвращает базовое оформление Bootstrap, которое может отличаться от оригинальной темы Hoverfly. Инструкция Chrome по Local Overrides -->
