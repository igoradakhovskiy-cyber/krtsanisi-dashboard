/**
 * The ledger of quals: { deal id: { since, stage } } for every deal that was EVER
 * seen on a qualified stage. `since` is the day it was first seen there, `stage`
 * the last qualified stage it stood on.
 *
 * The file lives on the `quals` branch of this public repository, so it is
 * encrypted (AES-256-GCM) with its own key, QUAL_LEDGER_KEY — not the dashboard
 * password, or changing the password would erase the memory.
 */
import { promises as fs } from 'node:fs'
import crypto from 'node:crypto'

function keyOf() {
  const hex = process.env.QUAL_LEDGER_KEY || ''
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('QUAL_LEDGER_KEY must be 64 hex characters (openssl rand -hex 32)')
  return Buffer.from(hex, 'hex')
}

/** null when the file does not exist; an unreadable one throws — never «no quals». */
export async function readLedger(file) {
  let blob
  try {
    blob = JSON.parse(await fs.readFile(file, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw new Error(`the qual ledger is damaged: ${e.message}`)
  }
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', keyOf(), Buffer.from(blob.iv, 'base64'))
    d.setAuthTag(Buffer.from(blob.tag, 'base64'))
    return JSON.parse(Buffer.concat([d.update(Buffer.from(blob.ct, 'base64')), d.final()]).toString('utf8'))
  } catch (e) {
    throw new Error(`the qual ledger cannot be decrypted, check QUAL_LEDGER_KEY (${e.message})`)
  }
}

export async function writeLedger(file, ledger) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(), iv)
  const ct = Buffer.concat([c.update(JSON.stringify(ledger)), c.final()])
  const blob = { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') }
  await fs.writeFile(file, JSON.stringify(blob) + '\n')
}
