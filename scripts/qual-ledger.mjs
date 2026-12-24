#!/usr/bin/env node
/**
 * Once a qual, always a qual (client's rule, 24.12.2026).
 *
 * The AmoCRM export keeps only the current stage, so a qualified deal closed later
 * as «Закрыто и не реализовано» looks as if it never was one. This script looks at
 * the sheet every half hour (.github/workflows/quals.yml) and writes down every
 * deal it sees on a qualified stage. Entries are only added, never removed.
 *
 * fetch-crm.mjs reads the ledger and counts those deals as quals wherever they
 * stand now. What the ledger cannot know: a deal that was qualified AND closed
 * between two looks, or before the first one.
 *
 *   node scripts/qual-ledger.mjs          add the new quals
 *   node scripts/qual-ledger.mjs --init   the same, creating the file on the first run
 *
 * The log shows counts only: this repository and its Actions log are public.
 */
import { SHEET_ID, readDeals } from './amo-sheet.mjs'
import { readLedger, writeLedger } from './ledger.mjs'

const FILE = process.env.LEDGER_FILE

async function main() {
  if (!SHEET_ID) return console.log('▶ Qual ledger skipped: SHEET_ID is not set')
  if (!FILE) throw new Error('LEDGER_FILE is not set')
  const saved = await readLedger(FILE)
  // a lost file must not quietly turn into an empty memory
  if (!saved && !process.argv.includes('--init')) throw new Error('the qual ledger file is missing — restore it from the `quals` branch')
  const ledger = saved || {}
  const today = new Date().toISOString().slice(0, 10)
  let added = 0
  let moved = 0
  for (const d of await readDeals()) {
    if (!d.qual || d.test || !/^\d+$/.test(d.id)) continue
    const was = ledger[d.id]
    if (!was) {
      ledger[d.id] = { since: today, stage: d.stage }
      added++
    } else if (was.stage !== d.stage) {
      was.stage = d.stage
      moved++
    }
  }
  if (added || moved || !saved) await writeLedger(FILE, ledger)
  console.log(`✔ Qual ledger: ${Object.keys(ledger).length} deals · new ${added} · moved on ${moved}`)
}

main().catch((e) => {
  console.error('✖ Qual ledger failed:', e.message)
  process.exit(1)
})
