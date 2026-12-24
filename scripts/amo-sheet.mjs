/**
 * The AmoCRM export (a Google Sheet): one row per deal with its CURRENT stage.
 * Read by fetch-crm.mjs (the dashboard) and qual-ledger.mjs (the memory of quals),
 * so the two can never disagree on what a stage, a qual or a test deal is.
 *
 * The sheet is readable by link, so this is a plain CSV export — no OAuth. That
 * also means its id opens the deals: it lives only in the SHEET_ID secret (masked
 * in the public Actions log), never in this public repository or in the log.
 * Columns are looked up BY HEADER NAME. Deal names, budgets and links never leave
 * this file.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const SHEET_ID = process.env.SHEET_ID || ''
/** The tab, by its gid from the sheet's address. */
const SHEET_GID = process.env.SHEET_GID || '0'
/** Hours the sheet's clock is ahead of UTC: the columns say «(МСК)». */
const SHEET_UTC_OFFSET = 3
/** A test deal, by its name: «Вика / тест». */
const TEST_DEAL = /(^|[^\p{L}])(тест|test)([^\p{L}]|$)/iu

/** Stage names and which of them are a qual — shared with the UI. */
export const STAGES = JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'crm-stages.json'), 'utf8'))

/** Header name → key. A missing header fails the run loudly. */
const HEADERS = {
  id: /^ID сделки$/,
  name: /^Название сделки$/,
  stage: /^Этап$/,
  created: /^Создано \(МСК\)$/,
  utm_source: /^utm_source$/,
  utm_medium: /^utm_medium$/,
  utm_campaign: /^utm_campaign$/,
  utm_content: /^utm_content$/,
  utm_term: /^utm_term$/,
}

/** RFC4180-ish CSV parser: handles quoted fields, escaped quotes and embedded newlines. */
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else inQuotes = false
      } else field += c
    } else if (c === '"') inQuotes = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field.length || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const cell = (row, i) => (i < 0 || row[i] === undefined ? '' : String(row[i]).trim())

/** Stage names are typed by people: spacing, case and ё/е must not split one stage in two. */
const stageKey = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/ё/g, 'е')
const KNOWN_STAGES = new Map([...STAGES.before, ...STAGES.qual, ...STAGES.lost].map((s) => [stageKey(s), s]))
for (const [from, to] of Object.entries(STAGES.alias)) KNOWN_STAGES.set(stageKey(from), to)
const QUAL = new Set(STAGES.qual)

/**
 * "2026-12-08 00:43:40" (sheet clock, UTC+3) → "2026-12-07" in the account
 * timezone. Returns null on anything that is not a date.
 */
export function makeDayOf(timeZone) {
  let fmt
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' })
  }
  return (raw) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(raw).trim())
    if (!m) return null
    const [, y, mo, d, h = '0', mi = '0', s = '0'] = m
    const utc = Date.UTC(+y, +mo - 1, +d, +h - SHEET_UTC_OFFSET, +mi, +s)
    return fmt.format(new Date(utc)) // en-CA formats as YYYY-MM-DD
  }
}

/**
 * Every deal of the export: { id, stage, known, qual, test, created, utm }.
 * `qual` is about the current stage only — whether the deal EVER was one is the
 * ledger's business (qual-ledger.mjs).
 */
export async function readDeals() {
  // the CSV export, not gviz: gviz guesses a type per column and blanks the cells that do not fit it
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) {
    throw new Error(
      `sheet fetch failed: HTTP ${res.status}. ` +
        'If link sharing was turned off, switch to a service account + Sheets API.',
    )
  }
  const rows = parseCsv(await res.text()).filter((r) => r.some((c) => String(c).trim() !== ''))
  if (!rows.length) throw new Error('sheet returned no rows')

  // a sheet closed to the link answers 200 with a sign-in page, so every header
  // we rely on must be found, or the run stops here
  const hdr = rows[0].map((h) => String(h).trim())
  const COL = {}
  const missing = []
  for (const [key, re] of Object.entries(HEADERS)) {
    COL[key] = hdr.findIndex((h) => re.test(h))
    if (COL[key] < 0) missing.push(`${key} (${re})`)
  }
  if (missing.length) {
    console.error(`✖ headers not found: ${missing.join(', ')}`)
    console.error(`  got ${hdr.length} columns`)
    throw new Error('CRM header validation failed — link access closed, wrong tab, or the layout changed')
  }

  return rows.slice(1).map((r) => {
    const raw = cell(r, COL.stage).replace(/\s+/g, ' ')
    const stage = KNOWN_STAGES.get(stageKey(raw)) || raw || 'Без этапа'
    return {
      id: cell(r, COL.id),
      stage,
      known: KNOWN_STAGES.has(stageKey(raw)),
      qual: QUAL.has(stage),
      test: TEST_DEAL.test(cell(r, COL.name)),
      created: cell(r, COL.created),
      utm: {
        source: cell(r, COL.utm_source),
        medium: cell(r, COL.utm_medium),
        campaign: cell(r, COL.utm_campaign),
        content: cell(r, COL.utm_content),
        term: cell(r, COL.utm_term),
      },
    }
  })
}
