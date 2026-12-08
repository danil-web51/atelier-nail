'use strict';

/* =========================================================================
   ATELIER DE NAIL — вся интерактивность лендинга
   Порядок разделов:
     1. Интеграция с Telegram и единый конфиг STUDIO_CONFIG
     2. Расписание свободных окон
     3. Данные портфолио
     4. Утилиты
     5. Расписание: получение слотов
     6. Появление секций при скролле
     7. Шапка и мобильное меню
     8. Блокировка скролла страницы
     9. Галерея: фильтры и модальное окно
    10. Прайс: вкладки
    11. Чат-виджет онлайн-записи
    12. Слайдер «До и после»
    13. Горизонтальные ленты на телефоне: перетаскивание мышкой
    14. Конструктор образа
    15. Подстановка данных из STUDIO_CONFIG (data-cfg)
    16. Инициализация
   ========================================================================= */


/* =========================================================================
   1. ИНТЕГРАЦИЯ С TELEGRAM
   =========================================================================

   BOT_TOKEN      — токен бота.
                    1) Откройте Telegram, найдите @BotFather
                    2) /newbot → задайте имя → получите строку вида
                       1234567890:AAH...  — это и есть токен.

   ADMIN_CHAT_ID  — куда присылать заявки.
                    • личный чат: напишите @userinfobot — он вернёт ваш id
                      (число, например 123456789).
                    • группа/канал: добавьте бота администратором, id будет
                      отрицательным и начинаться с -100 (например -1001234567890).
                    • свой id можно также узнать у @getmyid_bot.

   WEBHOOK_URL    — необязательно. Если у вас есть свой бот на Python (aiogram),
                    укажите адрес, принимающий POST с JSON:
                        { text: "готовый текст заявки", booking: {...} }
                    Если вебхук недоступен или ответил ошибкой, скрипт сам
                    переключится на прямой вызов Telegram Bot API.

   ВНИМАНИЕ ПО БЕЗОПАСНОСТИ.
   Токен в браузерном коде виден любому, кто откроет исходники страницы.
   Для боевого сайта: заведите свой эндпоинт (Python/Node/serverless-функцию),
   положите токен в переменные окружения сервера и укажите адрес в WEBHOOK_URL,
   а BOT_TOKEN оставьте пустым.
   ========================================================================= */

/* --------------------------------------------------------------------------
   ЕДИНЫЙ КОНФИГ СТУДИИ (STUDIO_CONFIG)
   --------------------------------------------------------------------------
   Меняйте данные в одном месте — они подставляются автоматически в:
     • все элементы с атрибутом data-cfg (имя, адрес, телефон, соцсети, карта);
     • отправку заявок на локальный сервер бота (webhookUrl) и ссылку в Telegram (botUrl);
     • расписание свободных окошек (schedule);
     • горизонт бронирования и демо-сетку времени (booking).
   Секретов (токен бота, chat_id) в этом файле нет — сайт публичный.
   -------------------------------------------------------------------------- */

/* --------------------------------------------------------------------------
   АДРЕС ЛОКАЛЬНОГО СЕРВЕРА ЗАЯВОК (site_api.py в папке бота)
   --------------------------------------------------------------------------
   Меняйте адрес только здесь — он подставляется и в отправку заявок,
   и в загрузку свободных окошек из базы бота.
   Порт задаётся в site_api.py (SITE_API_PORT, по умолчанию 8080).

   ВАЖНО для опубликованного сайта (Netlify и т. п.): адрес 127.0.0.1 работает
   только тогда, когда сайт открыт на том же компьютере, где запущен бот.
   Если сайт в интернете и заявки должны попадать в базу бота, укажите здесь
   публичный адрес сервера бота (например 'https://api.ваш-домен.ru') —
   иначе виджет просто предложит клиенту написать в Telegram-бот.
   -------------------------------------------------------------------------- */
const SITE_API_BASE = 'http://127.0.0.1:8080';

const STUDIO_CONFIG = {
  /* --- Основные данные студии --- */
  studio: {
    name: 'Atelier de Nail',
    address: 'г. Москва, ул. Примерная, 12',
    addressHint: 'Студия 4, 2-й этаж · 5 минут от м. Чистые пруды',
    hours: 'Пн–Вс, 10:00–21:00',
    phone: '+7 (999) 123-45-67',
    phoneHref: 'tel:+79991234567',
    mapsUrl: 'https://yandex.ru/maps/?text=Москва%2C%20улица%20Примерная%2C%2012',
    telegram: 'https://t.me/manicure_test_51_bot',
    whatsapp: 'https://wa.me/79991234567',
    vk: 'https://vk.com/manicure_test_51_bot'
  },

  /* --- Отправка заявок --- */
  telegram: {
    /* Токен и chat_id в коде сайта НЕ храним: это секреты, а сайт публичный.
       Заявки принимает локальный сервер бота (site_api.py), он же пишет мастеру.
       Поля оставлены пустыми; прямой вызов Bot API из браузера не используется. */
    botToken: '',
    adminChatId: '',

    /* Куда отправляем клиента, если сервер заявок недоступен.
       Укажите ссылку на СВОЕГО Telegram-бота, например 'https://t.me/ваш_бот'. */
    botUrl: 'https://t.me/manicure_test_51_bot',

    /* Заявки уходят на локальный сервер бота (site_api.py) и сохраняются в его базе */
    webhookUrl: SITE_API_BASE + '/api/booking'
  },

  /* --- Локальный сервер заявок (папка бота, файл site_api.py) --- */
  api: {
    baseUrl: SITE_API_BASE,
    slotsUrl: SITE_API_BASE + '/api/slots', // свободные окошки из базы бота
    /* Работы из раздела «🖼 Портфолио» бота: галерея на сайте обновляется сама,
       как только мастер добавила работу в бота (см. loadPortfolioFromServer).
       Адрес медиа приходит в ответе (mediaUrl) и склеивается с baseUrl. */
    portfolioUrl: SITE_API_BASE + '/api/portfolio',
    /* Сколько работ показываем в галерее на сайте. Сайт — витрина: здесь
       только самые свежие работы мастера. Полное портфолио живёт в
       Telegram-боте — под сеткой стоит кнопка перехода в бот.
       На сервере бота тот же предел задаёт SITE_PORTFOLIO_LIMIT (site_api.py);
       здесь он продублирован, чтобы сайт не показал больше положенного,
       даже если сервер отдаст длинный список. */
    portfolioLimit: 6,
    /* Ключ доступа: заполните, только если в site_api.py задан SITE_API_KEY.
       На портфолио он не влияет: фото и видео браузер запрашивает как обычные
       <img>/<video>, заголовок с ключом к ним не приложить. */
    apiKey: ''
  },

  /* --- Запись: горизонт бронирования и демо-сетка времени --- */
  booking: {
    horizon: 7,
    demoSlots: ['10:00', '11:30', '13:00', '14:30', '16:00', '17:30', '19:00', '20:00'],
    /* Показывать демо-окошки, когда сервер бота недоступен.
       false — виджет честно скажет «свободного времени нет» и предложит
       написать в Telegram-бот, вместо того чтобы придумывать окошки. */
    demoWhenOffline: false
  },

  /* --- Свободные окошки: 'ГГГГ-ММ-ДД' → ['10:00', '14:00', …] --- */
  schedule: {}
};

/* Производные константы — код ниже использует их так же, как раньше */
const BOT_TOKEN = STUDIO_CONFIG.telegram.botToken;
const ADMIN_CHAT_ID = STUDIO_CONFIG.telegram.adminChatId;
const WEBHOOK_URL = STUDIO_CONFIG.telegram.webhookUrl;

const STUDIO = {
  name: STUDIO_CONFIG.studio.name,
  /* Все ссылки «Написать в Telegram» ведут в бот, если он указан */
  telegram: STUDIO_CONFIG.telegram.botUrl || STUDIO_CONFIG.studio.telegram
};


/* =========================================================================
   2. РАСПИСАНИЕ СВОБОДНЫХ ОКОШЕК
   =========================================================================

   Формат: ключ — дата в виде 'ГГГГ-ММ-ДД', значение — массив свободного
   времени 'ЧЧ:ММ'. Всё, чего нет в SCHEDULE, считается занятым.

   Пример:
     const SCHEDULE = {
       '2026-12-06': ['10:00', '11:30', '14:00', '17:30'],
       '2026-12-07': ['12:00', '19:00']
     };

   ОТКУДА БЕРУТСЯ ДАННЫЕ:
     1) При загрузке страницы виджет запрашивает свободные окошки у локального
        сервера бота: GET <SITE_API_BASE>/api/slots (см. loadScheduleFromServer).
        Сервер отдаёт только реально свободное время из базы бота.
     2) Если сервер недоступен, виджет не выдумывает окошки: он сообщит, что
        свободного времени нет, и предложит написать в Telegram-бот. Демо-сетку
        для превью дизайна можно вернуть флагом booking.demoWhenOffline: true.
   ========================================================================= */

const SCHEDULE = STUDIO_CONFIG.schedule;

/* true — расписание пришло из базы бота. В этом случае демо-сетку не
   подставляем: если даты нет в SCHEDULE, значит свободного времени нет. */
let scheduleFromServer = false;

/* Демо-сетка времени (используется, только если SCHEDULE пуст) */
const DEMO_SLOTS = STUDIO_CONFIG.booking.demoSlots;
const BOOKING_HORIZON = STUDIO_CONFIG.booking.horizon; // на сколько дней вперёд показываем запись


/* =========================================================================
   3. ДАННЫЕ ПОРТФОЛИО

   Работы в галерею приходят из двух источников:

     1) ЖИВЫЕ РАБОТЫ ИЗ БОТА (основной источник). При загрузке страницы галерея
        запрашивает работы у сервера бота: GET <SITE_API_BASE>/api/portfolio
        (см. loadPortfolioFromServer ниже). Мастер добавила работу в бота —
        она сама появилась на сайте: с фото или видео, подписью и услугой.
        Кэш браузера не мешает — список запрашивается заново при каждом
        открытии страницы.

     2) СТАТИЧНЫЕ РАБОТЫ В РАЗМЕТКЕ (запасной вариант). Показываются, когда
        сервер бота недоступен или портфолио в боте пустое. Карточки лежат
        в index.html (блок «Галерея работ»), а описания для модального окна —
        в объекте WORKS ниже. Фото — реальные снимки из папки img/ проекта
        (work1.jpg … work5.jpg): меняйте img на новые файлы, а title, tag,
        desc и service — на свои описания.

   Разделы-фильтры («Нюдовый минимализм», «Дизайн и френч», «Наращивание»)
   для живых работ определяет сервер бота по названию услуги и подписи, а
   вручную задать раздел можно хэштегом в подписи к работе: #нюд, #дизайн,
   #наращивание. Кнопки разделов, для которых работ нет, на сайте скрываются.
   ========================================================================= */

/* -------------------------------------------------------------------------
   СТАТИЧНЫЕ РАБОТЫ (запасной вариант, см. п. 2 выше)

   Хэштег в скобках — тот же тег, под которым работу нужно загрузить в бота
   (раздел на сайте сервер бота читает из подписи: #нюд, #дизайн,
   #наращивание).
   ------------------------------------------------------------------------- */

const WORKS = {
  w1: {
    title: 'Молочный нюд с глянцем',
    tag: 'Нюдовый минимализм',
    img: 'img/work1.jpg', /* #нюд */
    alt: 'Молочный нюд с глянцем — работа мастера',
    desc: 'Полупрозрачная молочная база, выравнивающий слой и глянцевый топ. Оттенок подбирается под тон кожи, поэтому ногти выглядят ухоженно и естественно. Идеально для офиса и повседневной носки.',
    service: 'Покрытие гель-лак в один тон'
  },
  w2: {
    title: 'Тонкий французский френч',
    tag: 'Дизайн и френч',
    img: 'img/work2.jpg', /* #дизайн */
    alt: 'Тонкий французский френч — работа мастера',
    desc: 'Линия улыбки рисуется вручную тонкой кистью, без трафаретов. Камуфляжная база перекрывает нюансы свободного края, а финиш — сатиновый топ. Классика, которая не выходит из моды.',
    service: 'Френч / классический дизайн'
  },
  w3: {
    title: 'Наращивание на формах, миндаль',
    tag: 'Наращивание',
    img: 'img/work4.jpg', /* #наращивание */
    alt: 'Наращивание на формах, форма миндаль',
    desc: 'Форма миндаль выстраивается на нижних формах с учётом строения ногтевой пластины. Апекс и боковые линии распределены так, чтобы ноготь был прочным и при этом выглядел изящно.',
    service: 'Наращивание на формах'
  },
  w4: {
    title: 'Пудровый нюд с жемчужным блеском',
    tag: 'Нюдовый минимализм',
    img: 'img/work5.jpg', /* #нюд */
    alt: 'Пудровый нюд с жемчужным блеском',
    desc: 'Тёплый пудровый оттенок и деликатная жемчужная втирка — мягкое свечение без «новогоднего» блеска. Отлично смотрится на короткой и средней длине.',
    service: 'Покрытие с укреплением'
  }
};

/* -------------------------------------------------------------------------
   ЖИВЫЕ РАБОТЫ ИЗ БОТА (основной источник, см. п. 1 выше)
   -------------------------------------------------------------------------
   Ключ — id карточки в разметке ('live-<id работы в базе бота>'), значение —
   та же структура, что и у WORKS выше, плюс video вместо img для видео.
   Заполняется в renderPortfolio() из ответа сервера бота.
   ------------------------------------------------------------------------- */
const LIVE_WORKS = {};

/* Подписи к разделам — те же, что на кнопках-фильтрах в index.html */
const CATEGORY_LABELS = {
  nude: 'Нюдовый минимализм',
  design: 'Дизайн и френч',
  ext: 'Наращивание'
};


/* =========================================================================
   4. УТИЛИТЫ
   ========================================================================= */

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

const pad2 = (n) => String(n).padStart(2, '0');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Склонение существительного при числе: 1 работа, 2 работы, 5 работ.
   pluralRu(2, 'работа', 'работы', 'работ') → 'работы' */
function pluralRu(n, one, few, many) {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/* Ключ даты в формате 'ГГГГ-ММ-ДД' (локальное время браузера) */
function dayKey(date) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

/* Дата со сдвигом на N дней от сегодняшнего дня */
function dateFromOffset(offset) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/* Сколько дней от сегодняшнего дня до даты с ключом key */
function offsetOf(key) {
  const diff = parseKey(key).setHours(0, 0, 0, 0) - dateFromOffset(0).getTime();
  return Math.round(diff / 86400000);
}

/* '18:30' → 1110 */
function toMinutes(time) {
  const parts = time.split(':');
  return Number(parts[0]) * 60 + Number(parts[1] || 0);
}

/* Простой детерминированный хеш — чтобы демо-расписание не менялось при перезагрузке */
function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/* Подписи дат: «сегодня, 5 декабря», «завтра, 6 декабря», «сб, 10 декабря» */
function dateLabel(key) {
  const d = parseKey(key);
  const off = offsetOf(key);
  const tail = d.getDate() + ' ' + MONTHS_GEN[d.getMonth()];
  if (off === 0) return 'сегодня, ' + tail;
  if (off === 1) return 'завтра, ' + tail;
  return WEEKDAYS_SHORT[d.getDay()] + ', ' + tail;
}

/* Короткая дата для подписи чипса: «сегодня», «завтра», «сб, 10 дек» */
function dateShort(key) {
  const d = parseKey(key);
  const off = offsetOf(key);
  if (off === 0) return 'сегодня';
  if (off === 1) return 'завтра';
  return WEEKDAYS_SHORT[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_GEN[d.getMonth()].slice(0, 3);
}

function humanDate(key) {
  const d = parseKey(key);
  return d.getDate() + ' ' + MONTHS_GEN[d.getMonth()] + ', ' + WEEKDAYS_SHORT[d.getDay()];
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]
  ));
}


/* =========================================================================
   5. РАСПИСАНИЕ: ПОЛУЧЕНИЕ СЛОТОВ
   ========================================================================= */

/**
 * Все слоты на дату. Если расписание загружено из базы бота — берём только
 * его (нет даты в расписании = нет свободного времени). Иначе работаем
 * на ручных данных из конфига, а если их нет — на демо-сетке.
 */
function slotsForDate(key) {
  const manual = SCHEDULE[key];
  if (Array.isArray(manual)) return manual.slice().sort();

  if (scheduleFromServer) return [];

  const seed = hashString(key);
  return DEMO_SLOTS.filter((_, index) => ((seed >> index) & 3) !== 0).sort();
}

/** Заголовки запросов к локальному серверу заявок (плюс необязательный ключ) */
function apiHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (STUDIO_CONFIG.api.apiKey) headers['X-Api-Key'] = STUDIO_CONFIG.api.apiKey;
  return headers;
}

/**
 * Загружает свободные окошки из базы бота (GET /api/slots в site_api.py).
 * Если сервер не запущен — сайт продолжает работать на демо-сетке.
 */
async function loadScheduleFromServer() {
  const url = STUDIO_CONFIG.api.slotsUrl;
  if (!url) return;

  try {
    const response = await fetchWithTimeout(url, { headers: apiHeaders() }, 6000);
    if (!response.ok) throw new Error('сервер ответил статусом ' + response.status);

    const slots = await response.json();
    if (!slots || typeof slots !== 'object') throw new Error('неожиданный ответ сервера');

    Object.keys(SCHEDULE).forEach((key) => { delete SCHEDULE[key]; });
    Object.keys(slots).forEach((key) => {
      if (Array.isArray(slots[key])) SCHEDULE[key] = slots[key];
    });

    scheduleFromServer = true;
    console.info('[чат] Расписание загружено из базы бота: дней со свободным временем — ' +
      Object.keys(SCHEDULE).length);
  } catch (error) {
    console.warn('[чат] Локальный сервер бота недоступен:', error);

    /* Окошки придумывать не будем: клиент не должен выбрать время, которого нет.
       Виджет покажет «свободного времени нет» и предложит Telegram-бот. */
    if (!STUDIO_CONFIG.booking.demoWhenOffline) scheduleFromServer = true;
  }
}

/**
 * Свободные слоты с учётом текущего времени:
 * на сегодня показываем только время не раньше чем через час.
 */
function availableSlots(key) {
  const list = slotsForDate(key);
  if (key !== dayKey(new Date())) return list;

  const now = new Date();
  const minMinutes = now.getHours() * 60 + now.getMinutes() + 60;
  return list.filter((time) => toMinutes(time) >= minMinutes);
}

/** Ближайшие N дат, на которые есть свободное время */
function nextAvailableDays(limit, includeToday) {
  const result = [];
  const start = includeToday ? 0 : 1;
  for (let i = start; i < BOOKING_HORIZON + start; i += 1) {
    const key = dayKey(dateFromOffset(i));
    if (availableSlots(key).length) result.push(key);
    if (result.length >= limit) break;
  }
  return result;
}


/* =========================================================================
   6. ПОЯВЛЕНИЕ СЕКЦИЙ ПРИ СКРОЛЛЕ
   ========================================================================= */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function initReveal() {
  const items = Array.from(document.querySelectorAll('.reveal'));

  /* Каскадная задержка для карточек внутри одной секции */
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    group.querySelectorAll('.reveal').forEach((el, index) => {
      el.style.setProperty('--d', Math.min(index, 8) * 80 + 'ms');
    });
  });

  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  items.forEach((el) => observer.observe(el));
}


/* =========================================================================
   7. ШАПКА И МОБИЛЬНОЕ МЕНЮ
   ========================================================================= */

const headerEl = document.getElementById('header');
const burgerEl = document.getElementById('burger');
const navEl = document.getElementById('nav');
let scrollQueued = false;

function onScroll() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    headerEl.classList.toggle('is-scrolled', window.scrollY > 12);
    scrollQueued = false;
  });
}

function setNavOpen(open) {
  navEl.classList.toggle('is-open', open);
  burgerEl.setAttribute('aria-expanded', String(open));
  burgerEl.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}

function initHeader() {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  burgerEl.addEventListener('click', () => {
    setNavOpen(!navEl.classList.contains('is-open'));
  });

  navEl.addEventListener('click', (event) => {
    if (event.target.closest('a')) setNavOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!navEl.classList.contains('is-open')) return;
    if (event.target.closest('#nav') || event.target.closest('#burger')) return;
    setNavOpen(false);
  });
}


/* =========================================================================
   8. БЛОКИРОВКА СКРОЛЛА СТРАНИЦЫ
   ========================================================================= */

let lockCount = 0;

function lockScroll(lock) {
  lockCount = Math.max(0, lockCount + (lock ? 1 : -1));
  const locked = lockCount > 0;
  document.body.classList.toggle('is-locked', locked);
  document.body.style.paddingRight = locked
    ? (window.innerWidth - document.documentElement.clientWidth) + 'px'
    : '';
}


/* =========================================================================
   9. ГАЛЕРЕЯ: ФИЛЬТРЫ И МОДАЛЬНОЕ ОКНО
   ========================================================================= */

const filterButtons = Array.from(document.querySelectorAll('.filter'));
const worksGrid = document.getElementById('works');

/* Карточки галереи перечитываем на каждый вызов: часть работ приходит из бота
   уже после загрузки страницы (см. renderPortfolio) */
function galleryCards() {
  return Array.from(worksGrid.querySelectorAll('.work'));
}

/* Работа по id карточки: сначала живые работы из бота, затем статичные */
function workById(id) {
  return LIVE_WORKS[id] || WORKS[id] || null;
}

const modalEl = document.getElementById('work-modal');
const modalImg = document.getElementById('work-modal-img');
const modalVideo = document.getElementById('work-modal-video');
const modalTag = document.getElementById('work-modal-tag');
const modalTitle = document.getElementById('work-modal-title');
const modalDesc = document.getElementById('work-modal-desc');
const modalCta = document.getElementById('work-modal-cta');
const modalDialog = modalEl.querySelector('.modal__dialog');
const modalCloseButtons = modalEl.querySelectorAll('[data-modal-close]');

let modalOpen = false;
let lastFocusedElement = null;
let currentWorkId = null;
let releaseTrap = null;

/* Ловушка фокуса внутри контейнера: Tab не убегает за пределы окна */
function trapFocus(container) {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), ' +
    'textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function onKeydown(event) {
    if (event.key !== 'Tab') return;
    const focusable = Array.from(container.querySelectorAll(selector))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  container.addEventListener('keydown', onKeydown);
  return () => container.removeEventListener('keydown', onKeydown);
}

function applyFilter(category, activeButton) {
  filterButtons.forEach((btn) => {
    const active = btn === activeButton;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  galleryCards().forEach((card) => {
    const matches = category === 'all' || card.dataset.category === category;
    card.classList.toggle('is-hidden', !matches);
    if (!matches) return;

    card.classList.add('is-visible');
    card.classList.remove('work--pop');
    void card.offsetWidth; /* перезапуск анимации появления */
    card.classList.add('work--pop');
  });
}

function openWork(id, trigger) {
  const work = workById(id);
  if (!work) return;

  currentWorkId = id;
  lastFocusedElement = trigger || document.activeElement;

  /* Видео и фото показываем в одном и том же окне: лишнее прячем, чтобы
     не грузить файл зря */
  resetModalMedia();

  if (work.video) {
    modalVideo.src = work.video;
    modalVideo.hidden = false;
    /* Браузеры разрешают автозапуск только без звука: включаем звук
       кнопкой на панели плеера */
    modalVideo.muted = true;
    const started = modalVideo.play();
    if (started && typeof started.catch === 'function') started.catch(() => {});
  } else {
    modalImg.src = work.img;
    modalImg.alt = work.alt;
    modalImg.hidden = false;
  }

  modalTag.textContent = work.tag;
  modalTitle.textContent = work.title;
  modalDesc.textContent = work.desc;

  modalEl.hidden = false;
  modalOpen = true;
  lockScroll(true);

  requestAnimationFrame(() => {
    modalEl.classList.add('is-open');
    const closeBtn = modalEl.querySelector('.modal__close');
    if (closeBtn) closeBtn.focus();
  });

  releaseTrap = trapFocus(modalDialog);
}

/* Очищает окно работы: останавливает видео и убирает прошлые файлы,
   чтобы при следующем открытии не мелькала предыдущая работа */
function resetModalMedia() {
  if (!modalVideo.paused) modalVideo.pause();
  modalVideo.removeAttribute('src');
  modalVideo.load(); /* сбрасывает загруженный кадр */
  modalVideo.hidden = true;
  modalImg.hidden = true;
  modalImg.removeAttribute('src');
}

function closeWork() {
  if (!modalOpen) return;
  modalOpen = false;

  modalEl.classList.remove('is-open');
  resetModalMedia();
  lockScroll(false);

  if (releaseTrap) {
    releaseTrap();
    releaseTrap = null;
  }

  window.setTimeout(() => {
    if (!modalOpen) modalEl.hidden = true;
  }, 380);

  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

/* ------------------------------------------------------------------------
   Живые работы из бота: карточки галереи, разделы и загрузка
   ------------------------------------------------------------------------ */

/* Карточка работы в разметке. Повторяет структуру статичных карточек из
   index.html: <article class="work"><button class="work__btn">
   <span class="work__media">…</span><span class="work__caption">…</span> */
function buildWorkCard(work) {
  const card = document.createElement('article');
  card.className = 'work is-visible work--pop';
  card.dataset.category = work.category || '';

  const button = document.createElement('button');
  button.className = 'work__btn';
  button.type = 'button';
  button.dataset.work = work.id;
  button.setAttribute('aria-label', 'Открыть работу: ' + work.title);

  const media = document.createElement('span');
  media.className = 'work__media';

  if (work.video) {
    const video = document.createElement('video');
    video.src = work.video;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    /* В сетке видео не запускаем: только первый кадр — экономим трафик
       (работу целиком можно посмотреть в окне по клику) */
    video.preload = 'metadata';
    video.setAttribute('aria-hidden', 'true');
    media.appendChild(video);

    const badge = document.createElement('span');
    badge.className = 'work__badge';
    badge.textContent = 'Видео';
    media.appendChild(badge);
  } else {
    const img = document.createElement('img');
    img.src = work.img;
    img.alt = work.alt;
    img.loading = 'lazy';
    img.width = 800;
    img.height = 1000;
    /* Файл не отдался (сервер выключили, работы нет в боте) — показываем
       подпись-заглушку вместо пустого места */
    img.addEventListener('error', () => {
      img.hidden = true;
      media.classList.add('is-fallback');
    });
    media.appendChild(img);
  }

  const caption = document.createElement('span');
  caption.className = 'work__caption';

  const title = document.createElement('span');
  title.className = 'work__title';
  title.textContent = work.title;

  const tag = document.createElement('span');
  tag.className = 'work__tag';
  tag.textContent = work.tag;

  caption.appendChild(title);
  caption.appendChild(tag);
  button.appendChild(media);
  button.appendChild(caption);
  card.appendChild(button);
  return card;
}

/* Кнопки разделов, в которых нет ни одной работы, прячем:
   пустой фильтр только сбивает клиента с толку */
function updateFilterBar() {
  const cards = galleryCards();
  let activeHidden = false;

  filterButtons.forEach((btn) => {
    if (btn.dataset.filter === 'all') return;
    const empty = !cards.some((card) => card.dataset.category === btn.dataset.filter);
    btn.hidden = empty;
    if (empty && btn.classList.contains('is-active')) activeHidden = true;
  });

  if (activeHidden) {
    const allButton = filterButtons.find((btn) => btn.dataset.filter === 'all');
    applyFilter('all', allButton || null);
  }
}

/* Показывает работы из бота вместо статичных карточек из index.html */
function renderPortfolio(works) {
  worksGrid.innerHTML = '';
  Object.keys(LIVE_WORKS).forEach((key) => { delete LIVE_WORKS[key]; });

  works.forEach((item) => {
    const id = 'live-' + item.id;
    const title = item.title || 'Работа мастера';
    const price = (item.price === null || item.price === undefined)
      ? '' : ' — ' + item.price + ' ₽';

    /* Описание для окна: подпись мастера + услуга с ценой */
    const parts = [];
    if (item.caption) parts.push(item.caption);
    if (item.service) parts.push('Услуга: ' + item.service + price);

    LIVE_WORKS[id] = {
      id: id, /* ключ карточки: по нему открывается окно работы */
      title: title,
      tag: item.categoryTitle || item.service || 'Работа мастера',
      img: item.type === 'video' ? '' : STUDIO_CONFIG.api.baseUrl + item.mediaUrl,
      video: item.type === 'video' ? STUDIO_CONFIG.api.baseUrl + item.mediaUrl : '',
      alt: title + ' — работа мастера',
      desc: parts.join(' ') ||
        'Работа мастера из портфолио. Мастер подберёт похожий дизайн под вашу форму и длину.',
      /* Услуга уходит в чат записи: для прайса бота это точное название */
      service: item.service || null,
      category: item.category || ''
    };

    worksGrid.appendChild(buildWorkCard(LIVE_WORKS[id]));
  });

  updateFilterBar();
  console.info('[галерея] Работ из бота: ' + works.length);
}

/**
 * Пояснение под сеткой галереи: сколько работ показано и сколько ещё
 * лежит в боте. Сама кнопка перехода в бот стоит в index.html всегда —
 * она ведёт в Telegram, а не в портфолио, и работает даже без сервера.
 */
function updatePortfolioMoreNote(total, shown) {
  const note = document.getElementById('works-more-note');
  if (!note) return;

  const rest = Number(total) - Number(shown);
  if (Number.isFinite(rest) && rest > 0) {
    note.textContent = 'В галерее — ' + shown + ' самых свежих работ. Ещё ' +
      rest + ' ' + pluralRu(rest, 'работа', 'работы', 'работ') +
      ' — в Telegram-боте: там портфолио мастера целиком, с фото и видео.';
    return;
  }

  note.textContent = 'Полное портфолио мастера — в Telegram-боте: там работы ' +
    'с фото и видео, а мастер добавляет новые.';
}

/**
 * Загружает работы из портфолио бота (GET /api/portfolio в site_api.py).
 * Сервер недоступен или портфолио пустое — оставляем статичные работы
 * из index.html, они уже отрисованы.
 */
async function loadPortfolioFromServer() {
  const url = STUDIO_CONFIG.api.portfolioUrl;
  if (!url) return;

  try {
    const response = await fetchWithTimeout(url, { headers: apiHeaders() }, 6000);
    if (!response.ok) throw new Error('сервер ответил статусом ' + response.status);

    const data = await response.json();
    const works = Array.isArray(data) ? data : (data && data.works);
    if (!Array.isArray(works)) throw new Error('неожиданный ответ сервера');

    const usable = works.filter((item) => item && item.mediaUrl);
    if (!usable.length) {
      console.info('[галерея] В портфолио бота пока нет работ — показываем статичные');
      return;
    }

    /* Сайт — витрина: показываем только самые свежие работы. Сервер уже
       отдаёт их с ограничением (SITE_PORTFOLIO_LIMIT в site_api.py), но
       обрезаем и здесь — чтобы галерея не расползлась, если ограничение
       на сервере поднимут или сервер окажется старой версии. */
    const limit = STUDIO_CONFIG.api.portfolioLimit || usable.length;
    const shown = usable.slice(0, limit);

    /* total — сколько работ в портфолио бота всего. Сервер его присылает;
       если поля нет, считаем, что показали всё. */
    const total = Number.isFinite(data.total) ? data.total : usable.length;

    renderPortfolio(shown);
    updatePortfolioMoreNote(total, shown.length);
  } catch (error) {
    console.warn('[галерея] Не удалось загрузить портфолио из бота:', error);
  }
}

function initGallery() {
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.filter, btn));
  });

  worksGrid.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-work]');
    if (!trigger) return;
    openWork(trigger.dataset.work, trigger);
  });

  modalCloseButtons.forEach((el) => el.addEventListener('click', closeWork));

  modalCta.addEventListener('click', () => {
    const work = currentWorkId ? workById(currentWorkId) : null;
    const service = work ? work.service : null;
    closeWork();
    window.setTimeout(() => openChat(service), 220);
  });
}


/* =========================================================================
   10. ПРАЙС: ВКЛАДКИ
   ========================================================================= */

function initTabs() {
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const panels = Array.from(document.querySelectorAll('.panel'));

  function activate(tab) {
    tabs.forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
    });

    panels.forEach((panel) => {
      panel.hidden = panel.id !== tab.getAttribute('aria-controls');
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));

    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      if (event.key === 'Home') next = tabs[0];
      if (event.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      activate(next);
      next.focus();
    });
  });
}


/* =========================================================================
   11. ЧАТ-ВИДЖЕТ ОНЛАЙН-ЗАПИСИ
   ========================================================================= */

const chatEl = document.getElementById('chat');
const launcherEl = document.getElementById('chat-launcher');
const feedEl = document.getElementById('chat-feed');
const chipsEl = document.getElementById('chat-chips');
const formEl = document.getElementById('chat-form');
const inputEl = document.getElementById('chat-input');
const minBtn = document.getElementById('chat-min');
const closeBtn = document.getElementById('chat-close');

let chatOpen = false;
let dialogStarted = false;
let typingEl = null;

/* Данные текущей заявки */
const booking = {
  service: null,
  date: null,
  time: null,
  name: null,
  contact: null,
  isCustom: false,      /* заявка вне расписания */
  customRequest: null   /* свободный текст: «15 декабря после 18:00» */
};

/* Чего бот ждёт от пользователя: 'name' | 'contact' | 'custom-when' | null */
let awaiting = null;

function scrollFeed() {
  requestAnimationFrame(() => {
    feedEl.scrollTop = feedEl.scrollHeight;
  });
}

function addMessage(text, from) {
  const el = document.createElement('div');
  el.className = 'msg msg--' + (from === 'user' ? 'user' : 'bot');
  el.textContent = text;
  feedEl.appendChild(el);
  scrollFeed();
  return el;
}

function addNote(text) {
  const el = document.createElement('div');
  el.className = 'msg msg--note';
  el.textContent = text;
  feedEl.appendChild(el);
  scrollFeed();
}

function showTyping() {
  if (typingEl) return;
  typingEl = document.createElement('div');
  typingEl.className = 'typing';
  typingEl.setAttribute('aria-label', 'Мастер печатает');
  typingEl.innerHTML = '<span></span><span></span><span></span>';
  feedEl.appendChild(typingEl);
  scrollFeed();
}

function hideTyping() {
  if (!typingEl) return;
  typingEl.remove();
  typingEl = null;
}

/* Чипсы: [{ label, type, value }] или [{ label, type: 'link', href }] */
function setChips(chips) {
  chipsEl.innerHTML = '';
  if (!chips || !chips.length) return;

  chips.forEach((chip) => {
    const el = document.createElement(chip.type === 'link' ? 'a' : 'button');
    el.className = 'chip';
    el.textContent = chip.label;

    if (chip.type === 'link') {
      el.href = chip.href;
      el.target = '_blank';
      el.rel = 'noopener';
    } else {
      el.type = 'button';
      el.dataset.type = chip.type;
      el.dataset.value = chip.value;
    }

    chipsEl.appendChild(el);
  });
}

/* Очередь реплик бота: сообщения не наезжают друг на друга */
let speechQueue = Promise.resolve();

function botSay(text, chips, delay) {
  speechQueue = speechQueue.then(async () => {
    showTyping();
    await wait(typeof delay === 'number' ? delay : 620);
    hideTyping();
    addMessage(text, 'bot');
    setChips(chips || []);
  });
  return speechQueue;
}

function addUserMessage(text) {
  addMessage(text, 'user');
}

/* ---------- Открытие и закрытие окна ---------- */

function openChat(service) {
  if (!chatOpen) {
    chatEl.hidden = false;
    chatOpen = true;
    requestAnimationFrame(() => {
      chatEl.classList.add('is-open');
      launcherEl.classList.add('is-hidden');
      launcherEl.setAttribute('aria-expanded', 'true');
    });

    /* На узких экранах окно занимает почти весь экран — уводим фокус в поле */
    window.setTimeout(() => {
      if (window.innerWidth > 560) inputEl.focus();
    }, 420);
  }

  startDialog(service || null);
}

function closeChat() {
  if (!chatOpen) return;
  chatOpen = false;

  chatEl.classList.remove('is-open');
  launcherEl.classList.remove('is-hidden');
  launcherEl.setAttribute('aria-expanded', 'false');

  window.setTimeout(() => {
    if (!chatOpen) chatEl.hidden = true;
  }, 420);
}

/* «Свернуть» — убирает окно, но сохраняет диалог; «Закрыть» — начинает заново */
function minimizeChat() {
  closeChat();
}

function resetChat() {
  closeChat();
  window.setTimeout(() => {
    feedEl.innerHTML = '';
    chipsEl.innerHTML = '';
    dialogStarted = false;
    awaiting = null;
    resetBooking();
  }, 300);
}

/* ---------- Сценарий диалога ---------- */

function dayChips() {
  return [
    { label: 'Сегодня вечером', type: 'day', value: 'evening' },
    { label: 'Завтра', type: 'day', value: 'tomorrow' },
    { label: 'Выбрать другой день', type: 'day', value: 'other' }
  ];
}

function serviceChips() {
  return [
    { label: 'Маникюр', type: 'service', value: 'Маникюр' },
    { label: 'Покрытие гель-лак', type: 'service', value: 'Покрытие гель-лак' },
    { label: 'Дизайн / френч', type: 'service', value: 'Дизайн и френч' },
    { label: 'Наращивание', type: 'service', value: 'Наращивание' },
    { label: 'Пока не знаю', type: 'service', value: 'Подскажете на месте' }
  ];
}

function slotChips(key, times) {
  return times.map((time) => ({
    label: dateShort(key) + ', ' + time,
    type: 'slot',
    value: key + '|' + time
  }));
}

/* Вариант «вне расписания» — встаёт внизу под списком свободного времени выбранного дня
   (или сразу, если на выбранный день окошек не осталось) */
function customChip() {
  return {
    label: '📅 Другая дата / время (вне расписания)',
    type: 'custom',
    value: 'custom'
  };
}

/* Заявка вне расписания: клиент пишет дату/время текстом */
async function startCustomBooking() {
  awaiting = 'custom-when';
  await botSay(
    'Хорошо, оформим запись вне расписания ⚡ Напишите желаемую дату и время текстом — ' +
    'например, «15 декабря после 18:00» или «в субботу утром». ' +
    'Мастер подтвердит время вручную.',
    []
  );
}

function startDialog(service) {
  if (service) booking.service = service;

  if (dialogStarted) {
    if (service) {
      botSay('Записала: «' + service + '». На когда вам удобно?', dayChips(), 480);
    }
    return;
  }

  dialogStarted = true;

  const greeting = service
    ? 'Добрый день! Это ' + STUDIO.name + ' ✨ Отличный выбор — «' + service + '». На когда вам удобно?'
    : 'Добрый день! Это ' + STUDIO.name + ' ✨ На какую услугу и когда хотите попасть? ' +
      'Выберите вариант ниже или напишите пожелание — например, «завтра после 18:00 на френч».';

  botSay(greeting, dayChips(), 520);
}

async function handleDay(value) {
  if (value === 'evening') {
    await showEvening();
    return;
  }

  if (value === 'tomorrow') {
    await showSlotsFor(dayKey(dateFromOffset(1)));
    return;
  }

  /* «Выбрать другой день» — список ближайших дат со свободным временем */
  const days = nextAvailableDays(BOOKING_HORIZON, true);
  if (!days.length) {
    await botSay('На ближайшую неделю всё занято 😔 Напишите в Telegram — подберём время вручную, ' +
      'или оставьте заявку вне расписания прямо здесь.',
      [{ label: 'Написать в Telegram', type: 'link', href: STUDIO.telegram }, customChip()]);
    return;
  }

  await botSay('Выберите день — покажу свободное время:', days.map((key) => ({
    label: dateLabel(key),
    type: 'date',
    value: key
  })));
}

async function showEvening() {
  const today = dayKey(new Date());
  const evening = availableSlots(today).filter((time) => toMinutes(time) >= 17 * 60);

  if (evening.length) {
    await botSay('На сегодня вечером есть окошки — выберите удобное:',
      slotChips(today, evening).concat([customChip()]));
    return;
  }

  /* Сегодня занято — подбираем ближайшие дни */
  const days = nextAvailableDays(3, false);

  if (!days.length) {
    await botSay('На сегодня свободных окошек уже нет, и на ближайшие дни тоже всё занято 😔 ' +
      'Напишите в Telegram — подберём время вручную, или оставьте заявку вне расписания.',
      [{ label: 'Написать в Telegram', type: 'link', href: STUDIO.telegram }, customChip()]);
    return;
  }

  const chips = [];
  days.forEach((key) => {
    slotChips(key, availableSlots(key).slice(0, 3)).forEach((chip) => chips.push(chip));
  });
  chips.push(customChip());

  const first = days[0];
  const firstTimes = availableSlots(first).slice(0, 3).join(', ');
  await botSay(
    'На сегодня свободных окошек уже нет, но я подобрала ближайшее время — ' +
    dateLabel(first) + ': ' + firstTimes + '. Выбирайте:',
    chips
  );
}

async function showSlotsFor(key) {
  const times = availableSlots(key);

  if (times.length) {
    await botSay('Свободное время — ' + dateLabel(key) + ':',
      slotChips(key, times).concat([customChip()]));
    return;
  }

  const alternatives = nextAvailableDays(3, true).filter((d) => d !== key);

  if (!alternatives.length) {
    await botSay('На ' + dateLabel(key) + ' всё занято. Напишите в Telegram — обсудим варианты, ' +
      'или оставьте заявку вне расписания.',
      [{ label: 'Написать в Telegram', type: 'link', href: STUDIO.telegram }, customChip()]);
    return;
  }

  const chips = [];
  alternatives.forEach((d) => {
    slotChips(d, availableSlots(d).slice(0, 3)).forEach((chip) => chips.push(chip));
  });
  chips.push(customChip());

  await botSay('На ' + dateLabel(key) + ' свободных окошек не осталось. Зато есть время:', chips);
}

async function handleSlot(value) {
  const parts = value.split('|');
  const key = parts[0];
  const time = parts[1];

  booking.date = key;
  booking.time = time;
  booking.isCustom = false;
  booking.customRequest = null;

  if (!booking.service) {
    await botSay('Отлично, ' + dateLabel(key) + ' в ' + time + '. Какую услугу выберем?', serviceChips(), 520);
    return;
  }

  await askName();
}

async function handleService(value) {
  booking.service = value;
  await askName();
}

async function askName() {
  awaiting = 'name';
  await botSay('Как вас зовут?');
}

async function askContact() {
  awaiting = 'contact';
  await botSay('Приятно познакомиться, ' + booking.name + '! Оставьте телефон или @username в Telegram — ' +
    'подтвержу запись и напомню за день.');
}

function resetBooking() {
  booking.service = null;
  booking.date = null;
  booking.time = null;
  booking.name = null;
  booking.contact = null;
  booking.isCustom = false;
  booking.customRequest = null;
  awaiting = null;
}

/* ---------- Разбор свободного текста ---------- */

function parseFreeText(raw) {
  const text = ' ' + raw.toLowerCase().replace(/ё/g, 'е') + ' ';
  const intent = { service: null, day: null, after: null, before: null, exact: null };

  /* Услуга */
  if (/наращ|коррекц/.test(text)) intent.service = 'Наращивание';
  else if (/френч/.test(text)) intent.service = 'Френч / классический дизайн';
  else if (/дизайн|роспис|рисун/.test(text)) intent.service = 'Дизайн и френч';
  else if (/снят/.test(text)) intent.service = 'Снятие гель-лака';
  else if (/покрыт|гель|шеллак|лак|цвет|тон\b/.test(text)) intent.service = 'Покрытие гель-лак';
  else if (/уход|парафин/.test(text)) intent.service = 'Уход и снятие';
  else if (/маникюр/.test(text)) intent.service = 'Маникюр';

  /* День */
  if (/послезавтра/.test(text)) intent.day = 2;
  else if (/завтра/.test(text)) intent.day = 1;
  else if (/сегодня/.test(text)) intent.day = 0;

  /* Время: «после 18:00», «до 15», «в 15:30» */
  const afterMatch = text.match(/после\s+(\d{1,2})(?:[:.](\d{2}))?/);
  const beforeMatch = text.match(/до\s+(\d{1,2})(?:[:.](\d{2}))?/);
  const exactMatch = text.match(/\b(\d{1,2})[:.](\d{2})\b/);
  const hourOnly = text.match(/\bв\s+(\d{1,2})\s*(?:час|ч\b)/);

  if (afterMatch) {
    intent.after = Number(afterMatch[1]) * 60 + Number(afterMatch[2] || 0);
  } else if (beforeMatch) {
    intent.before = Number(beforeMatch[1]) * 60 + Number(beforeMatch[2] || 0);
  } else if (exactMatch) {
    intent.exact = Number(exactMatch[1]) * 60 + Number(exactMatch[2]);
  } else if (hourOnly) {
    intent.exact = Number(hourOnly[1]) * 60;
  }

  /* Слова-ориентиры, если точного времени нет */
  if (intent.after == null && intent.before == null && intent.exact == null) {
    if (/утр/.test(text)) intent.before = 12 * 60;
    else if (/вечер/.test(text)) intent.after = 17 * 60;
    else if (/днем|после обеда/.test(text)) { intent.after = 12 * 60; intent.before = 17 * 60; }
  }

  return intent;
}

async function applyIntent(intent) {
  if (intent.service) booking.service = intent.service;

  const offsets = intent.day != null ? [intent.day] : [0, 1, 2, 3, 4, 5, 6];
  const found = [];

  for (let i = 0; i < offsets.length; i += 1) {
    const offset = offsets[i];
    const key = dayKey(dateFromOffset(offset));
    let times = availableSlots(key);

    if (intent.after != null) times = times.filter((t) => toMinutes(t) >= intent.after);
    if (intent.before != null) times = times.filter((t) => toMinutes(t) <= intent.before);
    if (intent.exact != null) times = times.filter((t) => toMinutes(t) === intent.exact);

    if (times.length) found.push({ key: key, times: times.slice(0, 4) });
    if (found.length >= 2) break;
  }

  if (!found.length) {
    const days = nextAvailableDays(2, true);
    const chips = [];
    days.forEach((key) => {
      slotChips(key, availableSlots(key).slice(0, 3)).forEach((chip) => chips.push(chip));
    });

    if (!chips.length) {
      await botSay('Кажется, на ближайшие дни всё занято. Напишите в Telegram — найдём время вместе, ' +
        'или оставьте заявку вне расписания.',
        [{ label: 'Написать в Telegram', type: 'link', href: STUDIO.telegram }, customChip()]);
      return;
    }

    await botSay('Под такое пожелание свободного времени не нашлось 🙈 ' +
      'Посмотрите ближайшие окошки или оставьте заявку вне расписания — мастер подтвердит время вручную.',
      chips.concat([customChip()]));
    return;
  }

  const chips = [];
  found.forEach((entry) => {
    slotChips(entry.key, entry.times).forEach((chip) => chips.push(chip));
  });
  chips.push(customChip());

  const lead = booking.service ? '«' + booking.service + '» — записала. ' : '';
  await botSay(lead + 'Вот что свободно:', chips);
}

/* ---------- Обработка ввода ---------- */

function normalizeName(raw) {
  return raw
    .replace(/меня\s+зовут/gi, '')
    .replace(/^я\s+/i, '')
    .replace(/[.,!]/g, '')
    .trim();
}

function looksLikePhone(value) {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function looksLikeUsername(value) {
  const v = value.trim();
  return /^@[A-Za-z0-9_]{4,32}$/.test(v) || /^(https?:\/\/)?(t\.me|telegram\.me)\/[A-Za-z0-9_]{4,32}$/i.test(v);
}

function handleUserText(text) {
  if (awaiting === 'custom-when') {
    const when = text.replace(/\s+/g, ' ').trim();
    if (when.length < 3) {
      botSay('Опишите, пожалуйста, подробнее — например, «15 декабря после 18:00».');
      return;
    }
    booking.customRequest = when.slice(0, 120);
    booking.date = null;
    booking.time = when.slice(0, 120);
    booking.isCustom = true;
    awaiting = null;

    if (booking.service) {
      askName();
      return;
    }

    botSay('Записала: «' + booking.customRequest + '» — мастер подтвердит время вручную. ' +
      'Какую услугу выберем?', serviceChips());
    return;
  }

  if (awaiting === 'name') {
    const name = normalizeName(text);
    if (name.length < 2) {
      botSay('Подскажите, пожалуйста, имя — хотя бы пара букв 🙂');
      return;
    }
    booking.name = name.slice(0, 40);
    awaiting = null;
    askContact();
    return;
  }

  if (awaiting === 'contact') {
    const contact = text.trim();
    if (!looksLikePhone(contact) && !looksLikeUsername(contact)) {
      botSay('Проверьте, пожалуйста: нужен номер телефона (например, +7 999 123-45-67) ' +
        'или @username в Telegram.');
      return;
    }
    booking.contact = contact.slice(0, 60);
    awaiting = null;
    submitBooking();
    return;
  }

  applyIntent(parseFreeText(text));
}

/* ---------- Отправка заявки ---------- */

function buildBookingText(data) {
  const head = data.isCustom
    ? ['⚡ <b>ВНЕ РАСПИСАНИЯ — новая заявка с сайта</b>']
    : ['✨ <b>Новая заявка с сайта</b>'];

  if (data.isCustom) {
    return head.concat([
      '',
      '💅 <b>Услуга:</b> ' + escapeHtml(data.service || 'не выбрана'),
      '🗓 <b>Желаемые дата и время:</b> ' + escapeHtml(data.customRequest || '—'),
      '👤 <b>Имя:</b> ' + escapeHtml(data.name),
      '📞 <b>Контакт:</b> ' + escapeHtml(data.contact),
      '',
      '<i>Клиент выбрал время вне расписания — подтвердите его вручную.</i>',
      '',
      '— ' + escapeHtml(STUDIO.name) + ', ' + escapeHtml(new Date().toLocaleString('ru-RU'))
    ]).join('\n');
  }

  return head.concat([
    '',
    '💅 <b>Услуга:</b> ' + escapeHtml(data.service || 'не выбрана'),
    '🗓 <b>Дата:</b> ' + escapeHtml(humanDate(data.date)),
    '🕐 <b>Время:</b> ' + escapeHtml(data.time),
    '👤 <b>Имя:</b> ' + escapeHtml(data.name),
    '📞 <b>Контакт:</b> ' + escapeHtml(data.contact),
    '',
    '— ' + escapeHtml(STUDIO.name) + ', ' + escapeHtml(new Date().toLocaleString('ru-RU'))
  ]).join('\n');
}

/* @username из контакта клиента (или из ссылки t.me) — нужен для кнопки «Написать клиенту» */
function telegramUsername(contact) {
  if (!contact) return null;
  const value = String(contact).trim();

  const at = value.match(/^@([A-Za-z0-9_]{4,32})$/);
  if (at) return at[1];

  const link = value.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,32})\/?$/i);
  if (link) return link[1];

  return null;
}

/**
 * Inline-клавиатура мастера — только для заявок «вне расписания».
 * Кнопки ведут в callback_query (site_ok / site_alt / site_no) + необязательная
 * URL-кнопка на чат с клиентом.
 */
function buildReplyMarkup(data) {
  if (!data.isCustom) return null;

  const rows = [[
    { text: '✅ Подтвердить запись', callback_data: 'site_ok' },
    { text: '🕒 Предложить другое время', callback_data: 'site_alt' }
  ], [
    { text: '❌ Отклонить', callback_data: 'site_no' }
  ]];

  const username = telegramUsername(data.contact);
  if (username) {
    rows.push([{ text: '💬 Написать клиенту', url: 'https://t.me/' + username }]);
  }

  return { inline_keyboard: rows };
}

/**
 * Заполнены ли доступы для прямого вызова Telegram Bot API из браузера.
 * В опубликованном сайте они пустые (секретов в коде нет), поэтому заявка
 * уходит только на сервер бота, а при его недоступности клиент получает
 * предложение написать в Telegram.
 */
function isTelegramConfigured() {
  return Boolean(BOT_TOKEN) && !/ВАШ/i.test(BOT_TOKEN) &&
    Boolean(ADMIN_CHAT_ID) && !/ВАШ/i.test(ADMIN_CHAT_ID);
}

function fetchWithTimeout(url, options, ms) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  return fetch(url, Object.assign({}, options, { signal: controller.signal }))
    .finally(() => window.clearTimeout(timer));
}

async function sendBooking(data) {
  const replyMarkup = buildReplyMarkup(data);

  const payload = {
    text: buildBookingText(data),
    booking: {
      service: data.service,
      date: data.date,
      time: data.time,
      name: data.name,
      contact: data.contact,
      outOfSchedule: Boolean(data.isCustom),
      requestedWhen: data.customRequest || null,
      source: 'landing'
    }
  };

  /* Клавиатуру мастеру отдаём и своему бэкенду — он может переслать её как есть */
  if (replyMarkup) payload.reply_markup = replyMarkup;

  /* 1. Локальный сервер бота (site_api.py) — заявка сохраняется в его базе */
  if (WEBHOOK_URL) {
    try {
      const response = await fetchWithTimeout(WEBHOOK_URL, {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify(payload)
      }, 8000);

      if (response.ok) {
        const answer = await response.json().catch(() => ({}));
        return { ok: true, via: 'server', booking: answer };
      }

      /* Окошко заняли, пока клиент заполнял заявку */
      if (response.status === 409) return { ok: false, conflict: true };

      /* Слишком много заявок с одного адреса (антиспам на сервере бота) */
      if (response.status === 429) {
        const answer = await response.json().catch(() => ({}));
        return { ok: false, rateLimited: true, retryAfter: answer.retryAfter || 0 };
      }

      throw new Error('Сервер заявок ответил статусом ' + response.status);
    } catch (error) {
      console.warn('[чат] Локальный сервер заявок недоступен, ' +
        'переключаюсь на прямой вызов Telegram Bot API:', error);
    }
  }

  /* 2. Сервер бота недоступен, а прямой вызов Bot API в сайте выключен
        (токен в опубликованном коде не хранится) — заявку сохранить негде,
        клиенту предложим написать в Telegram-бот. */
  if (!isTelegramConfigured()) {
    console.warn('[чат] Сервер заявок недоступен, заявка не сохранена:', payload.booking);
    return { ok: false, offline: true };
  }

  /* 3. Прямой вызов Telegram Bot API */
  try {
    const message = {
      chat_id: ADMIN_CHAT_ID,
      text: payload.text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };

    if (replyMarkup) message.reply_markup = replyMarkup;

    const response = await fetchWithTimeout(
      'https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message)
      },
      10000
    );

    const result = await response.json();
    if (!result.ok) throw new Error(result.description || 'Telegram вернул ошибку');
    return { ok: true, via: 'telegram' };
  } catch (error) {
    console.error('[чат] Не удалось отправить заявку в Telegram:', error);
    return { ok: false, error: error };
  }
}

/**
 * Персональная ссылка на Telegram-бота из ответа сервера заявок.
 * Сервер отдаёт её вместе с номером заявки (startUrl, метка site_a12):
 * перейдя по ней, клиент привязывает свой Telegram к записи, видит её статус,
 * получает подтверждение мастера и напоминание за 2 часа до визита.
 * Если сервер ссылку не прислал (например, заявка ушла напрямую в Telegram),
 * ведём клиента на обычную ссылку бота.
 */
function bookingBotLink(answer) {
  if (answer && typeof answer.startUrl === 'string' && answer.startUrl) {
    return answer.startUrl;
  }
  return STUDIO.telegram;
}

function addBookingCard(data, botLink) {
  const card = document.createElement('div');
  card.className = 'booking-card';

  const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  check.setAttribute('class', 'booking-card__check');
  check.setAttribute('viewBox', '0 0 52 52');
  check.setAttribute('aria-hidden', 'true');
  check.innerHTML = '<circle cx="26" cy="26" r="24"></circle>' +
    '<path d="M15 27.5l7.5 7.5L37 19"></path>';

  const title = document.createElement('p');
  title.className = 'booking-card__title';
  title.textContent = 'Готово! Заявка принята';

  const list = document.createElement('dl');
  list.className = 'booking-card__list';

  const rows = data.isCustom
    ? [
      ['Услуга', data.service || 'уточним на месте'],
      ['Вне расписания', data.customRequest || '—'],
      ['Имя', data.name],
      ['Контакт', data.contact]
    ]
    : [
      ['Услуга', data.service || 'уточним на месте'],
      ['Дата', humanDate(data.date)],
      ['Время', data.time],
      ['Имя', data.name],
      ['Контакт', data.contact]
    ];

  rows.forEach((row) => {
    const wrap = document.createElement('div');
    wrap.className = 'booking-card__row';

    const dt = document.createElement('dt');
    dt.textContent = row[0];

    const dd = document.createElement('dd');
    dd.textContent = row[1];

    wrap.appendChild(dt);
    wrap.appendChild(dd);
    list.appendChild(wrap);
  });

  card.appendChild(check);
  card.appendChild(title);
  card.appendChild(list);

  /* Заметная кнопка перехода в бота: там мастер подтверждает запись,
     а за 2 часа до визита приходит напоминание. */
  if (botLink) {
    const hint = document.createElement('p');
    hint.className = 'booking-card__hint';
    hint.textContent = 'Подтверждение и напоминание за 2 часа — в Telegram-боте';

    const cta = document.createElement('a');
    cta.className = 'booking-card__cta';
    cta.href = botLink;
    cta.target = '_blank';
    cta.rel = 'noopener';
    cta.textContent = '🤖 Перейти в Telegram-бот';

    card.appendChild(hint);
    card.appendChild(cta);
  }

  feedEl.appendChild(card);
  scrollFeed();
}

async function submitBooking() {
  awaiting = null;
  const data = Object.assign({}, booking);

  botSay(data.isCustom ? 'Отправляю заявку мастеру…' : 'Отправляю заявку…', [], 260);

  const result = await sendBooking(data);

  await speechQueue;
  showTyping();
  await wait(500);
  hideTyping();

  if (result.conflict) {
    /* Окошко заняли, пока клиент заполнял заявку: обновляем расписание из базы
       бота и предлагаем выбрать другое время (данные клиента сохраняем). */
    booking.date = null;
    booking.time = null;
    booking.isCustom = false;
    booking.customRequest = null;
    awaiting = null;
    await loadScheduleFromServer();
    botSay('Ой, это время только что заняли 🙈 Выберите, пожалуйста, другое — ' +
      'покажу актуальные окошки:', dayChips());
    return;
  }

  if (result.ok) {
    const botLink = bookingBotLink(result.booking);
    addBookingCard(data, botLink);
    setChips([]);

    /* Заявка сохранена в базе бота. Подтверждение мастера и напоминание за
       2 часа до визита приходят в Telegram, поэтому ведём клиента в бота по
       его персональной ссылке (метка site_a<номер> привяжет аккаунт к записи). */
    botSay('Запись готова! ✨ Перейдите в наш Telegram-бот — там мастер ' +
      'подтвердит её, и за 2 часа до визита придёт напоминание.',
      [{ label: '🤖 Перейти в Telegram-бот', type: 'link', href: botLink }]);

    resetBooking();
  } else if (result.rateLimited) {
    /* С одного адреса уже несколько заявок за час — переводим в Telegram */
    botSay('С вашего адреса уже отправлено несколько заявок за последний час 🙈 ' +
      'Напишите, пожалуйста, в наш Telegram-бот — помогу с записью вручную.',
      [{ label: 'Перейти в Telegram-бот', type: 'link', href: STUDIO.telegram }]);
  } else {
    /* Заявку не удалось ни сохранить в базе бота, ни отправить в Telegram
       (сервер недоступен, а токен в коде сайта не хранится) — аккуратно
       переводим клиента в Telegram-бот, чтобы запись не потерялась. */
    botSay('Не получилось сохранить заявку автоматически 😔 ' +
      'Напишите, пожалуйста, в наш Telegram-бот — подтвержу запись вручную ' +
      'и подберу удобное время.',
      [{ label: 'Перейти в Telegram-бот', type: 'link', href: STUDIO.telegram }]);
  }
}

/* ---------- Обработчики интерфейса чата ---------- */

/* Нижняя шторка на телефонах (см. блок «Мобильная версия» в style.css):
   короткий свайп вниз по ручке закрывает окно записи, как в нативных
   приложениях. На широких экранах ручки нет и жест не мешает. */
function initSheetGesture() {
  const grabEl = document.getElementById('chat-grab');
  if (!grabEl || !window.PointerEvent) return;

  const isSheet = () => window.matchMedia('(max-width: 768px)').matches;
  let dragging = false;
  let startY = 0;
  let startTime = 0;
  let offset = 0;

  grabEl.addEventListener('pointerdown', (event) => {
    if (!isSheet()) return;

    dragging = true;
    startY = event.clientY;
    startTime = Date.now();
    offset = 0;

    /* Пока палец ведёт шторку, переходы выключены — иначе она «плывёт» */
    chatEl.style.transition = 'none';

    try {
      grabEl.setPointerCapture(event.pointerId);
    } catch (error) {
      /* Захват указателя не обязателен — без него жест тоже работает */
    }
  });

  grabEl.addEventListener('pointermove', (event) => {
    if (!dragging) return;

    offset = Math.max(0, event.clientY - startY);
    chatEl.style.transform = 'translateY(' + offset + 'px)';
  });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;

    const flicked = Date.now() - startTime < 320 && offset > 40;
    const pulled = offset > 110;

    /* Возвращаем управление классу .is-open: если жест засчитан,
       closeChat() уводит шторку вниз уже с плавным переходом */
    chatEl.style.transition = '';
    chatEl.style.transform = '';

    if (flicked || pulled) closeChat();
  };

  grabEl.addEventListener('pointerup', finishDrag);
  grabEl.addEventListener('pointercancel', finishDrag);
}

function initChat() {
  launcherEl.addEventListener('click', () => openChat(null));
  closeBtn.addEventListener('click', resetChat);
  minBtn.addEventListener('click', minimizeChat);

  initSheetGesture();

  chipsEl.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip || chip.tagName === 'A') return;

    addUserMessage(chip.textContent);
    awaiting = null;

    const type = chip.dataset.type;
    const value = chip.dataset.value;

    if (type === 'day') handleDay(value);
    else if (type === 'date') showSlotsFor(value);
    else if (type === 'slot') handleSlot(value);
    else if (type === 'service') handleService(value);
    else if (type === 'custom') startCustomBooking();
  });

  formEl.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = '';
    addUserMessage(text);
    handleUserText(text);
  });
}


/* =========================================================================
   12. СЛАЙДЕР «ДО И ПОСЛЕ»
   ========================================================================= */

function initBeforeAfter() {
  const root = document.getElementById('ba-slider');
  if (!root) return;

  const frame = root.querySelector('.ba__frame');
  const handle = root.querySelector('#ba-handle');
  if (!frame || !handle) return;

  let value = parseFloat(root.style.getPropertyValue('--ba')) || 50;
  let dragging = false;
  let pointerId = null;

  function render() {
    root.style.setProperty('--ba', value.toFixed(2) + '%');
    handle.setAttribute('aria-valuenow', String(Math.round(value)));
  }

  function percentFromX(clientX) {
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return 50;
    return Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
  }

  function start(clientX) {
    dragging = true;
    frame.classList.add('is-dragging');
    if (typeof handle.focus === 'function') {
      try {
        handle.focus({ preventScroll: true });
      } catch (error) {
        /* старый движок — фокус не критичен */
      }
    }
    value = percentFromX(clientX);
    render();
  }

  function stop() {
    if (!dragging) return;
    dragging = false;
    frame.classList.remove('is-dragging');
    if (pointerId != null && handle.releasePointerCapture) {
      try {
        handle.releasePointerCapture(pointerId);
      } catch (error) {
        /* указатель уже отпущен — не критично */
      }
    }
    pointerId = null;
  }

  frame.addEventListener('pointerdown', (event) => {
    pointerId = event.pointerId;
    if (handle.setPointerCapture) {
      try {
        handle.setPointerCapture(pointerId);
      } catch (error) {
        /* захват не обязателен — перетаскивание продолжится через окно */
      }
    }
    start(event.clientX);
    event.preventDefault();
  });

  handle.addEventListener('pointermove', (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    value = percentFromX(event.clientX);
    render();
  });

  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);
  window.addEventListener('pointerup', stop);

  /* Клавиатура: стрелки двигают шторку, Home/End — в крайние положения */
  handle.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === 'ArrowLeft') value -= step;
    else if (event.key === 'ArrowRight') value += step;
    else if (event.key === 'Home') value = 0;
    else if (event.key === 'End') value = 100;
    else return;
    event.preventDefault();
    value = Math.min(100, Math.max(0, value));
    render();
  });

  render();
}



/* =========================================================================
   13. ГОРИЗОНТАЛЬНЫЕ ЛЕНТЫ НА ТЕЛЕФОНЕ: ПЕРЕТАСКИВАНИЕ МЫШКОЙ
   ========================================================================= */

/* В мобильной вёрстке три ленты — «Почему возвращаются», «Безопасность»
   и «Отзывы» — листаются вбок. Пальцем браузер прокручивает их сам,
   а мышкой (узкое окно на компьютере, планшет с мышью, демонстрация
   через эмуляцию тач-экрана) — нет, поэтому ленту тянем вручную:
   pointerdown запоминает точку захвата и позицию прокрутки, pointermove
   двигает scrollLeft, pointerup отпускает.

   Полосу прокрутки у этих лент мы не прячем (см. пункт 0 блока «Мобильная
   версия» в style.css), поэтому во время перетаскивания ползунок едет
   вместе с лентой и работает наглядной подсказкой, что карточки
   продолжаются. */
function initStripDrag() {
  /* Ленты прокручиваются только в мобильной вёрстке: на широких экранах
     это обычные сетки, и тащить там нечего */
  const isMobileLayout = () => window.matchMedia('(max-width: 768px)').matches;

  const strips = document.querySelectorAll('.features, .safety__grid, .reviews__grid');
  if (!strips.length || !window.PointerEvent) return;

  /* Сдвиг меньше порога считаем обычным нажатием, а не перетаскиванием —
     иначе дрожание мыши «съедало» бы клик по карточке */
  const DRAG_THRESHOLD = 5;

  strips.forEach((strip) => {
    let pointerId = null;
    let startX = 0;       // где нажали
    let pointerX = 0;     // где указатель сейчас
    let startScroll = 0;  // какой была прокрутка в момент нажатия
    let moved = false;
    let frame = 0;        // запрошенный кадр отрисовки

    /* Прокрутку двигаем не на каждое событие, а раз в кадр: лента едет
       ровно, без дёрганья на быстрых движениях мыши */
    function applyScroll() {
      frame = 0;
      strip.scrollLeft = startScroll - (pointerX - startX);
    }

    function stop() {
      if (pointerId == null) return;

      const id = pointerId;
      pointerId = null;

      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        applyScroll();
      }

      strip.classList.remove('is-dragging');

      if (strip.releasePointerCapture) {
        try {
          strip.releasePointerCapture(id);
        } catch (error) {
          /* указатель уже отпущен — не критично */
        }
      }
    }

    strip.addEventListener('pointerdown', (event) => {
      /* Тач-экран и стилус прокручивают ленту сами — не мешаем им.
         Левую кнопку мыши проверяем отдельно: средняя и правая
         в перетаскивании не участвуют. */
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (!isMobileLayout()) return;

      pointerId = event.pointerId;
      startX = event.clientX;
      pointerX = startX;
      startScroll = strip.scrollLeft;
      moved = false;

      /* Класс сразу: курсор сжимается в «grabbing», выделение текста
         отключается, прилипание к карточкам снимается */
      strip.classList.add('is-dragging');

      if (strip.setPointerCapture) {
        try {
          strip.setPointerCapture(pointerId);
        } catch (error) {
          /* захват не обязателен: события дойдут и через окно */
        }
      }
    });

    strip.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointerId) return;

      pointerX = event.clientX;
      if (!moved && Math.abs(pointerX - startX) < DRAG_THRESHOLD) return;
      moved = true;

      if (!frame) frame = requestAnimationFrame(applyScroll);
    });

    /* После настоящего перетаскивания клик по карточке не нужен:
       гасим его в фазе перехвата, пока он не дошёл до ссылок и кнопок */
    strip.addEventListener('click', (event) => {
      if (!moved) return;
      moved = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    strip.addEventListener('pointerup', stop);
    strip.addEventListener('pointercancel', stop);
    strip.addEventListener('lostpointercapture', stop);
  });
}



/* =========================================================================
   14. КОНСТРУКТОР ОБРАЗА
   ========================================================================= */

/* Прайс и длительность для конструктора (согласованы с прайс-листом) */
const BUILDER_DATA = {
  base: { price: 2600, minutes: 60 }, // маникюр комбинированный
  shapes: {
    almond: { label: 'Миндаль', price: 0, minutes: 0 },
    square: { label: 'Мягкий квадрат', price: 0, minutes: 0 },
    oval: { label: 'Овал', price: 0, minutes: 0 },
    ballerina: { label: 'Балерина', price: 300, minutes: 15 }
  },
  coatings: {
    nude: { label: 'Нюд', price: 1900, minutes: 60 },
    french: { label: 'Френч', price: 2700, minutes: 80 },
    design: { label: 'Дизайн / втирка', price: 3200, minutes: 95 }
  }
};

function formatPrice(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return hours + ' ч ' + rest + ' мин';
  if (hours) return hours + ' ч';
  return rest + ' мин';
}

function initBuilder() {
  const box = document.querySelector('.builder__box');
  if (!box) return;

  const comboEl = document.getElementById('builder-combo');
  const priceEl = document.getElementById('builder-price');
  const timeEl = document.getElementById('builder-time');
  const summaryEl = box.querySelector('.builder__summary');
  const bookBtn = document.getElementById('builder-book');

  const shapeButtons = Array.from(box.querySelectorAll('[data-builder-group="shape"] .builder__opt'));
  const coatingButtons = Array.from(box.querySelectorAll('[data-builder-group="coating"] .builder__opt'));

  function activeValue(buttons, key) {
    const active = buttons.find((btn) => btn.classList.contains('is-active'));
    if (active) return active.dataset[key];
    return buttons[0] ? buttons[0].dataset[key] : null;
  }

  function recompute(animate) {
    const shape = BUILDER_DATA.shapes[activeValue(shapeButtons, 'shape')] || BUILDER_DATA.shapes.almond;
    const coating = BUILDER_DATA.coatings[activeValue(coatingButtons, 'coating')] || BUILDER_DATA.coatings.nude;

    const price = BUILDER_DATA.base.price + shape.price + coating.price;
    const minutes = BUILDER_DATA.base.minutes + shape.minutes + coating.minutes;

    if (comboEl) comboEl.textContent = shape.label + ' · ' + coating.label;
    if (priceEl) priceEl.textContent = formatPrice(price);
    if (timeEl) timeEl.textContent = formatDuration(minutes);

    if (animate && summaryEl) {
      summaryEl.classList.remove('is-updated');
      void summaryEl.offsetWidth; /* перезапуск анимации подсветки */
      summaryEl.classList.add('is-updated');
    }
  }

  function select(group, button) {
    group.forEach((btn) => {
      const active = btn === button;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  shapeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      select(shapeButtons, btn);
      recompute(true);
    });
  });

  coatingButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      select(coatingButtons, btn);
      recompute(true);
    });
  });

  /* «Записаться с этими параметрами» — открываем чат с формой и покрытием */
  if (bookBtn) {
    bookBtn.addEventListener('click', () => {
      const shape = BUILDER_DATA.shapes[activeValue(shapeButtons, 'shape')];
      const coating = BUILDER_DATA.coatings[activeValue(coatingButtons, 'coating')];
      const service = 'Маникюр · форма ' + (shape ? shape.label : 'на выбор') +
        ' · покрытие ' + (coating ? coating.label : 'на выбор');
      openChat(service);
    });
  }

  recompute(false);
}



/* =========================================================================
   15. ЕДИНЫЙ КОНФИГ: ПОДСТАНОВКА ДАННЫХ (data-cfg)
   ========================================================================= */

function applyStudioConfig() {
  const s = STUDIO_CONFIG.studio;

  /* data-cfg="…" → чем заполнять текст и/или ссылку */
  const map = {
    name: { text: s.name },
    address: { text: s.address },
    addressHint: { text: s.addressHint },
    hours: { text: s.hours },
    phone: { text: s.phone, href: s.phoneHref },
    telegram: { href: s.telegram },
    whatsapp: { href: s.whatsapp },
    vk: { href: s.vk },
    mapsUrl: { href: s.mapsUrl }
  };

  document.querySelectorAll('[data-cfg]').forEach((el) => {
    const rule = map[el.dataset.cfg];
    if (!rule) return;
    if (rule.text != null) el.textContent = rule.text;
    if (rule.href) el.setAttribute('href', rule.href);
  });

  if (s.name) document.title = s.name + ' — студия маникюра · Москва';
}



/* =========================================================================
   16. ИНИЦИАЛИЗАЦИЯ
   ========================================================================= */

function initGlobalTriggers() {
  document.addEventListener('click', (event) => {
    /* Кнопки «Записаться» без конкретной услуги */
    const chatTrigger = event.target.closest('[data-open-chat]');
    if (chatTrigger) {
      event.preventDefault();
      openChat(null);
      return;
    }

    /* Кнопки «Выбрать» в прайсе — открывают чат с подставленной услугой */
    const serviceTrigger = event.target.closest('[data-service]');
    if (serviceTrigger) {
      event.preventDefault();
      openChat(serviceTrigger.dataset.service);
    }
  });

  /* Закрытие по Esc: сначала модалка, затем чат */
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (modalOpen) {
      closeWork();
      return;
    }
    if (chatOpen) closeChat();
  });
}

applyStudioConfig();
initReveal();
initHeader();
initGallery();
initTabs();
initBeforeAfter();
initStripDrag();
initBuilder();
initChat();
initGlobalTriggers();

/* Свободные окошки подтягиваем из базы бота (site_api.py). Пока ответ не пришёл
   или если сервер не запущен — виджет работает на демо-расписании. */
loadScheduleFromServer();

/* Галерею работ тоже собираем из бота: работы из раздела «🖼 Портфолио»
   появляются на сайте сами. Сервер недоступен или портфолио пустое —
   остаются статичные работы из index.html. */
loadPortfolioFromServer();





