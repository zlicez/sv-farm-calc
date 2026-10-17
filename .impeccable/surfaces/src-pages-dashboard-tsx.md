---
version: 1
slug: "src-pages-dashboard-tsx"
primary_target: "src/pages/Dashboard.tsx"
related_targets: ["src/components/layout/AppShell.tsx","src/pages/CropCalculatorPage.tsx","src/pages/ProcessingPage.tsx","src/pages/SeedBudgetPage.tsx","src/pages/EncyclopediaPage.tsx"]
---

# Менеджер фермы

Mode: Operate. Target: src/pages/Dashboard.tsx and shared application UI.

## Direction contract

THESIS: Знакомый рабочий хаб с параметрами, планом и календарём; узнаваемость создают подлинные ресурсы Stardew Valley.

OWN-WORLD: Днём — пергамент, коричневый текст, деревянная пиксельная рамка и зелёное действие. Ночью — синие поверхности, тёплый текст и светлые состояния. Оригинальные спрайты предметов и игровые кириллические глифы хранятся локально.

STORY: Задать состояние фермы, увидеть прибыль и даты, применить план, затем отмечать сборы и запасы. Прогноз подписан отдельно.

FIRST VIEWPORT: Компактная навигация и тема слева, дата сверху, параметры рядом с рекомендацией. В плане крупно видны культура, затраты, прибыль и действие. Телефон использует меню и один столбец.

FORM: Существующая структура рабочего приложения, визуальный мир прямо задан пользователем: оригинальная Stardew Valley. Случайный выбор другой эстетики не применяется.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Scope

Обновить все экраны и общие компоненты. Извлечь GameIcon, CropSelect, ThemePicker, тематические токены и состояния.
Не менять формулы, идентификаторы культур или формат сохранений фермы. Новая настройка темы имеет отдельный ключ.
Проверить обе темы, системное предпочтение, перезагрузку, меню, диалоги, формы, длинные подписи и узкий экран.
