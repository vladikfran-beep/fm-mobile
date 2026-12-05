# FM Mobile

Особистий футбольний менеджер для телефона: vanilla HTML/CSS/JS, ES-модулі, без збірки і бекенду.

Грати: https://vladikfran-beep.github.io/fm-mobile/

## Структура

- `index.html`, `manifest.webmanifest`, `icons/` — сторінка та іконка для головного екрана
- `css/main.css` — стилі (темний мінімалізм, mobile-first)
- `js/main.js` — старт і маршрути
- `js/router.js` — навігація через `#/шлях`
- `js/state.js` — поточна сесія та створення кар'єри
- `js/save.js` — сейви: IndexedDB, 3 слоти, схема та міграції, експорт/імпорт
- `js/ui/` — екрани
- `data/leagues/` — ліги та клуби
