import { useEffect, useState } from 'react'
import { api, DerivTokenExpiredError } from '../lib/api'
import type { AdminUserRow, MarkupStatisticsData, MarkupStatisticsParams } from '../lib/api'

// Comissão apenas da app Master AI (o backend filtra por DERIV_APP_ID)
const KELVIN = 0.45
const EDSON = 0.55
const usd = (v: number) => `$${v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
  return { month: d.getMonth() + 1, year: d.getFullYear(), label: `${d.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')}/${String(d.getFullYear()).slice(2)}` }
})

const errText = (e: unknown) => e instanceof DerivTokenExpiredError
  ? 'O token de comissão expirou. Atualiza DERIV_MARKUP_TOKEN no servidor.'
  : e instanceof Error ? e.message : 'Falha ao carregar comissões'

export default function MasterCommission({ users, refresh }: { users: AdminUserRow[]; refresh: number }) {
  const [rows, setRows] = useState<(MarkupStatisticsData | null)[]>([])
  const [sel, setSel] = useState(11)
  const [range, setRange] = useState<MarkupStatisticsData | null>(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setRows([]); setError('')
    ;(async () => {
      const out: (MarkupStatisticsData | null)[] = []
      // um mês de cada vez, para não provocar "rate limit" na Deriv
      for (const { month, year } of MONTHS) {
        try { out.push(await api.getMarkupStatistics({ month, year })) }
        catch (e) {
          out.push(null)
          if (alive) setError(errText(e))
          if (e instanceof DerivTokenExpiredError) break
        }
        if (!alive) return
        setRows([...out])
      }
    })()
    return () => { alive = false }
  }, [refresh])

  const applyRange = async (p: MarkupStatisticsParams) => {
    setError('')
    try { setRange(await api.getMarkupStatistics(p)) } catch (e) { setError(errText(e)) }
  }

  const data = range ?? rows[sel]
  const total = data?.total_app_markup_usd
  const money = (share: number) => total === undefined ? '—' : usd(total * share)
  const signups = MONTHS.map((m) => users.filter((u) => {
    const d = new Date(u.createdAt)
    return d.getMonth() + 1 === m.month && d.getFullYear() === m.year
  }).length)
  const maxUsd = Math.max(1, ...rows.map((r) => r?.total_app_markup_usd ?? 0))
  const maxNew = Math.max(1, ...signups)

  return (
    <div className="mc">
      <div className="mc-bar">
        <select value={sel} onChange={(e) => { setSel(Number(e.target.value)); setRange(null) }}>
          {MONTHS.map((m, i) => <option key={m.label} value={i}>{m.label}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        <button className="btn-ghost" disabled={!from || !to} onClick={() => applyRange({ dateFrom: from, dateTo: to })}>Ver intervalo</button>
      </div>
      {error && <p style={{ color: 'var(--red-hi)', fontSize: 13 }}>{error}</p>}

      <div className="mc-grid">
        <div className="card"><small>Comissão Master AI · {range ? 'intervalo' : MONTHS[sel].label}</small><strong>{money(1)}</strong></div>
        <div className="card"><small>Kelvin da Silva · 45%</small><strong>{money(KELVIN)}</strong></div>
        <div className="card"><small>Edson Pacheco · 55%</small><strong>{money(EDSON)}</strong></div>
      </div>
      <div className="mc-grid">
        <div className="card"><small>Volume</small><strong>{data ? usd(data.total_volume_usd) : '—'}</strong></div>
        <div className="card"><small>Contratos</small><strong>{data?.total_contract_count ?? '—'}</strong></div>
        <div className="card"><small>Clientes</small><strong>{data?.total_client_count ?? '—'}</strong></div>
      </div>

      <div className="card">
        <h3>Comissões por mês{rows.length < 12 && !error ? ' · a carregar…' : ''}</h3>
        <div className="mc-chart">
          {MONTHS.map((m, i) => {
            const v = rows[i]?.total_app_markup_usd ?? 0
            const h = (v / maxUsd) * 160
            return (
              <div className="mc-col" key={m.label} title={`${m.label}: ${usd(v)}`}>
                <i className="e" style={{ height: h * EDSON }} /><i className="k" style={{ height: h * KELVIN }} />
                <span>{m.label}</span>
              </div>
            )
          })}
        </div>
        <div className="mc-legend"><i className="k" /> Kelvin 45% <i className="e" /> Edson 55%</div>
      </div>

      <div className="card">
        <h3>Novos utilizadores por mês</h3>
        <div className="mc-chart">
          {MONTHS.map((m, i) => (
            <div className="mc-col" key={m.label} title={`${m.label}: ${signups[i]}`}>
              <span>{signups[i]}</span><i className="u" style={{ height: (signups[i] / maxNew) * 140 }} /><span>{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Estatísticas mensais</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="tabular">
            <thead><tr><th>Mês</th><th>Comissão</th><th>Kelvin</th><th>Edson</th><th>Volume</th><th>Contratos</th><th>Clientes</th><th>Novos</th></tr></thead>
            <tbody>
              {MONTHS.map((m, i) => {
                const r = rows[i]
                const v = r?.total_app_markup_usd
                return (
                  <tr key={m.label}>
                    <td>{m.label}</td>
                    <td>{v === undefined ? '—' : usd(v)}</td>
                    <td>{v === undefined ? '—' : usd(v * KELVIN)}</td>
                    <td>{v === undefined ? '—' : usd(v * EDSON)}</td>
                    <td>{r ? usd(r.total_volume_usd) : '—'}</td>
                    <td>{r?.total_contract_count ?? '—'}</td>
                    <td>{r?.total_client_count ?? '—'}</td>
                    <td>{signups[i]}</td>
                  </tr>
                )
              }).reverse()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
