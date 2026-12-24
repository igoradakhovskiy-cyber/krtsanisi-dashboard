import { useState } from 'react'
import type { GeoRow } from './lib/data'
import { geoTable, hasStageGeo } from './lib/data'
import { int, money, moneySmart, pct, plural } from './lib/format'
import { GEO_HINT, GEO_HINT_META, GEO_STAGES, stageLabel, stageShort } from './config'
import { C, M, OTHER, PAL, iconOn, inkOn, stageTone, tint } from './theme'
import { Btn, Chips, Dash, Empty, HexBlock, Icon, Panel, PanelHead, Pill, type HexPart } from './ui'
import type { ScreenProps } from './Shell'

const SHOW = 12
const MIN_QUAL = 3
/** «Cheapest lead» needs volume too: a CPL below 10 leads is noise. */
const MIN_LEADS = 10
type SortKey = 'spend' | 'qual' | 'cpql' | 'leads' | 'cpl'

interface StageCol {
  key: string
  color: string
}

/**
 * Country P&L at full width — on the old page it shared a row with the funnel and
 * scrolled sideways; here every stage column fits.
 */
export default function Geo({ ds, idx, filters }: ScreenProps) {
  const [sort, setSort] = useState<SortKey>('spend')
  /** Without a country in the CRM the screen is Meta only: leads and CPL take the place of quals. */
  const hasCrm = !!ds.crm?.geo.length
  const [all, setAll] = useState(false)

  const rowsAll = geoTable(ds, idx, filters)
  const defs = ds.crm?.stage_defs || []
  const stageCols: StageCol[] = hasStageGeo(ds)
    ? GEO_STAGES.flatMap((key) => {
        const def = defs.find((d) => d.key === key)
        return def ? [{ key, color: stageTone(def.depth, defs.length) }] : []
      })
    : []

  const delivered = rowsAll.filter((r) => !r.no_delivery)
  const offGeo = rowsAll.filter((r) => r.no_delivery)
  const sorters: Record<SortKey, (a: GeoRow, b: GeoRow) => number> = {
    spend: (a, b) => b.spend - a.spend,
    qual: (a, b) => b.qual - a.qual || b.spend - a.spend,
    cpql: (a, b) => (a.cpql ?? Infinity) - (b.cpql ?? Infinity) || b.spend - a.spend,
    leads: (a, b) => b.leads - a.leads || b.spend - a.spend,
    cpl: (a, b) => (a.cpl ?? Infinity) - (b.cpl ?? Infinity) || b.spend - a.spend,
  }
  const sorted = [...delivered].sort(sorters[sort])
  const rows = all ? sorted : sorted.slice(0, SHOW)
  const maxSpend = Math.max(1, ...sorted.map((r) => r.spend))

  const totals = rowsAll.reduce(
    (o, r) => {
      o.spend += r.spend
      o.leads += r.leads
      o.impressions += r.impressions
      o.clicks += r.clicks
      o.crm_leads += r.crm_leads
      o.qual += r.qual
      for (const [k, n] of r.stages) o.stages.set(k, (o.stages.get(k) || 0) + n)
      return o
    },
    { spend: 0, leads: 0, impressions: 0, clicks: 0, crm_leads: 0, qual: 0, stages: new Map<string, number>() },
  )

  // three headline countries: where the money goes, where the quals come from, the cheapest qual
  const bySpend = [...delivered].sort(sorters.spend)[0]
  const byQual = [...delivered].sort(sorters.qual)[0]
  // a single lucky qual is noise, not a cheap country
  const byCpql = [...delivered].filter((r) => r.cpql !== null && r.qual >= MIN_QUAL).sort(sorters.cpql)[0]
  const byLeads = [...delivered].sort(sorters.leads)[0]
  const byCpl = [...delivered].filter((r) => r.cpl !== null && r.leads >= MIN_LEADS).sort(sorters.cpl)[0]

  const th = 'px-2 py-[9px] text-right whitespace-nowrap'
  const td = 'px-2 py-2.5 text-right tabular'

  // the money by country, the way the finance page splits the year's income
  const TOP = 6
  const hexParts: HexPart[] = [...delivered]
    .sort(sorters.spend)
    .slice(0, TOP)
    .map((r, i) => ({
      label: r.name,
      value: r.spend,
      color: PAL[i % PAL.length],
      rows: (hasCrm
        ? [
            ['Лиды', int(r.leads)],
            ['Квалы', int(r.qual)],
            ['CPQL', r.cpql === null ? '—' : moneySmart(r.cpql)],
          ]
        : [
            ['Лиды', int(r.leads)],
            ['CPL', r.cpl === null ? '—' : moneySmart(r.cpl)],
          ]) as [string, string][],
    }))
  const restSpend = delivered.length > TOP ? [...delivered].sort(sorters.spend).slice(TOP).reduce((t, r) => t + r.spend, 0) : 0
  if (restSpend > 0) hexParts.push({ label: `Остальные ${delivered.length - TOP}`, value: restSpend, color: OTHER })

  return (
    <div className="@container">
     <div className="grid gap-[18px]">
      {delivered.length > 0 && (
        <div className="grid gap-[18px] @[880px]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <Panel className="grid content-start gap-4 px-5 py-[18px]">
            <PanelHead icon="pie" title="Расход по странам" sub={`Весь расход периода — 100%: куда он ушёл. Наведите на долю, чтобы увидеть ${hasCrm ? 'квалы' : 'лиды'}.`} />
            <HexBlock parts={hexParts} fmt={money} big={money(totals.spend)} bigSub="расход" aria="Расход по странам" />
          </Panel>
          <div className="grid content-start gap-3.5">
            {bySpend && (
              <Lead icon="wallet" color={M.spend.c} label="Больше всего расхода" r={bySpend} main={money(bySpend.spend)} sub={`${pct((bySpend.spend / (totals.spend || 1)) * 100, 1)} бюджета`} />
            )}
            {!hasCrm && byLeads && byLeads.leads > 0 && (
              <Lead
                icon="users"
                color={M.leads.c}
                label="Больше всего лидов"
                r={byLeads}
                main={`${int(byLeads.leads)} ${plural(byLeads.leads, 'лид', 'лида', 'лидов')}`}
                sub={byLeads.cpl === null ? '' : `по ${moneySmart(byLeads.cpl)} за лид`}
              />
            )}
            {!hasCrm && byCpl && (
              <Lead
                icon="target"
                color={C.moss}
                label={`Самая дешёвая заявка · от ${MIN_LEADS} лидов`}
                r={byCpl}
                main={moneySmart(byCpl.cpl!)}
                sub={`${int(byCpl.leads)} ${plural(byCpl.leads, 'лид', 'лида', 'лидов')} за ${money(byCpl.spend)}`}
                best
              />
            )}
            {byQual && byQual.qual > 0 && (
              <Lead
                icon="star"
                color={M.qual.c}
                label="Больше всего квалов"
                r={byQual}
                main={`${int(byQual.qual)} ${plural(byQual.qual, 'квал', 'квала', 'квалов')}`}
                sub={byQual.cpql === null ? '' : `по ${moneySmart(byQual.cpql)} за квал`}
              />
            )}
            {byCpql && (
              <Lead
                icon="target"
                color={C.moss}
                label={`Самый дешёвый квал · от ${MIN_QUAL} квалов`}
                r={byCpql}
                main={moneySmart(byCpql.cpql!)}
                sub={`${int(byCpql.qual)} ${plural(byCpql.qual, 'квал', 'квала', 'квалов')} за ${money(byCpql.spend)}`}
                best
              />
            )}
          </div>
        </div>
      )}

      <Panel className="grid content-start gap-4 px-5 py-[18px]">
        <PanelHead
          icon="geo"
          title="Страны"
          hint={hasCrm ? GEO_HINT : GEO_HINT_META}
          sub={`${delivered.length} ${plural(delivered.length, 'страна', 'страны', 'стран')} с показами за период`}
          right={
            <Chips
              size="sm"
              label="Сортировка"
              value={sort}
              onChange={setSort}
              options={
                hasCrm
                  ? [
                      { value: 'spend', label: 'по расходу' },
                      { value: 'qual', label: 'по квалам' },
                      { value: 'cpql', label: 'по CPQL' },
                    ]
                  : [
                      { value: 'spend', label: 'по расходу' },
                      { value: 'leads', label: 'по лидам' },
                      { value: 'cpl', label: 'по CPL' },
                    ]
              }
            />
          }
        />

        {rows.length === 0 ? (
          <Empty>За период нет показов ни в одной стране.</Empty>
        ) : (
          <>
            <div className="-mx-1 overflow-x-auto">
              <table className={`tbl w-full ${hasCrm ? 'min-w-[760px]' : 'min-w-[620px]'} text-[13.5px]`}>
                <thead>
                  <tr>
                    <th className="py-[9px] pl-2 text-left">Страна</th>
                    <th className={th}>Расход</th>
                    {!hasCrm && (
                      <>
                        <th className={th}>Показы</th>
                        <th className={th}>Клики</th>
                        <th className={th}>CTR</th>
                      </>
                    )}
                    <th className={th}>Лиды</th>
                    <th className={hasCrm ? th : `${th} pr-2`}>CPL</th>
                    {hasCrm && (
                      <>
                        <th className={th}>Квалы</th>
                        {stageCols.map((c) => (
                          <th key={c.key} className={th} title={stageLabel(c.key)}>
                            {stageShort(c.key)}
                          </th>
                        ))}
                        <th className={th}>CPQL</th>
                        <th className={`${th} pr-2`}>% квала</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <Row key={r.country} r={r} maxSpend={maxSpend} stageCols={stageCols} td={td} hasCrm={hasCrm} />
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="py-2.5 pl-2 text-coal">Итого</td>
                    <td className={`${td} font-semibold text-coal`}>{money(totals.spend)}</td>
                    {!hasCrm && (
                      <>
                        <td className={`${td} text-stone`}>{int(totals.impressions)}</td>
                        <td className={`${td} text-stone`}>{int(totals.clicks)}</td>
                        <td className={`${td} text-stone`}>{totals.impressions ? pct((totals.clicks / totals.impressions) * 100, 2) : <Dash />}</td>
                      </>
                    )}
                    <td className={`${td} text-stone`}>{int(totals.leads)}</td>
                    <td className={`${td} ${hasCrm ? 'text-stone' : 'pr-2 font-semibold text-coal'}`}>
                      {totals.leads ? moneySmart(totals.spend / totals.leads) : <Dash />}
                    </td>
                    {hasCrm && (
                      <>
                        <td className={td} style={{ color: M.qual.ink }}>{int(totals.qual)}</td>
                        {stageCols.map((c) => (
                          <StageCell key={c.key} n={totals.stages.get(c.key) || 0} color={c.color} td={td} />
                        ))}
                        <td className={`${td} font-semibold text-coal`}>{totals.qual ? moneySmart(totals.spend / totals.qual) : <Dash />}</td>
                        <td className={`${td} pr-2 text-coal`}>
                          {totals.crm_leads ? pct((totals.qual / totals.crm_leads) * 100, 1) : <Dash />}
                        </td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>

            {sorted.length > SHOW && (
              <div>
                <Btn sm onClick={() => setAll(!all)}>
                  {all ? 'Свернуть' : `Показать все ${sorted.length}`}
                  <Icon name="chevd" size={13} className={all ? 'rotate-180' : ''} />
                </Btn>
              </div>
            )}

            {offGeo.length > 0 && (
              <div className="rounded-[11px] border border-hair bg-soft px-4 py-3">
                <p className="text-[12.5px] leading-relaxed text-stone">
                  Ещё {offGeo.length} {plural(offGeo.length, 'страна', 'страны', 'стран')} есть в CRM, но рекламу там не
                  показывали: человек кликнул из другой страны, а номер телефона остался домашним. Расход на них не
                  относится, поэтому CPQL не считаем.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
                  {offGeo
                    .slice()
                    .sort((a, b) => b.qual - a.qual || b.crm_leads - a.crm_leads)
                    .map((r) => (
                      <span key={r.country} className="rounded-[7px] border border-hair2 bg-card px-2 py-0.5 text-stone">
                        <span className="text-coal">{r.name}</span>{' '}
                        <span className="tabular">
                          {int(r.crm_leads)} {plural(r.crm_leads, 'лид', 'лида', 'лидов')}
                        </span>
                        {r.qual > 0 && (
                          <span className="tabular font-semibold text-coal">
                            {' '}
                            · {int(r.qual)} {plural(r.qual, 'квал', 'квала', 'квалов')}
                          </span>
                        )}
                        {stageCols.map((c) => {
                          const n = r.stages.get(c.key) || 0
                          return n > 0 ? (
                            <span key={c.key} className="tabular font-semibold text-coal">
                              {' '}
                              · {int(n)} {stageShort(c.key).toLowerCase()}
                            </span>
                          ) : null
                        })}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </Panel>
     </div>
    </div>
  )
}

function Lead({
  label,
  r,
  main,
  sub,
  icon,
  color,
  best = false,
}: {
  label: string
  r: GeoRow
  main: string
  sub: string
  icon: string
  color: string
  best?: boolean
}) {
  return (
    <div className="kpi-dots relative grid gap-0.5 overflow-hidden rounded-[14px] border border-hair bg-card px-[18px] py-3.5 shadow-[0_1px_2px_rgba(24,24,27,.04)]">
      <div className="relative z-[1] flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-[520] text-ink2">
          <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: color, color: iconOn(color) }}>
            <Icon name={icon} size={12} stroke={2.1} />
          </span>
          <span className="truncate">{label}</span>
        </span>
        {best && <Pill tone="good">лучший</Pill>}
      </div>
      <div className="relative z-[1] mt-2 flex items-baseline justify-between gap-3">
        <span className="fig truncate text-[22px] leading-tight text-coal">{r.name}</span>
        <span className="fig shrink-0 text-[22px] leading-tight text-coal">{main}</span>
      </div>
      {sub && <div className="tabular relative z-[1] text-[12.5px] text-stone">{sub}</div>}
    </div>
  )
}

function Row({
  r,
  maxSpend,
  stageCols,
  td,
  hasCrm,
}: {
  r: GeoRow
  maxSpend: number
  stageCols: StageCol[]
  td: string
  hasCrm: boolean
}) {
  const stageLines = stageCols
    .map((c) => {
      const n = r.stages.get(c.key) || 0
      return n ? `\n${stageLabel(c.key)}: ${int(n)} · ${moneySmart(r.spend / n)} за штуку` : ''
    })
    .join('')
  const title =
    `${r.name} · ${r.country}\n` +
    `Расход ${money(r.spend)} · показы ${int(r.impressions)} · клики ${int(r.clicks)}\n` +
    (hasCrm
      ? `Лиды Meta: ${int(r.leads)} · записано в CRM: ${int(r.crm_leads)}\n` + `Квалов: ${int(r.qual)}` + stageLines
      : `Лиды Meta: ${int(r.leads)}`)

  return (
    <tr title={title}>
      <td className="min-w-[170px] py-2 pl-2">
        <span className="block font-[560] text-coal">{r.name}</span>
        <span className="mt-1 block h-1 w-28 rounded-[2px] bg-soft2">
          <span className="block h-full rounded-[2px]" style={{ width: `${(r.spend / maxSpend) * 100}%`, background: tint(M.spend.c, 0.85) }} />
        </span>
      </td>
      <td className={`${td} font-semibold text-coal`}>{money(r.spend)}</td>
      {!hasCrm && (
        <>
          <td className={`${td} text-stone`}>{int(r.impressions)}</td>
          <td className={`${td} text-stone`}>{int(r.clicks)}</td>
          <td className={`${td} text-stone`}>{r.impressions ? pct((r.clicks / r.impressions) * 100, 2) : <Dash />}</td>
        </>
      )}
      <td className={`${td} text-coal`}>{int(r.leads)}</td>
      <td className={`${td} ${hasCrm ? 'text-stone' : 'pr-2 font-semibold text-coal'}`}>{r.cpl === null ? <Dash /> : moneySmart(r.cpl)}</td>
      {hasCrm && <CrmCells r={r} stageCols={stageCols} td={td} />}
    </tr>
  )
}

function CrmCells({ r, stageCols, td }: { r: GeoRow; stageCols: StageCol[]; td: string }) {
  return (
    <>
      <td className={`${td} font-semibold`} style={{ color: r.qual ? M.qual.ink : C.pebble }}>
        {int(r.qual)}
      </td>
      {stageCols.map((c) => (
        <StageCell key={c.key} n={r.stages.get(c.key) || 0} color={c.color} td={td} />
      ))}
      <td className={td}>
        {r.cpql === null ? (
          <Dash />
        ) : (
          <span className="rounded-[6px] px-2 py-0.5 font-semibold" style={{ background: M.cpql.soft, color: M.cpql.ink }}>{moneySmart(r.cpql)}</span>
        )}
      </td>
      <td className={`${td} pr-2 text-coal`}>{r.qual_rate === null || !r.qual ? <Dash /> : pct(r.qual_rate, 1)}</td>
    </>
  )
}

/** A stage count as a small disc in the stage's colour, so the funnel reads across the row. */
function StageCell({ n, color, td }: { n: number; color: string; td: string }) {
  return (
    <td className={td}>
      {n ? (
        <span
          className="inline-grid h-6 min-w-6 place-items-center rounded-[6px] px-1.5 text-[12px] font-semibold"
          style={{ background: color, color: inkOn(color) }}
        >
          {int(n)}
        </span>
      ) : (
        <span className="text-pebble">0</span>
      )}
    </td>
  )
}

