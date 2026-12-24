#!/usr/bin/env node
/**
 * VR Krtsanisi dashboard — CRM layer from the AmoCRM export (a Google Sheet).
 *
 * One row per deal: its CURRENT stage, when it was created and the ad's UTMs.
 *
 * ── How the join works ───────────────────────────────────────────────────────
 *   utm_campaign = campaign name  → the join key
 *   utm_term     = {{adset.id}}   → quals per adset and per adset|ad
 *   utm_content  = the ad name    → quals per creative
 *
 * A deal WITHOUT any UTM is ours too: the project has no other traffic, so it is
 * someone who came from the ad and wrote to WhatsApp instead of filling in the
 * form (client's rule, 24.12.2026). Meta never sees these leads, so they go under
 * the pseudo-campaign WHATSAPP_ID and are added to the totals, never to a campaign.
 *
 * ── What counts as a qual ────────────────────────────────────────────────────
 * The stages listed under `qual` in src/crm-stages.json — the client's own list,
 * from «Квалификация пройдена» down to the closed deal. The UI reads the same file.
 * Once a qual, always a qual: the export keeps only the current stage, so every deal
 * ever seen on a qualified one is remembered in the ledger (qual-ledger.mjs). Closed
 * without a sale, it is shown as «Закрыто после квалификации» and still counts; sent
 * back to an earlier stage, it stays on the last qualified stage it had.
 *
 * ── What is left out ─────────────────────────────────────────────────────────
 * Deals created before the first day of ad delivery, and deals with the word
 * «тест» / «test» in their name.
 *
 * ── Dates ────────────────────────────────────────────────────────────────────
 * The sheet logs Moscow time (UTC+3), Meta reports in the account timezone. Each
 * deal is moved to the account timezone before it is put on a day.
 *
 * The sheet has no country, so there are no quals by country: Geo stays Meta only.
 *
 * The sheet itself is read by amo-sheet.mjs. Deal ids, names, budgets and links
 * never get into the dataset — only dates, stages and UTMs do.
 *
 * No npm deps — Node 18+ global fetch only.
 */

import { promises as fs } from 'node:fs'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHEET_ID, STAGES, makeDayOf, readDeals } from './amo-sheet.mjs'
import { readLedger } from './ledger.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, '.data', 'latest.json')

// ---------------------------------------------------------------- config ----
/** Written by qual-ledger.mjs; without it a closed qual would silently stop being one. */
const LEDGER_FILE = process.env.LEDGER_FILE || ''
/** Same id as WHATSAPP_ID in src/config.ts. */
const WHATSAPP_ID = 'whatsapp'
// ------------------------------------------------------------- utilities ----
const norm = (s) => String(s || '').trim().toLowerCase()
const looksLikeId = (s) => /^\d{10,}$/.test(String(s || '').trim())

function bump(map, key, qual) {
  let v = map.get(key)
  if (!v) {
    v = { leads: 0, qual: 0 }
    map.set(key, v)
  }
  v.leads++
  if (qual) v.qual++
}

// ------------------------------------------------------------------- main ---
async function main() {
  if (!SHEET_ID) {
    // e.g. a fork or a local run without the sheet: publish Meta only rather than fail the build
    console.log('▶ CRM step skipped: SHEET_ID is not set')
    return
  }
  if (!existsSync(DATA_FILE)) throw new Error(`${DATA_FILE} not found — run fetch-meta.mjs first`)
  const ds = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'))
  const dayOf = makeDayOf(ds.account?.timezone || 'Europe/Kyiv')

  console.log('▶ CRM sheet (AmoCRM export)')
  const ledger = LEDGER_FILE ? await readLedger(LEDGER_FILE) : null
  if (!ledger) throw new Error('no qual ledger (LEDGER_FILE) — run scripts/qual-ledger.mjs first')
  const body = await readDeals()
  console.log(`  ${body.length} data rows`)

  // ---- lookups from the Meta side -------------------------------------------
  const campByName = new Map(ds.campaigns.map((c) => [norm(c.name), c]))
  const adsetById = new Map(ds.adsets.map((s) => [s.id, s]))
  const adById = new Map(ds.ads.map((a) => [a.id, a]))
  const adsByCampaign = new Map() // campaign_id -> (normalised ad name -> ad name)
  for (const a of ds.ads) {
    let m = adsByCampaign.get(a.campaign_id)
    if (!m) adsByCampaign.set(a.campaign_id, (m = new Map()))
    if (!m.has(norm(a.name))) m.set(norm(a.name), a.name)
  }
  function resolveAd(raw, campaignId) {
    const v = String(raw || '').trim()
    if (!v) return null
    const byName = adsByCampaign.get(campaignId)
    if (!byName) return null
    const direct = byName.get(norm(v))
    if (direct) return direct
    if (looksLikeId(v)) {
      const ad = adById.get(v)
      return ad && ad.campaign_id === campaignId ? ad.name : null
    }
    return null
  }

  const MIN = ds.date_min
  const MAX = ds.date_max

  // ---- aggregate -------------------------------------------------------------
  const daily = new Map() // `${date}|${campaign_id}|${adset_id}|${ad_key}` -> {leads,qual}
  const stages = new Map() // `${date}|${campaign_id}|${status}` -> n
  const unmatched = {
    unknown_campaign: 0,
    unknown_ad: 0,
    macro: 0,
    no_utm: 0, // counted as WhatsApp leads, see the header comment
    bad_date: 0,
    out_of_window: 0, // created before the ads started
    test: 0,
    examples: {},
  }
  const noteExample = (bucket, value) => {
    const arr = (unmatched.examples[bucket] ||= [])
    if (value && arr.length < 5 && !arr.includes(value)) arr.push(value)
  }

  let inWindow = 0
  let matched = 0
  let qualTotal = 0
  let whatsapp = 0
  let whatsappQual = 0
  let adResolved = 0
  let adsetResolved = 0
  const unknownStages = new Set()

  let keptQual = 0 // quals only the ledger still knows about

  for (const d of body) {
    const iso = dayOf(d.created)
    if (!iso) {
      unmatched.bad_date++
      continue
    }
    if (iso < MIN || iso > MAX) {
      unmatched.out_of_window++
      continue
    }
    if (d.test) {
      unmatched.test++
      continue
    }
    inWindow++

    if (!d.known) unknownStages.add(d.stage)
    const was = ledger[d.id]
    const isQual = d.qual || !!was
    let stage = d.stage
    if (isQual && !d.qual) {
      stage = STAGES.lost.includes(d.stage) ? STAGES.lost_qual : was.stage
      keptQual++
    }
    const addStage = (campaignId) => {
      const sk = `${iso}|${campaignId}|${stage}`
      stages.set(sk, (stages.get(sk) || 0) + 1)
    }

    if (Object.values(d.utm).every((v) => !v)) {
      unmatched.no_utm++
      whatsapp++
      if (isQual) whatsappQual++
      bump(daily, `${iso}|${WHATSAPP_ID}||`, isQual)
      addStage(WHATSAPP_ID)
      continue
    }

    const rawCampaign = d.utm.campaign
    if (rawCampaign.includes('{{')) {
      unmatched.macro++
      noteExample('macro', rawCampaign)
      continue
    }
    const rawAdset = d.utm.term
    const adset = adsetById.get(rawAdset)
    // the name first; a campaign renamed since the click is still found by its adset
    const camp = campByName.get(norm(rawCampaign)) || (adset && ds.campaigns.find((c) => c.id === adset.campaign_id))
    if (!camp) {
      unmatched.unknown_campaign++
      noteExample('unknown_campaign', rawCampaign)
      continue
    }
    const adsetKey = adset && adset.campaign_id === camp.id ? adset.id : ''
    if (adsetKey) adsetResolved++

    const rawAd = d.utm.content
    const adKey = resolveAd(rawAd, camp.id)
    if (adKey) adResolved++
    else {
      unmatched.unknown_ad++
      noteExample('unknown_ad', rawAd || '(пусто)')
    }

    matched++
    if (isQual) qualTotal++
    bump(daily, `${iso}|${camp.id}|${adsetKey}|${adKey || ''}`, isQual)
    addStage(camp.id)
  }

  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
  ds.crm = {
    source: 'google_sheets',
    sheet_id: '', // kept out of the dataset too: the id opens the leads' personal data
    tab: 'AmoCRM',
    fetched_at: new Date().toISOString(),
    rows_total: body.length,
    rows_in_window: inWindow,
    rows_matched: matched,
    qual_total: qualTotal + whatsappQual,
    leads_whatsapp: whatsapp,
    qual_whatsapp: whatsappQual,
    ads_resolved: adResolved,
    adsets_resolved: adsetResolved,
    daily: [...daily.entries()]
      .map(([k, v]) => {
        const [date, campaign_id, adset_id, ad_key] = k.split('|')
        return { date, campaign_id, adset_id: adset_id || null, ad_key: ad_key || null, leads: v.leads, qual: v.qual }
      })
      .sort(byDate),
    // the CURRENT stage of each deal, by the day the deal came in (adapt.ts → crm.status)
    stages: [...stages.entries()]
      .map(([k, n]) => {
        const [date, campaign_id, stage] = k.split('|')
        return { date, campaign_id, stage, n }
      })
      .sort(byDate),
    geo: [], // no country in the export
    unmatched,
  }

  await fs.writeFile(DATA_FILE, JSON.stringify(ds, null, 2))
  console.log(`✔ Wrote crm block into ${path.basename(DATA_FILE)}`)

  // ---- cross-check -----------------------------------------------------------
  const metaLeads = ds.daily.reduce((s, r) => s + r.leads, 0)
  const metaSpend = ds.daily.reduce((s, r) => s + r.spend, 0)
  const rate = metaLeads ? (matched / metaLeads) * 100 : 0
  const statusCount = {}
  for (const s of ds.crm.stages) statusCount[s.stage] = (statusCount[s.stage] || 0) + s.n
  console.log('\n──── CRM cross-check ────')
  console.log(`  window            ${MIN} → ${MAX}`)
  console.log(`  rows in window    ${inWindow}`)
  console.log(`  matched to Meta   ${matched}  (${rate.toFixed(1)}% of ${metaLeads} Meta leads)`)
  console.log(`  ad resolved       ${adResolved}/${matched} · adset resolved ${adsetResolved}/${matched}`)
  console.log(`  without utm       ${whatsapp} → WhatsApp`)
  console.log(`  qualified         ${qualTotal + whatsappQual}  (${qualTotal} by utm + ${whatsappQual} WhatsApp)`)
  console.log(`  kept as quals     ${keptQual} (closed or sent back after the qual)`)
  console.log(`  CPQL              $${qualTotal + whatsappQual ? (metaSpend / (qualTotal + whatsappQual)).toFixed(2) : '—'}`)
  console.log(`  stages            ${Object.entries(statusCount).map(([k, v]) => `${k} ${v}`).join(' · ')}`)
  console.log(
    `  left out          before the ads ${unmatched.out_of_window} · test ${unmatched.test} · bad date ${unmatched.bad_date} · ` +
      `macro ${unmatched.macro} · unknown campaign ${unmatched.unknown_campaign} · unknown ad ${unmatched.unknown_ad}`,
  )
  if (unknownStages.size) console.warn(`  ⚠ stages missing from src/crm-stages.json: ${[...unknownStages].join(' , ')}`)
  for (const [k, v] of Object.entries(unmatched.examples)) console.log(`    ${k}: ${v.join(' , ')}`)

  // Structural guards — real breakage, not day-to-day drift.
  if (!inWindow) throw new Error('no CRM rows inside the dashboard window — check MIN_DATE / SHEET_GID')
  if (metaLeads >= 10 && rate < 50) {
    throw new Error(`CRM match rate ${rate.toFixed(1)}% is below the 50% floor — UTM join likely broken`)
  }
}

main().catch((e) => {
  console.error('✖ CRM pipeline failed:', e.message)
  process.exit(1)
})
