import { IoClose } from '../components/icons'
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLoader } from '../context/LoaderContext'
import { api } from '../lib/api'
import type { AdminStats, AdminUserRow } from '../lib/api'
import type { AdminNotification } from '../lib/types'
import AdminCopyPanel from '../components/AdminCopyPanel'
import MasterCommission from '../components/MasterCommission'
import logo from '../logo.svg'
import '../styles/admin.css'

type Section = 'comissoes' | 'utilizadores' | 'copy' | 'avisos'
const SECTIONS: [Section, string][] = [['comissoes', 'Comissões'], ['utilizadores', 'Utilizadores'], ['copy', 'Copy Trade'], ['avisos', 'Notificações']]

type Tab = 'todos' | 'nao_verificados' | 'bloqueados' | 'online' | 'novos_hoje' | 'inativos'
function formatDate(ts: number | null): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('pt-PT', {
    day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

function IconUsers2() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}
function IconBellSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}
function IconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" /><path d="M14 11v6" />
      <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
    </svg>
  )
}

function StatCard({ label, value, color }: { label: string; value: number | string; color?: string }) {
  return (
    <div className="card" style={{ padding: '14px 16px', flex: '1 1 120px', minWidth: 120 }}>
      <p style={{ color: 'var(--text-faint)', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
        {label}
      </p>
      <p className="tabular" style={{ color: color || 'var(--white)', fontSize: 22, fontWeight: 700 }}>
        {value}
      </p>
    </div>
  )
}

export default function AdminPage() {
  const navigate = useNavigate()
  const { localUser } = useAuth()
  const { show, complete, hide } = useLoader()

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [tab, setTab] = useState<Tab>('todos')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null)

  // ── Gestão de notificações (broadcast) ──────────────────────
  const [notifList, setNotifList] = useState<AdminNotification[]>([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifTitle, setNotifTitle] = useState('')
  const [notifMessage, setNotifMessage] = useState('')
  const [notifSending, setNotifSending] = useState(false)
  const [notifError, setNotifError] = useState<string | null>(null)
  const [notifDeletingId, setNotifDeletingId] = useState<string | null>(null)

  const [section, setSection] = useState<Section>('comissoes')
  const [refresh, setRefresh] = useState(0)

  const isAdmin = localUser?.role === 'admin'

  useEffect(() => {
    if (!localUser) return // ainda a carregar sessão local
    if (!isAdmin) { navigate('/menu'); return }
    loadAll()
    loadNotifications()
  }, [localUser])

  const loadAll = async () => {
    show('A carregar painel...')
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminUsers(),
      ])
      setStats(statsRes.stats)
      setUsers(usersRes.users)
      complete('Pronto!')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao carregar dados')
      hide()
    } finally {
      setIsLoading(false)
    }
  }

  const loadNotifications = async () => {
    setNotifLoading(true)
    try {
      const res = await api.getAdminNotifications()
      setNotifList([...res.notifications].sort((a, b) => b.createdAt - a.createdAt))
    } catch (err) {
      // não bloqueia o resto do painel — só mostra o erro dentro do próprio card
      setNotifError(err instanceof Error ? err.message : 'Falha ao carregar notificações')
    } finally {
      setNotifLoading(false)
    }
  }

  const handleCreateNotification = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!notifTitle.trim() || !notifMessage.trim()) return
    setNotifSending(true)
    setNotifError(null)
    try {
      await api.createNotification({ title: notifTitle.trim(), message: notifMessage.trim() })
      setNotifTitle('')
      setNotifMessage('')
      await loadNotifications()
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Falha ao criar notificação')
    } finally {
      setNotifSending(false)
    }
  }

  const handleDeleteNotification = async (id: string) => {
    setNotifDeletingId(id)
    try {
      await api.deleteNotification(id)
      setNotifList((prev) => prev.filter((n) => n.id !== id))
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Falha ao apagar notificação')
    } finally {
      setNotifDeletingId(null)
    }
  }

  const handleToggleStatus = async (user: AdminUserRow) => {
    const nextStatus = user.status === 'active' ? 'blocked' : 'active'
    setBusyId(user.id)
    try {
      const { user: updated } = await api.setUserStatus(user.id, nextStatus)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
      if (selectedUser?.id === updated.id) setSelectedUser(updated)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Falha ao atualizar utilizador')
    } finally {
      setBusyId(null)
    }
  }

  const ONLINE_THRESHOLD_MS = 5 * 60 * 1000
  const now = Date.now()
  const startOfDay = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }, [])

  const filteredUsers = useMemo(() => {
    switch (tab) {
      case 'nao_verificados':
        return users.filter((u) => !u.emailVerified)
      case 'bloqueados':
        return users.filter((u) => u.status === 'blocked')
      case 'online':
        return users.filter((u) => u.lastActiveAt !== null && now - u.lastActiveAt <= ONLINE_THRESHOLD_MS)
      case 'novos_hoje':
        return users.filter((u) => u.createdAt >= startOfDay)
      case 'inativos':
        return users.filter((u) => {
          if (u.status === 'blocked') return false
          const ref = u.lastLoginAt ?? u.createdAt
          return now - ref > 30 * 24 * 60 * 60 * 1000
        })
      default:
        return users
    }
    // Ordenados por mais recentes primeiro (registo ou atividade)
  }, [users, tab, now, startOfDay])

  const sortedUsers = useMemo(
    () => [...filteredUsers].sort((a, b) => (b.lastActiveAt ?? b.createdAt) - (a.lastActiveAt ?? a.createdAt)),
    [filteredUsers],
  )

  const goBack = () => navigate('/menu')

  if (!localUser || (isLoading && !stats)) return null
  if (!isAdmin) return null

  const TABS: { key: Tab; label: string }[] = [
    { key: 'todos', label: 'Todos' },
    { key: 'online', label: 'Online agora' },
    { key: 'novos_hoje', label: 'Novos hoje' },
    { key: 'nao_verificados', label: 'Não verificados' },
    { key: 'inativos', label: 'Inativos' },
    { key: 'bloqueados', label: 'Bloqueados' },
  ]

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)' }}>
      <div style={{ position: 'sticky', top: 0, background: 'rgba(5,5,6,0.95)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--border)', zIndex: 10 }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={goBack} className="btn-ghost" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <img src={logo} width={32} height={32} alt="" />
          <h1 className="logo-text" style={{ fontSize: 18 }}>MASTER AI · ADMIN</h1>
          <button onClick={() => { loadAll(); setRefresh((n) => n + 1); loadNotifications() }} title="Atualizar" style={{ marginLeft: 'auto', color: 'var(--text-faint)', padding: 8 }}>
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 4v5h5" /><path d="M15 12V7h-5" />
              <path d="M13.51 5.87a6 6 0 0 0-10.16 2.14" /><path d="M2.49 10.13a6 6 0 0 0 10.16-2.14" />
            </svg>
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '16px 12px 40px' }}>
        {errorMsg && (
          <div className="card" style={{ padding: 14, marginBottom: 16, border: '1px solid rgba(233,32,63,0.3)', background: 'rgba(233,32,63,0.08)' }}>
            <p style={{ color: 'var(--red-hi)', fontSize: 13 }}>{errorMsg}</p>
          </div>
        )}

        <nav className="adm-nav">
          {SECTIONS.map(([k, label]) => (
            <button key={k} className={section === k ? 'on' : ''} onClick={() => setSection(k)}>{label}</button>
          ))}
        </nav>

        {section === 'comissoes' && <MasterCommission users={users} refresh={refresh} />}

        {/* Stats de utilizadores */}
        {section === 'utilizadores' && stats && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
            <StatCard label="Total registados" value={stats.total} />
            <StatCard label="Online agora" value={stats.onlineNow} color="var(--green)" />
            <StatCard label="Novos hoje" value={stats.newToday} color="var(--blue-hi)" />
            <StatCard label="Não verificados" value={stats.unverified} color="#f5a623" />
            <StatCard label="Inativos (30d+)" value={stats.inactive} color="var(--text-dim)" />
            <StatCard label="Bloqueados" value={stats.blocked} color="var(--red-hi)" />
            <StatCard label="Nunca entraram" value={stats.neverLoggedIn} />
          </div>
        )}

        {/* ═══════════════ Copy Trade (traders mestre) ═══════════════ */}
        {section === 'copy' && <AdminCopyPanel />}

        {/* ═══════════════ Notificações (broadcast) ═══════════════ */}
        {section === 'avisos' && (
        <div className="card" style={{ padding: 0, marginBottom: 20, overflow: 'hidden' }}>
          <div style={{ padding: '16px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'flex', color: 'var(--text-dim)' }}><IconBellSmall /></span>
            <div>
              <p style={{ color: 'var(--white)', fontWeight: 700, fontSize: 15 }}>Notificações</p>
              <p style={{ color: 'var(--text-faint)', fontSize: 12, marginTop: 2 }}>Enviadas para todos os utilizadores, visíveis no sino sobre o botão MENU</p>
            </div>
          </div>

          <form onSubmit={handleCreateNotification} style={{ padding: 18, borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              placeholder="Título"
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              maxLength={80}
              className="btn-ghost"
              style={{ padding: '10px 12px', fontSize: 13.5, width: '100%' }}
            />
            <textarea
              placeholder="Mensagem"
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              maxLength={400}
              rows={3}
              className="btn-ghost"
              style={{ padding: '10px 12px', fontSize: 13.5, width: '100%', resize: 'vertical', fontFamily: 'inherit' }}
            />
            {notifError && <p style={{ color: 'var(--red-hi)', fontSize: 12 }}>{notifError}</p>}
            <button
              type="submit"
              disabled={notifSending || !notifTitle.trim() || !notifMessage.trim()}
              className="btn-primary"
              style={{ padding: '10px 20px', fontSize: 13, fontWeight: 600, alignSelf: 'flex-end', opacity: notifSending ? 0.6 : 1 }}
            >
              {notifSending ? 'A enviar…' : 'Enviar notificação'}
            </button>
          </form>

          <div>
            {notifLoading && notifList.length === 0 ? (
              <p style={{ padding: '20px 18px', color: 'var(--text-faint)', fontSize: 12.5 }}>A carregar…</p>
            ) : notifList.length === 0 ? (
              <p style={{ padding: '20px 18px', color: 'var(--text-faint)', fontSize: 12.5 }}>Nenhuma notificação enviada ainda.</p>
            ) : (
              notifList.map((n, idx) => (
                <div key={n.id} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 18px',
                  borderBottom: idx < notifList.length - 1 ? '1px solid var(--border)' : 'none',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--white)', fontSize: 13.5, fontWeight: 600, marginBottom: 2 }}>{n.title}</p>
                    <p style={{ color: 'var(--text-dim)', fontSize: 12.5, lineHeight: 1.4, marginBottom: 4 }}>{n.message}</p>
                    <p style={{ color: 'var(--text-faint)', fontSize: 11 }}>{formatDate(n.createdAt)}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteNotification(n.id)}
                    disabled={notifDeletingId === n.id}
                    aria-label="Apagar notificação"
                    style={{
                      flexShrink: 0, padding: 8, borderRadius: 8, color: 'var(--red-hi)',
                      opacity: notifDeletingId === n.id ? 0.5 : 1,
                    }}
                  >
                    <IconTrash />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
        )}

        {section === 'utilizadores' && (<>
        {/* Tabs de utilizadores */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ display: 'flex', color: 'var(--text-faint)' }}><IconUsers2 /></span>
          <p style={{ color: 'var(--text-dim)', fontSize: 13, fontWeight: 600 }}>Utilizadores</p>
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 16, paddingBottom: 4 }}>
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                padding: '8px 14px', borderRadius: 20, fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap',
                border: `1px solid ${tab === t.key ? 'var(--blue)' : 'var(--border)'}`,
                background: tab === t.key ? 'rgba(217,174,76,0.12)' : 'transparent',
                color: tab === t.key ? 'var(--blue-hi)' : 'var(--text-dim)',
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Lista de utilizadores */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {sortedUsers.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center' }}>
              <p style={{ color: 'var(--text-faint)', fontSize: 13 }}>Nenhum utilizador nesta categoria.</p>
            </div>
          ) : (
            sortedUsers.map((u, idx) => {
              const isOnline = u.lastActiveAt !== null && now - u.lastActiveAt <= ONLINE_THRESHOLD_MS
              return (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '14px 16px', background: 'transparent', border: 'none',
                    borderBottom: idx < sortedUsers.length - 1 ? '1px solid var(--border)' : 'none',
                    display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer',
                  }}
                >
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: isOnline ? 'var(--green)' : 'var(--border-hi)',
                  }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <p style={{ color: 'var(--white)', fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {u.fullName || '(sem nome)'}
                      </p>
                      {u.role === 'admin' && (
                        <span style={{ padding: '1px 7px', background: 'rgba(245,166,35,0.15)', color: '#f5a623', fontSize: 9.5, fontWeight: 700, borderRadius: 20 }}>ADMIN</span>
                      )}
                      {u.status === 'blocked' && (
                        <span style={{ padding: '1px 7px', background: 'rgba(233,32,63,0.15)', color: 'var(--red-hi)', fontSize: 9.5, fontWeight: 700, borderRadius: 20 }}>BLOQUEADO</span>
                      )}
                      {!u.emailVerified && (
                        <span style={{ padding: '1px 7px', background: 'rgba(245,166,35,0.1)', color: '#f5a623', fontSize: 9.5, fontWeight: 700, borderRadius: 20 }}>NÃO VERIFICADO</span>
                      )}
                    </div>
                    <p style={{ color: 'var(--text-faint)', fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.email} · {u.whatsapp}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ color: 'var(--text-faint)', fontSize: 11 }}>Registado</p>
                    <p style={{ color: 'var(--text-dim)', fontSize: 11.5 }}>{formatDate(u.createdAt)}</p>
                  </div>
                </button>
              )
            })
          )}
        </div>
        </>)}
      </div>

      {/* Modal de detalhes / ações do utilizador */}
      {selectedUser && (
        <>
          <div onClick={() => setSelectedUser(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', zIndex: 640 }} />
          <div style={{ position: 'fixed', inset: '16px 16px auto', top: 16, zIndex: 650, maxWidth: 460, margin: '0 auto' }}>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <p style={{ color: 'var(--white)', fontWeight: 700, fontSize: 15 }}>Detalhes do utilizador</p>
                <button onClick={() => setSelectedUser(null)} className="btn-ghost" style={{ width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IoClose /></button>
              </div>

              <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  ['Nome', selectedUser.fullName || '—'],
                  ['Email', selectedUser.email],
                  ['WhatsApp', selectedUser.whatsapp || '—'],
                  ['Role', selectedUser.role === 'admin' ? 'Administrador' : 'Utilizador'],
                  ['Estado', selectedUser.status === 'active' ? 'Ativo' : 'Bloqueado'],
                  ['Email verificado', selectedUser.emailVerified ? 'Sim' : 'Não'],
                  ['Registado em', formatDate(selectedUser.createdAt)],
                  ['Último login', formatDate(selectedUser.lastLoginAt)],
                  ['Última atividade', formatDate(selectedUser.lastActiveAt)],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ color: 'var(--text-faint)', fontSize: 12.5 }}>{label}</span>
                    <span style={{ color: 'var(--white)', fontSize: 12.5, fontWeight: 500, textAlign: 'right' }}>{value}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 12, padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
                <button onClick={() => setSelectedUser(null)} className="btn-ghost" style={{ padding: '10px 20px', fontSize: 14, fontWeight: 500 }}>
                  Fechar
                </button>
                <button
                  onClick={() => handleToggleStatus(selectedUser)}
                  disabled={busyId === selectedUser.id || selectedUser.role === 'admin'}
                  title={selectedUser.role === 'admin' ? 'Não é possível bloquear um administrador' : undefined}
                  style={{
                    flex: 1, padding: '10px 0', fontSize: 14, fontWeight: 600, borderRadius: 10, border: 'none',
                    cursor: selectedUser.role === 'admin' ? 'not-allowed' : 'pointer',
                    opacity: selectedUser.role === 'admin' ? 0.4 : 1,
                    background: selectedUser.status === 'active' ? 'rgba(233,32,63,0.15)' : 'rgba(24,201,122,0.15)',
                    color: selectedUser.status === 'active' ? 'var(--red-hi)' : 'var(--green)',
                  }}
                >
                  {busyId === selectedUser.id
                    ? 'A atualizar...'
                    : selectedUser.status === 'active' ? 'Bloquear utilizador' : 'Reativar utilizador'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
