// Presentation-side constants (data-side config lives in scripts/fetch-meta.mjs).
import STAGES from './crm-stages.json'

// Colors mirror src/index.css @theme — Recharts needs literal strings.
export const COLORS = {
  en: '#4a92e0',
  de: '#d8b878',
  ru: '#e2683c',
  gold: '#d8b878',
  qual: '#46c08a',
  pos: '#46c08a',
  neg: '#e2683c',
  warn: '#e6b450',
  ink: '#e8ebf2',
  mute: '#9aa3b7',
  dim: '#6b7488',
  grid: '#232c3d',
  // metric series
  spend: '#7c86ff',
  leads: '#46c08a',
  cpl: '#d8b878',
  ctr: '#4a92e0',
  impressions: '#5a6b8c',
}

export const langColor = (lang: string) =>
  lang === 'en' ? COLORS.en : lang === 'de' ? COLORS.de : COLORS.ru

/** Resolve a pipeline asset path (e.g. "creatives/x.jpg") against the Pages base URL. */
export const assetUrl = (p?: string | null) => (p ? import.meta.env.BASE_URL + p : '')
export const LANG_LABEL: Record<string, string> = { ru: 'RU', en: 'EN', de: 'DE', ge: 'GE', all: 'Все' }

/**
 * Pseudo-campaign for deals with no UTM at all (scripts/fetch-crm.mjs, WHATSAPP_ID):
 * the visitor came from the ad and wrote to WhatsApp instead of filling in the form.
 * Paid leads and quals with no campaign, creative or language.
 */
export const WHATSAPP_ID = 'whatsapp'
export const WHATSAPP_LABEL = 'WhatsApp (без UTM)'
export const WHATSAPP_HINT =
  'Сделки в AmoCRM без UTM. Скорее всего, человек пришёл с рекламы и написал в WhatsApp, минуя форму. ' +
  'Других источников трафика у проекта нет, поэтому эти лиды и квалы входят в общий итог, в цену лида ' +
  'и в цену квала. Своего расхода у строки нет: к кампании и креативу их не привязать.'

/** With a country in the CRM export; the AmoCRM one has none, see GEO_HINT_META. */
export const GEO_HINT =
  'Расход и лиды — из Meta, по стране показа объявления. Квалы — из выгрузки AmoCRM, по стране ' +
  'в карточке сделки. Обычно они сходятся, но человек мог оставить заявку из поездки. ' +
  'Строки без расхода вынесены вниз отдельно.'

/** Geo from Meta alone: the AmoCRM export has no country. */
export const GEO_HINT_META =
  'Расход, показы, клики и лиды — из Meta, по стране показа объявления. Лиды здесь только с формы сайта: ' +
  'в выгрузке AmoCRM нет страны, поэтому лиды из WhatsApp и квалы по странам не разложить. ' +
  '«Самая дешёвая заявка» считается только для стран от 10 лидов: пара случайных лидов — это шум, ' +
  'а не дешёвая страна.'
export const GEO_LEDE_META = 'Расход и лиды с формы по стране показа объявления. Страны в выгрузке AmoCRM нет, поэтому квалов здесь нет.'

// Meta lead action types are consistent for this account (lead == fb_pixel_lead == onsite_web_lead).
export const LEAD_HINT =
  'Заявки с формы сайта (событие «lead» в Meta) плюс сделки в AmoCRM без UTM. Вторые, скорее всего, ' +
  'написали в WhatsApp, минуя форму. Других источников трафика у проекта нет, поэтому это тоже лиды с рекламы.'
export const QUAL_HINT =
  'Квал-лид — сделка, которая в AmoCRM дошла до этапа «Квалификация пройдена» или дальше. Квал остаётся ' +
  'квалом навсегда, даже если сделку потом закрыли или вернули назад. Привязан к дню заявки, поэтому ' +
  'последние дни ещё дорастут.'

/** Footer: what a lead is and where the CRM numbers come from, in one line. */
export const LEAD_SOURCE_NOTE = 'лид = форма сайта (Meta) + сделка без UTM (WhatsApp)'
export const CRM_SOURCE_NOTE = 'квал = сделка дошла в AmoCRM до «Квалификация пройдена» или дальше'

/**
 * Manual rebuild = the "Run workflow" button on the Actions page.
 *
 * Triggering it from the page itself would need a GitHub token in the browser, and
 * this bundle ships to the client — so the button opens the page instead of holding
 * a credential. It only does anything for repo collaborators, hence ADMIN_ONLY below.
 */
export const REFRESH_URL =
  'https://github.com/igoradakhovskiy-cyber/krtsanisi-dashboard/actions/workflows/deploy.yml'
/** Admin controls are opt-in via ?admin so the client never sees a dead GitHub link. */
export const isAdmin = () =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('admin')

/** The scheduled rebuild runs every 3h; past this the dashboard is visibly behind. */
export const STALE_AFTER_HOURS = 4

// ------------------------------------------------------------ placements ----

export const PLATFORM_LABEL: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  audience_network: 'Audience Network',
  messenger: 'Messenger',
  threads: 'Threads',
  unknown: 'Не определён',
}

export const PLATFORM_COLOR: Record<string, string> = {
  facebook: '#4a92e0',
  instagram: '#d857a8',
  audience_network: '#e6b450',
  messenger: '#7c86ff',
  threads: '#8f9bb3',
  unknown: '#6b7488',
}

/** Meta's `platform_position` values, in the wording Ads Manager uses in Russian. */
export const POSITION_LABEL: Record<string, string> = {
  feed: 'Лента',
  facebook_reels: 'Reels',
  instagram_reels: 'Reels',
  facebook_stories: 'Stories',
  instagram_stories: 'Stories',
  story: 'Stories',
  facebook_reels_overlay: 'Reels · оверлей',
  instream_video: 'In-stream видео',
  video_feeds: 'Видеолента',
  marketplace: 'Marketplace',
  search: 'Поиск',
  instagram_search: 'Поиск',
  instagram_explore: 'Интересное',
  instagram_explore_grid_home: 'Интересное · сетка',
  instagram_profile_feed: 'Лента профиля',
  instagram_profile_reels: 'Reels в профиле',
  biz_disco_feed: 'Business Discovery',
  right_hand_column: 'Правая колонка',
  an_classic: 'Баннеры и нативка',
  rewarded_video: 'Rewarded video',
  messenger_inbox: 'Входящие',
  threads_feed: 'Лента',
  unknown: 'Не определён',
}

export const QUAL_EST_HINT =
  'Оценка, не факт. В выгрузке CRM нет плейсмента, поэтому квалы каждого объявления ' +
  'распределены по его собственным плейсментам пропорционально лидам: объявление с 10 квалами, ' +
  'у которого 70% лидов пришло из Reels, отдаёт в Reels 7. Считается отдельно по каждому ' +
  'объявлению, а не общим средним. Фактические цифры — расход, показы, клики, лиды и CPL.'

// ---------------------------------------------------------- sales funnel ----

/**
 * Russian names for the funnel stages.
 *
 * Deliberately a lookup with a fallback, not a source of truth: the order and the
 * set of stages come from the sheet itself, so a stage added by the sales team
 * shows up here under its raw key until someone translates it. Better an English
 * label on the dashboard than a stage that silently does not exist.
 */
export const STAGE_LABEL: Record<string, string> = {
  Qualified: 'Квал-лид',
  'Meeting Set': 'Встреча назначена',
  'Online Meeting': 'Онлайн-встреча проведена',
  'Zoom with Founder': 'Zoom с основателем',
  'on-site Visit': 'Визит на объект',
  'Doc Preparation': 'Подготовка документов',
  Booking: 'Бронь',
  'Due diligence': 'Due diligence',
  'Contract signed': 'Договор подписан',
  'Pending Contract Payment': 'Ожидание оплаты',
  'Contract Payment Received': 'Оплата получена',
  SUCCESS: 'Сделка закрыта',
}

/** Short forms for table headers, where the full label would wreck the layout. */
export const STAGE_SHORT: Record<string, string> = {
  Qualified: 'Квалы',
  'Meeting Set': 'Встреча',
  'Online Meeting': 'Онлайн',
  'Zoom with Founder': 'Zoom',
  'on-site Visit': 'Визит',
  'Doc Preparation': 'Документы',
  Booking: 'Бронь',
  'Due diligence': 'DD',
  'Contract signed': 'Договор',
  'Pending Contract Payment': 'Ждём оплату',
  'Contract Payment Received': 'Оплата',
  SUCCESS: 'Сделка',
}

/**
 * Stages the geo table shows as columns — the milestones picked on 28.10.2026,
 * not the whole ladder: nine more columns would bury the country P&L. Qualified
 * is already the «Квалы» column.
 */
export const GEO_STAGES = ['Online Meeting', 'Booking', 'Contract signed', 'SUCCESS']

/** Strips the "NN." prefix so an untranslated stage still reads like a name. */
const rawStageName = (key: string) => key.replace(/^\d{2}\.\s*/, '')
export const stageLabel = (key: string) => STAGE_LABEL[key] || rawStageName(key)
export const stageShort = (key: string) => STAGE_SHORT[key] || rawStageName(key)

/**
 * Cold green at the qual, warming to gold as the deal gets closer to money.
 * Interpolated over the stages that actually exist, so adding a stage to the
 * sheet re-spaces the ramp instead of falling off the end of a fixed list.
 */
export function stageColor(depth: number, total: number) {
  const t = total > 1 ? depth / (total - 1) : 0
  const from = [70, 192, 138] // COLORS.qual
  const to = [216, 184, 120] // COLORS.gold
  const ch = from.map((c, i) => Math.round(c + (to[i] - c) * t))
  return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`
}

export const STAGE_HINT =
  'Воронка по листу «История статусов» выгрузки CRM: на нём лежат только квал-лиды, а в колонках — ' +
  'даты прохождения этапов.\n\n' +
  'Этап засчитывается, если у сделки есть дата на нём ИЛИ на любом более глубоком: продажи ' +
  'регулярно проставляют следующий статус, пропустив предыдущий, и без этого воронка росла бы вниз. ' +
  'Поэтому «дошло до этапа», а не «находится на этапе».\n\n' +
  'Цена этапа = весь расход за период / число дошедших до этапа.'

/**
 * The switch confused its first reader — "по дате события" invites the question
 * "события какого именно?" — so the hint answers exactly that, per stage, and
 * names the two fallbacks. The label itself now says «по дате этапа».
 */
export const BASIS_HINT =
  'Переключатель меняет только одно: к какому дню отнесён этап. Расход и лиды он не трогает.\n\n' +
  '«По дате заявки» — этап считается в тот день, когда лид оставил заявку. Тогда расход периода и ' +
  'его результат — про одних и тех же людей, поэтому цена этапа честная. Минус: последние дни всегда ' +
  'недосчитаны, лиды ещё не успели дойти по воронке.\n\n' +
  '«По дате этапа» — этап считается в тот день, который стоит в колонке ЭТОГО этапа на листе ' +
  '«История статусов»: у «Встреча назначена» это дата назначения встречи, у «Онлайн-встреча» — дата ' +
  'созвона. Если этап пропущен — берётся дата ближайшего заполненного этапа глубже; если у квала не ' +
  'проставлен Qualified — дата создания лида.\n\n' +
  'В коротком периоде цифр в этом режиме больше: подтягиваются сделки по старым заявкам, чей расход ' +
  'в период не входит, поэтому цена этапа занижена. Для оценки закупки — «по дате заявки», ' +
  'для контроля отдела продаж — «по дате этапа».'

/** Labels for the basis switch; also used in the funnel subtitle. */
export const BASIS_LABEL: Record<string, string> = {
  lead: 'по дате заявки',
  event: 'по дате этапа',
}

// ----------------------------------------------------- lead statuses (CRM) ----

/**
 * AmoCRM export (a Google Sheet) keeps the CURRENT stage of each deal, not the
 * date each stage was reached. That is a snapshot, not a funnel: a deal closed
 * today may well have had a call and a meeting before. The dashboard therefore
 * shows «where the period's leads are now», in pipeline order, with the lost ones
 * apart.
 *
 * The stages and which of them are a qual live in crm-stages.json, read by the
 * pipeline too — one list, so the board and the qual count cannot disagree.
 */
export const STATUS_BEFORE: string[] = STAGES.before
export const STATUS_QUAL: string[] = STAGES.qual
export const STATUS_PIPELINE = [...STATUS_BEFORE, ...STATUS_QUAL]
/** Deals that stopped moving. */
export const STATUS_SIDE: string[] = STAGES.lost
/** The status that means money — the one row with a cost per deal. */
export const STATUS_WON = 'Сделка завершена'
export const STATUS_LOST = 'Закрыто и не реализовано'
/** A qual that was closed without a sale: still a qual, by the ledger (scripts/qual-ledger.mjs). */
export const STATUS_LOST_QUAL: string = STAGES.lost_qual

export const STATUS_LABEL: Record<string, string> = {}
export const statusLabel = (s: string) => STATUS_LABEL[s] || s
/** One or two words for the slices of the hexagon; the legend next to it has the full names. */
export const STATUS_SHORT: Record<string, string> = {
  'Менеджер назначен': 'Назначен',
  'Первое касание выполнено': 'Касание',
  'Квалификация пройдена': 'Квал',
  'Согласование подборки': 'Подборка',
  'Zoom / Первый показ назначен': 'Показ',
  'Zoom / Первый показ отменён': 'Отменён',
  'Zoom / Первый показ проведён': 'Показан',
  'Цикл встреч': 'Встречи',
  'Агентский договор подписан': 'Договор',
  'Объект забронирован': 'Бронь',
  'Согласование документов': 'Согласуют',
  'Документы подписаны': 'Подписаны',
  'Сделка завершена': 'Сделка',
  'Закрыто и не реализовано': 'Закрыто',
  [STATUS_LOST_QUAL]: 'Был квал',
}

export const STATUS_HINT =
  'Текущий этап каждой сделки из выгрузки AmoCRM, по дате заявки. Сделки до запуска рекламы и тестовые ' +
  'не считаются.\n\n' +
  'Это снимок «где сделка сейчас», а не история: выгрузка не хранит, когда сделка прошла каждый этап. ' +
  'Поэтому здесь нет «дошли до этапа» — отказ сегодня мог до этого пройти и звонок, и встречу. ' +
  'Исключение — квал: его дашборд запоминает, и закрытый квал стоит в строке «Закрыто после квалификации». ' +
  'Цена посчитана только для сделок: весь расход периода / число сделок.'

/**
 * Screen ledes (the line under the page title) that differ from the defaults in
 * App.tsx: this CRM has current statuses, not stage history.
 */
export const TAB_LEDE: Partial<Record<string, string>> = {
  deals: 'На каком этапе в AmoCRM сейчас каждый лид периода и сколько из них квал-лидов.',
  geo: 'Расход из Meta по стране показа, квал-лиды из AmoCRM по стране в карточке сделки.',
}
