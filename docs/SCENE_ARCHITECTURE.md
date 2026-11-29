# TKGame — архитектура многослойных сцен (TK-SCENE-001)
Версия 1.0 · Статус: проект архитектурного контракта для независимой приёмки. **Scene v1 не реализован в текущем runtime.**

## 1. Аудит main: что реализовано
| Компонент | Пролог | Глава I |
|---|---|---|
| Локации | site/prologue/content.js: rooms с ID office/cockpit/lab/analysis/airlock | site/chapter/data.js: locations + site/chapter/story.js: D.ship |
| Игровое состояние | site/prologue/engine.js: state.room, adjacent(), dispatch(move), restore(version=1) | site/chapter/engine.js: state.location, state.ship, dispatch(ship/move), restore(version=1) |
| Художественный рендер | site/prologue/prologue.js, prologue.css: room-* или scene-* при наличии экипажа; процентные fixtures, embedded actor, panorama, FX | site/chapter/ui.js, style.css, fx.js: сцены, hotspots, отдельные crew-figure, D.crewPosts/D.crewStature, panorama |
| Навигация | Через office; между периферийными отсеками прямого ребра нет | Внутри шаттла пункты меню позволяют напрямую открыть любой из 5 отсеков |
| Сохранения | auto tkgame-prologue-auto-v2 и manual tkgame-prologue-manual-v2 | auto tkgame-chapter1-auto-v1 и manual tkgame-chapter1-manual-v1 |

Интро, пролог, портовые локации, панели предметов, диалоги, журнал, выборы, санкции и расследования уже действуют. Нельзя молча заменить их архитектурой новых сцен. Существующие room/ship/location IDs — контракты сохранений. В главе D.ship задаётся в story.js; crewPosts тоже там. В прологе некоторые говорящие NPC нарисованы внутри scene-*.webp, а отдельный HTML actor — зона клика; в главе спутники в порту частично представлены отдельными картинками, но основные NPC ряда сцен по-прежнему встроены в фон.

## 2. Рекомендуемая структура Scene v1
Система описывает отображение, а не создаёт новый сюжетный движок:
1. **Scene registry**: статичные сцены, ID, camera, фон, prop variants, actor slots, doors, masks, lights, map nodes.
2. **Scene resolver**: берёт только актуальное game state через отдельный prologue/chapter adapter; вычисляет видимое состояние, не присваивая факты самостоятельно.
3. **Scene compositor**: единое преобразование координат и depth sorting; отрисовка BG, REAR, персонажей и предметов, OCCLUDERS, теней, FX.
4. **Interaction overlay**: кликабельные полигоны/клавиатурный focus, aria-label; отправка семантического события существующему dispatcher.
5. **Navigation adapter**: проверяет исходное игровое правило перемещения и unlock; отображение физического графа не является разрешением входа.
6. **Asset cache**: подгрузка видимых и ближайших ресурсов, fallback на старый фон и кнопки; не дублирует состояние инвентаря.

Модуль не должен напрямую редактировать evidence, inventory, tick, trust, prior, sanction. При отсутствии новой схемы должен сохраняться полностью работающий legacy renderer. Feature flag — по одной сцене, не глобальная одномоментная замена.

## 3. Нормализованная система координат
Для каждой сцены задаётся **исходный размер эталона** Sw×Sh. Координаты любой точки u,v ∈ [0,1]: x=u·Sw, y=v·Sh; начало (0,0) — левый верх, (1,1) — правый низ. Нормализуются polygon hotspots, feetAnchor, headAnchor, occlusion masks, falloff и точки света. Для существующих процентов u=xPercent/100, v=yPercent/100. Не смешивать проценты окна браузера с координатами художественного полотна.

Камера каждой сцены фиксированная (ракурс/горизонт/перспектива неизменны). Базовая производственная камера нового арта: 1920×1080. Legacy-кабинет: 508×508. Действующие портретно-панорамные виды пролога: сетка 764×508; фактические размеры изображений проверяются при импорте.

Вывод во viewport Vw×Vh:
- contain: s=min(Vw/Sw,Vh/Sh), пустые поля допускаются;
- cover: s=max(Vw/Sw,Vh/Sh), учитывается обрезка;
- panorama: соотношение эталона сохраняется на длинной ленте, видимая часть перемещается с прокруткой;
- displayedX=offsetX+s·u·Sw−scrollX; displayedY=offsetY+s·v·Sh−scrollY; offset определяется fit и align.
**Одна матрица трансформации** для BG, actor, prop, mask, hit polygon, light, контактных теней. На resize, devicePixelRatio, pinch/scroll обновлять синхронно. В координаты клика применять обратную матрицу. Камера в сцене неподвижна; допустимо двигать только viewport по панораме, а не менять перспективу мира.

## 4. Слои и глубина
Порядок мира: BG → REAR → дальние предметы → floor decals → **контактные тени** → depth-sorted актёры/предметы → передние заслонки/occlusion masks → локальный свет/FX → interactive overlay → интерфейс/диалог. OCCLUDERS могут иметь переднюю и заднюю половины: перекрывать лицо персонажа только если объект геометрически между ним и камерой. Прозрачная часть маски не перехватывает нажатие.

Глубина актёра определяется точкой feetY на полу. Калибровка примерная: t=clamp((feetY−farY)/(nearY−farY),0,1), scale=lerp(scaleFar,scaleNear,t)×statureFactor. **Не принимать формулу за доказательство масштаба**: художник утверждает для комнаты контрольный рост у ближней и дальней опоры, линии схода, позицию ног и высоту спрайта. Сортировка сущностей на одной плоскости по feetY + явные depthOverrides для сложной мебели.

Контактная тень — независимое изображение или процедурный слой с привязкой к ногам. Свет: ambient grade помещения + локальные источники с anchor/radius/tint/pulse, lightProfile актёра, опциональные shadow masks. Свет не должен затемнять UI. Убирать дорогостоящие пульсации в prefers-reduced-motion и на low-end, оставляя статичное освещение.

## 5. Предлагаемый манифест для кабинета
**Иллюстрация схемы**, не новый существующий файл и не утверждённые координаты позы. Пути к основному фону указываются относительно site/.

~~~json
{
  "schemaVersion": 1,
  "sceneId": "ship.office",
  "legacy": {
    "prologueRoom": "office",
    "chapterLocation": "office",
    "chapterShip": "office"
  },
  "referenceSize": { "width": 508, "height": 508 },
  "camera": { "mode": "fixed", "fit": "panorama", "align": [0.5, 0.5], "horizonY": 0.35 },
  "layers": [
    { "id": "bg", "kind": "raster", "src": "prologue/assets/room-office.webp", "plane": 0 }
  ],
  "actorSlots": [
    { "id": "near-visitor", "feet": [0.70, 0.88], "facing": "left", "depth": "near" }
  ],
  "interactions": [
    { "id": "office.terminal", "point": [0.54, 0.43], "legacyPrologueAction": ["panel", "terminal"], "legacyChapterPanel": "terminal" },
    { "id": "office.desk", "point": [0.39, 0.63], "legacyPrologueAction": ["panel", "desk"], "legacyChapterPanel": "deductions" },
    { "id": "office.diary", "point": [0.11, 0.59], "legacyPrologueAction": ["panel", "diary"], "legacyChapterPanel": "diary" }
  ],
  "doors": [],
  "stateBindings": []
}
~~~

Координаты точек взяты из действующих fixtures; положение actorSlot/horizon — **неизмеренные кандидаты**, подлежат калибровке. В future manifest stateBindings описываются только безопасными предикатами (itemHeld, flagTrue, evidenceFound, npcAvailable), без eval и произвольного JS. Реальный adapter каждой главы сам переводит interactionId в поддерживаемый dispatch.

## 6. Интерактивные объекты и предметы
Stateful prop: objectId, layer, pivot, stateId, imageByState, hotspotPolygon, optional detailSceneId, availabilityPredicate. Состояния closed/open/empty/locked/damaged вводятся только если механика существует. Пример «шкаф»: по нажатию вызывается существующая проверка допуска → detailScene со своим статичным кадром → предметы отдельными артом и хитбоксами → кнопка «взять» проходит через game dispatcher → prop исчезает из detail/world после подтверждённого game state. Закрытие приближения не повторяет получение предмета; при restore изображение заново вычисляется из инвентаря и флагов.

Отсутствующий PNG или mask = безопасный fallback на legacy art, стандартный hotspot и обычную кнопку; инвентарь и возможность разговора сохраняются. Не создавать второй state store поверх существующих сохранений. Для принципиально новых флагов требуется отдельная версия миграции состояния, backward-compatible restore и round-trip тест; в TK-SCENE-001 этого нет.

## 7. Интерактивные двери, карта и граф
Физический door описывает fromSceneId, toSceneId, doorPolygon, entryAnchor, returnDoorId, isLocked predicate, анимацию и возможную цену времени **только если её одобрят в механиках**. Дверь вызывает текущую проверку перехода, карта использует тот же граф; выход не должен обойти ограничения знания, санкции, стыковки или выбора команды.

**Сейчас в прологе:** office ↔ все четыре других отсека; прямые периферийные переходы запрещены. **Сейчас в главе:** меню позволяет перейти между любыми из пяти отсеков, пока игрок на шаттле. После согласования коридора предложен физический граф office ↔ corridor ↔ {cockpit, lab, analysis, airlock, mess}; до изменения gameplay сохранять старые menu/fast-travel рёбра или адаптер виртуальных переходов. Нельзя выдавать проектируемый коридор за реализованный узел.

## 8. Этапы внедрения и QA
A0 — этот пакет документов, **никакого runtime**.
A1 — одна составная сцена office со старым фоном, полигональными зонами, одной калиброванной позицией feet, dev-overlay, feature-flag fallback.
A2 — один утверждённый интерактивный объект в office с detail/colliders, состояниями и маской, отдельно предмет инвентаря; без изменений сюжета.
A3 — центральный коридор с фиксированной 1920×1080 камерой, дверьми, проверяемым графом.
A4 — столовая, новые точки персонажей и время суток после сценарной приёмки.

Перед каждым изменением runtime: node tests/prologue.mjs, node tests/chapter.mjs, node tests/chapter-ui.mjs, node tests/chapter-crew.mjs, node tests/chapter-prior.mjs, python tests/smoke.py при доступном Playwright, а также ручные desktop/mobile тесты: save→reload, переходы между пятью отсеками, карта, получение предмета, диалог, фон с персонажем, крупный план/назад, полноценный пролог→глава. Тесты перечислены как **план проверки**, не как уже запущенные в этой документальной задаче.
