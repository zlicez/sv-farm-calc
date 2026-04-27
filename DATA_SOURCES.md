# 📚 Источники данных

## Версия игры

Все цены, тайминги, регенерация, доступность по годам — для **Stardew Valley 1.6.x**
(последний крупный апдейт игры 2024 года, актуальная стабильная ветка на момент сборки MVP).

В исходном брифе была указана версия **1.16.5** — такой версии не существует, это
явно опечатка. Используем 1.6.x.

## Дата проверки

- Каталог `src/data/crops.ts` — собран на основе общеизвестных значений,
  стабильных с релиза 1.6.0 (март 2024) и подтверждённых в патчах вплоть до 1.6.15.
- Дата последней сборки и сверки: см. git-коммиты репозитория.

## Основной источник

- **Stardew Valley Wiki** (`stardewvalleywiki.com`) — страницы конкретных культур
  и общая страница [Crops](https://stardewvalleywiki.com/Crops).
- Раздел **Artisan Goods** для формул цены банок и бочек:
  [Preserves Jar](https://stardewvalleywiki.com/Preserves_Jar),
  [Keg](https://stardewvalleywiki.com/Keg).
- Раздел **Farming**:
  [Farming](https://stardewvalleywiki.com/Farming) — для бонусов профессий
  (Tiller, Artisan, Agriculturist).

## Используемые правила

| Правило | Источник | Реализация |
|---|---|---|
| Цена Pickles / Jam | `2 × baseSellPrice + 50` | `data/processing.ts → preservesJarPrice` |
| Цена Wine | `3 × baseSellPrice` | `data/processing.ts → wineKegPrice` |
| Цена Juice | `floor(2.25 × baseSellPrice)` | `data/processing.ts → juiceKegPrice` |
| Время Pickles | `4000` мин (~2.78 дня) | `PRESERVES_JAR_MINUTES` |
| Время Wine | `10000` мин (~6.94 дня) | `KEG_WINE_MINUTES` |
| Время Juice | `6000` мин (~4.17 дня) | `KEG_JUICE_MINUTES` |
| Время Pale Ale / Beer | `1750` мин (~1.22 дня) | `KEG_ALE_MINUTES` |
| Tiller (+10%) | Уровень 5 Farming | применяется к `vegetable` и `flower` на raw |
| Artisan (+40%) | Уровень 10 Farming | применяется к Pickles/Jam/Wine/Juice |
| Шанс доп. картофеля | `~20%` | `crops.ts → extraYieldChance: 0.2` |

## Конфликты и заметки

Где данные могут отличаться между источниками или требовать ручной проверки:

1. **Carrot / Summer Squash / Broccoli** — добавлены в 1.6. Некоторые старые
   калькуляторы и таблицы их не содержат. Цены и тайминги взяты из вики 1.6.
2. **Coffee Bean** — нестандартный продукт переработки (5 зёрен на 1 единицу
   кофе в бочке за 2 часа = 120 минут). В каталоге зафиксировано
   `K_FIXED("Coffee", 150, 120)`.
3. **Tulip / Blue Jazz / Poppy / Summer Spangle / Sunflower / Fairy Rose** —
   цветы в банке не консервируются (обычно), но могут идти в бочку как Mead
   (`200g` за 10000 мин). В каталоге для них `preservesJar = NONE`,
   `keg = K_FIXED("Mead", 200, 10000)`.
4. **Sweet Gem Berry** — ни банка, ни бочка не принимают его. В каталоге `NONE/NONE`.
5. **Unmilled Rice** — через мельницу превращается в `Rice`, но
   мельница — отдельный механизм, не входит в MVP. В переработке стоит `NONE/NONE`.
6. **Hot Pepper / Tomato / Eggplant** — формально фрукты по классификации игры
   (даже хотя в кулинарии — овощи). В каталоге `productType: "fruit"`, поэтому
   Tiller на них не применяется (это соответствует поведению игры).
7. **Ancient Fruit (greenhouse)** — отдельная запись `ancient_fruit_gh`
   с `seasons: ["any"]`, чтобы в калькуляторе можно было сравнить «улица 84 дня»
   vs «теплица 112 дней».
8. **Pale Ale / Beer fixed price** — в игре фиксированы; формулу `3x` на хмель
   и пшеницу применять нельзя.

## Что НЕ учтено в MVP

- **Качество урожая** (Silver/Gold/Iridium) — точка расширения помечена в коде.
- **Удобрения** (Speed-Gro, Quality, Hyper) — то же.
- **Гигантские культуры** (Cauliflower, Melon, Pumpkin, Powdermelon) — упомянуты в
  заметках, но в формулах не моделируются (стохастический процесс).
- **Островная ферма / Зимние семена / Пещера для летучих мышей** — расширение
  каталога без правки кода.
- **Travelling Cart рандомизация цены** — для семян Sweet Gem Berry зафиксировано
  типовое 1000g.
- **Лимиты машин** (количество банок/бочек) — пока считаем «на одну машину».

## Как обновить данные

Все значения собраны в одном файле — `src/data/crops.ts`. Для апдейта:

1. Найти культуру по `id`.
2. Скорректировать поле (`seedPrice`, `sellPriceBase`, `growthDays`, `regrowthDays`,
   `fruitsPerHarvest`, `extraYieldChance`).
3. Если изменилась переработка — поменять `processing.preservesJar` или `keg`.
4. Запустить `npm run typecheck` — TypeScript подскажет, если типы поехали.
5. UI обновится автоматически.

Никакой базы данных и API в MVP нет — можно править руками, коммитить, ревьюить.
