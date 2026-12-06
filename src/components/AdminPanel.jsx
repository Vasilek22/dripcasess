import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'

const SRC = {
  profiles: ['profiles', 'updated_at'], cases: ['cases', 'created_at'], items: ['case_items', 'created_at'],
  inventory: ['inventory', 'created_at'], activity: ['activity_log', 'created_at'],
  products: ['supplier_products', 'created_at'], orders: ['supplier_orders', 'created_at'],
  shipments: ['supplier_shipments', 'created_at'], methods: ['supplier_delivery_methods', 'created_at'],
  returns: ['supplier_returns', 'created_at'], tx: ['supplier_transactions', 'created_at'],
  notes: ['supplier_notifications', 'created_at'], tickets: ['supplier_tickets', 'created_at'],
}
const RAR = { legendary: ['Легендарный', '#fbbf24'], epic: ['Эпический', '#a855f7'], rare: ['Редкий', '#3b82f6'], common: ['Обычный', '#a1a1aa'] }
const RAR_OPT = Object.entries(RAR).map(([k, v]) => [k, v[0]])
const ROLE = { user: 'Пользователь', supplier: 'Поставщик', admin: 'Администратор' }
const PST = { pending: 'На проверке', approved: 'Одобрен', rejected: 'Отклонён', hidden: 'Скрыт' }
const VER = { pending: 'На проверке', approved: 'Одобрен', rejected: 'Отклонён' }
const ORD = { new: 'Новый', accepted: 'Принят', ready: 'Подготовлен', shipped: 'В пути', delivered: 'Доставлен', rejected: 'Отклонён', cancelled: 'Отменён' }
const RET = { new: 'Новый', accepted: 'Принят', rejected: 'Отклонён', received: 'Получен', dispute: 'Спор' }
const TXS = { pending: 'Ожидает', available: 'Доступно', paid: 'Выплачено' }
const SHIP = ['Ожидает отправки', 'Собирается', 'Передан перевозчику', 'В пути', 'Прибыл в пункт выдачи', 'Ожидает получения', 'Доставлен', 'Неудачная доставка', 'Возврат отправителю']
const OK = ['approved', 'delivered', 'paid', 'available', 'accepted', 'received', 'shipped', 'ready', 'closed']
const BAD = ['rejected', 'cancelled', 'dispute']

const rub = n => Number(n || 0).toLocaleString('ru-RU') + ' ₽'
const dt = d => d ? new Date(d).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—'
const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0)
const sid = id => id ? String(id).slice(0, 8) : '—'
const lvl = xp => { let l = 1;[0, 1000, 5000, 15000, 30000, 50000].forEach((v, i) => { if (xp >= v) l = i + 1 }); return l }
const csv = (name, rows) => {
  if (!rows.length) return
  const k = Object.keys(rows[0]).filter(x => typeof rows[0][x] !== 'object')
  const body = [k.join(';'), ...rows.map(r => k.map(x => String(r[x] ?? '').replace(/[;\n]/g, ' ')).join(';'))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/csv' }))
  a.download = name + '.csv'; a.click()
}

const Chip = ({ s, map }) => <span className={'chip ' + (OK.includes(s) ? 'ok' : BAD.includes(s) ? 'bad' : 'warn')}>{(map && map[s]) || s || '—'}</span>
const Stat = ({ l, v, hot }) => <div className="card stat"><span className="muted">{l}</span><b className={hot ? 'glow' : ''}>{v}</b></div>
const Bars = ({ data }) => {
  const max = Math.max(1, ...data.map(d => d[1]))
  return data.length ? data.map(([l, v, c]) => <div key={l} className="bar"><span>{l}</span><i style={{ width: (100 * v / max) + '%', background: c }} /><b>{v}</b></div>) : <p className="muted">Данных пока нет</p>
}
const Table = ({ cols, rows, empty = 'Пока пусто' }) => rows.length ? (
  <div className="scroll"><table>
    <thead><tr>{cols.map((c, i) => <th key={i}>{c[0]}</th>)}</tr></thead>
    <tbody>{rows.map((r, n) => <tr key={r.id ?? r.key ?? n}>{cols.map((c, i) => <td key={i}>{c[1](r)}</td>)}</tr>)}</tbody>
  </table></div>
) : <p className="muted">{empty}</p>

const Modal = ({ title, onClose, children, wide }) => (
  <div className="modal" onClick={onClose}>
    <div className="card" style={wide ? { width: 'min(980px,100%)' } : null} onClick={e => e.stopPropagation()}>
      <div className="row"><h2>{title}</h2><button className="btn sm ghost" onClick={onClose}>✕</button></div>
      {children}
    </div>
  </div>
)

const opt = o => Array.isArray(o) ? o : [o, o]
function Form({ title, fields, init, onSave, onClose, inline, label = 'Сохранить' }) {
  const [v, setV] = useState(init || {})
  const [busy, setBusy] = useState(false)
  const set = (k, x) => setV(p => ({ ...p, [k]: x }))
  const body = (
    <>
      <div className="grid">
        {fields.map(f => (
          <label key={f.k} className={f.w ? 'full' : ''}>{f.l}
            {f.t === 'select' ? <select value={v[f.k] ?? ''} onChange={e => set(f.k, e.target.value)}>{f.o.map(o => <option key={opt(o)[0]} value={opt(o)[0]}>{opt(o)[1]}</option>)}</select>
              : f.t === 'area' ? <textarea rows={3} value={v[f.k] ?? ''} onChange={e => set(f.k, e.target.value)} />
                : f.t === 'file' ? <input type="file" accept="image/*" onChange={e => set(f.k, e.target.files?.[0] || null)} />
                  : <input type={f.t || 'text'} min={f.t === 'number' ? 0 : undefined} value={v[f.k] ?? ''} onChange={e => set(f.k, e.target.value)} />}
          </label>
        ))}
      </div>
      <div className="row end">
        {onClose && <button className="btn ghost" onClick={onClose}>Отмена</button>}
        <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await onSave(v, () => setV(init || {})); setBusy(false) }}>{label}</button>
      </div>
    </>
  )
  return inline ? <div className="card">{title && <h2>{title}</h2>}{body}</div> : <Modal title={title} onClose={onClose}>{body}</Modal>
}

const KV = ({ row }) => (
  <div className="kv">{Object.entries(row).map(([k, v]) => (
    <div key={k}><span className="muted">{k}</span>
      {Array.isArray(v) && v.length && String(v[0]).startsWith('http') ? <div className="imgs">{v.map(u => <img key={u} src={u} alt="" />)}</div>
        : typeof v === 'string' && /^https?:\/\/.+\.(png|jpe?g|webp|gif|svg)/i.test(v) ? <img className="thumb big" src={v} alt="" />
          : <b>{v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}</b>} 
    </div>))}
  </div>
)

const MENU = [['dash', 'Обзор'], ['users', 'Пользователи'], ['suppliers', 'Заявки поставщиков'], ['products', 'Модерация товаров'], ['orders', 'Заказы'], ['ship', 'Доставки'],
  ['returns', 'Возвраты и споры'], ['money', 'Финансы'], ['cases', 'Кейсы'], ['inv', 'Инвентари'], ['log', 'Журнал активности'], ['tickets', 'Обращения'], ['notes', 'Уведомления']]

export default function AdminPanel({ profile }) {
  const isAdmin = profile?.role === 'admin'
  const [tab, setTab] = useState('dash')
  const [D, setD] = useState(null)
  const [errs, setErrs] = useState([])
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [f, setF] = useState({ q: '', role: '', st: '', rar: '' })
  const setFilter = p => setF(x => ({ ...x, ...p }))

  const load = useCallback(async () => {
    const keys = Object.keys(SRC), bad = []
    const res = await Promise.all(keys.map(async k => {
      const [t, o] = SRC[k]
      let r = await supabase.from(t).select('*').order(o, { ascending: false }).limit(5000)
      if (r.error) r = await supabase.from(t).select('*').limit(5000)
      if (r.error) bad.push(t + ': ' + r.error.message)
      return r.data || []
    }))
    setErrs(bad)
    setD(Object.fromEntries(keys.map((k, i) => [k, res[i]])))
  }, [])
  useEffect(() => { if (isAdmin) load() }, [isAdmin, load])

  if (!isAdmin) return <p style={{ textAlign: 'center', marginTop: 50, color: '#f87171' }}>Доступ запрещён. Вы не администратор.</p>
  if (!D) return <p style={{ textAlign: 'center', marginTop: 50, color: '#a1a1aa' }}>Загрузка данных…</p>

  const go = k => { setTab(k); setF({ q: '', role: '', st: k === 'suppliers' ? 'pending' : '', rar: '' }) }
  const ok = m => { setToast(m); setTimeout(() => setToast(''), 2500) }
  const run = async (p, m = 'Сохранено') => {
    const { error } = await p
    if (error) { alert('Ошибка: ' + error.message); return false }
    ok(m); await load(); return true
  }
  const safe = async fn => { try { return await fn() } catch (e) { alert('Ошибка: ' + e.message); return false } }
  const upd = (k, id, patch, m) => run(supabase.from(SRC[k][0]).update(patch).eq('id', id), m)
  const updIn = (k, ids, patch) => run(supabase.from(SRC[k][0]).update(patch).in('id', ids))
  const ins = (k, rows, m) => run(supabase.from(SRC[k][0]).insert(rows), m)
  const del = async (k, id) => { if (window.confirm('Удалить безвозвратно?')) await run(supabase.from(SRC[k][0]).delete().eq('id', id), 'Удалено') }
  
  const upload = async file => {
    if (!file) return null
    if (!file.type.startsWith('image/')) throw new Error('Можно загружать только изображения')
    if (file.size > 5 * 1024 * 1024) throw new Error('Размер файла не больше 5 МБ')
    const name = `adm_${Date.now()}_${Math.random().toString(36).slice(2)}.${(file.name.split('.').pop() || 'png').toLowerCase()}`
    const { data, error } = await supabase.storage.from('cases-images').upload(name, file, { contentType: file.type })
    if (error) throw error
    return supabase.storage.from('cases-images').getPublicUrl(data.path).data.publicUrl
  }

  const U = Object.fromEntries(D.profiles.map(p => [p.id, p]))
  const who = id => U[id] ? (U[id].shop_name || U[id].contact_name || '#' + sid(id)) : id ? '#' + sid(id) : '—'
  const groups = Object.values(D.orders.reduce((a, o) => {
    const key = `${o.recipient}_${o.phone}_${o.created_at}`
    if (!a[key]) a[key] = { ...o, key, ids: [], items: [], total: 0 }
    a[key].items.push(o); a[key].ids.push(o.id); a[key].total += Number(o.price) * Number(o.qty || 1)
    return a
  }, {})).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  
  const stock = p => sum(Object.values(p.sizes || {}), x => x)
  const apps = D.profiles.filter(u => u.role === 'supplier' || (u.shop_name && String(u.shop_name).trim()))
  const ver = u => u.verification_status || 'pending'
  const has = (s, q) => String(s ?? '').toLowerCase().includes(q.toLowerCase())
  const view = (title, row) => setModal({ view: { title, row } })
  const ST = ({ value, map, onChange }) => <select value={value || ''} onChange={e => onChange(e.target.value)}>{!map[value] && <option value={value || ''}>{value || '—'}</option>}{Object.entries(map).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  
  const Filters = ({ opts, all = true }) => (
    <div className="row">{[...(all ? [['', 'Все']] : []), ...opts].map(([k, l]) => <button key={k} className={'btn sm ' + (f.st === k ? '' : 'ghost')} onClick={() => setFilter({ st: k })}>{l}</button>)}</div>
  )
  const Search = ({ ph }) => <input className="search" placeholder={ph} value={f.q} onChange={e => setFilter({ q: e.target.value })} />

  const setVerif = async (u, status) => {
    let reason = ''
    if (status === 'rejected') { reason = window.prompt('Причина отклонения (необязательно):', ''); if (reason === null) return }
    const patch = { verification_status: status, ...(status === 'approved' ? { role: 'supplier' } : {}) }
    if (!(await upd('profiles', u.id, patch))) return
    const text = status === 'approved' ? '🎉 Ваш магазин одобрен. Теперь вы можете добавлять товары и принимать заказы.'
      : status === 'rejected' ? 'Ваша заявка на регистрацию магазина отклонена.' + (reason ? ' Причина: ' + reason : '') : 'Ваша заявка возвращена на проверку.'
    await supabase.from('supplier_notifications').insert({ supplier_id: u.id, text, read: false })
    load()
  }

  const editUser = u => setModal({ form: {
    title: 'Редактировать: ' + who(u.id), init: { ...u, role: u.role || 'user' },
    fields: [{ k: 'role', l: 'Роль', t: 'select', o: Object.entries(ROLE) }, { k: 'balance', l: 'Баланс, ₽', t: 'number' }, { k: 'bonus_balance', l: 'Бонусный баланс', t: 'number' },
      { k: 'blocked_balance', l: 'Заблокировано', t: 'number' }, { k: 'xp', l: 'Опыт (XP)', t: 'number' }, { k: 'total_cases_opened', l: 'Открыто кейсов', t: 'number' }],
    onSave: async v => {
      const n = k => Number(v[k]) || 0
      const patch = { role: v.role, balance: n('balance'), bonus_balance: n('bonus_balance'), blocked_balance: n('blocked_balance'), xp: n('xp'), total_cases_opened: n('total_cases_opened') }
      patch.level = lvl(patch.xp)
      if (await upd('profiles', u.id, patch)) {
        if (patch.balance !== Number(u.balance || 0)) await supabase.from('activity_log').insert([{ user_id: u.id, title: 'Баланс изменён администратором', description: `${rub(u.balance)} → ${rub(patch.balance)}`, icon: '🛠️', color: '#f59e0b' }])
        setModal(null)
      }
    },
  } })

  const caseFields = [{ k: 'title', l: 'Название', w: 1 }, { k: 'description', l: 'Описание', t: 'area', w: 1 }, { k: 'price', l: 'Цена кейса, ₽', t: 'number' }, { k: 'file', l: 'Обложка', t: 'file' }]
  const saveCase = (c) => async (v, reset) => {
    if (!v.title?.trim()) return alert('Введите название кейса')
    const done = await safe(async () => {
      const url = v.file ? await upload(v.file) : c?.image_url || null
      const row = { title: v.title.trim(), description: v.description || '', price: Number(v.price) || 0, image_url: url }
      return c ? await upd('cases', c.id, row) : await ins('cases', [row], 'Кейс создан')
    })
    if (done) { setModal(null); reset && reset() }
  }
  
  const addItem = async (caseId, row) => { await ins('items', [{ case_id: caseId, ...row }], 'Предмет добавлен') }
  
  const SupplierAdd = ({ caseId }) => {
    const [pid, setPid] = useState(''), [r, setR] = useState('common'), [chance, setChance] = useState(0)
    const good = D.products.filter(p => p.status === 'approved')
    return (
      <div className="row">
        <select value={pid} onChange={e => setPid(e.target.value)} style={{ flex: 2 }}><option value="">Товар поставщика…</option>{good.map(p => <option key={p.id} value={p.id}>{p.name} — {rub(p.price)}</option>)}</select>
        <select value={r} onChange={e => setR(e.target.value)} style={{ flex: 1 }}>{RAR_OPT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input type="number" placeholder="Шанс %" value={chance} onChange={e => setChance(e.target.value)} style={{ width: 80 }} />
        <button className="btn sm" disabled={!pid} onClick={() => { const p = good.find(x => String(x.id) === pid); if (!p?.images?.[0]) return alert('У товара нет изображения'); addItem(caseId, { name: p.name, price: Number(p.price), image_url: p.images[0], rarity: r, chance: Number(chance) }); setPid(''); setChance(0) }}>Добавить</button>
      </div>
    )
  }

  const delCase = async c => {
    if (!window.confirm(`Удалить кейс «${c.title}» вместе с предметами?`)) return
    if (await run(supabase.from('case_items').delete().eq('case_id', c.id), 'Предметы удалены')) await run(supabase.from('cases').delete().eq('id', c.id), 'Кейс удалён')
  }

  const views = {
    dash: () => {
      const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d })
      const act = days.map(d => [d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }), D.activity.filter(a => new Date(a.created_at).toDateString() === d.toDateString()).length])
      return <>
        <div className="stats">
          <Stat l="Пользователей" v={D.profiles.length} hot /><Stat l="Поставщиков" v={apps.length} /><Stat l="Баланс пользователей" v={rub(sum(D.profiles, u => u.balance))} hot />
          <Stat l="Открыто кейсов" v={sum(D.profiles, u => u.total_cases_opened)} /><Stat l="Кейсов в каталоге" v={D.cases.length} /><Stat l="Вещей в инвентарях" v={D.inventory.length} />
          <Stat l="Стоимость инвентарей" v={rub(sum(D.inventory, i => i.price))} /><Stat l="Заказов" v={groups.length} /><Stat l="Сумма заказов" v={rub(sum(groups, g => g.total))} hot />
          <Stat l="Заявки поставщиков" v={apps.filter(u => ver(u) === 'pending').length} /><Stat l="Товары на модерации" v={D.products.filter(p => p.status === 'pending').length} />
          <Stat l="Открытые возвраты" v={D.returns.filter(r => ['new', 'dispute'].includes(r.status)).length} /><Stat l="Обращения" v={D.tickets.filter(t => t.status === 'open').length} />
          <Stat l="Комиссия платформы" v={rub(sum(D.tx, t => t.commission))} />
        </div>
        <div className="two">
          <div className="card"><h2>Заказы по статусам</h2><Bars data={Object.entries(ORD).map(([k, l]) => [l, groups.filter(g => g.status === k).length])} /></div>
          <div className="card"><h2>Редкость вещей в инвентарях</h2><Bars data={Object.entries(RAR).map(([k, [l, c]]) => [l, D.inventory.filter(i => (i.rarity || 'common') === k).length, c])} /></div>
          <div className="card"><h2>Активность за 7 дней</h2><Bars data={act} /></div>
          <div className="card"><h2>Последние события</h2>
            {D.activity.slice(0, 7).map(a => <p key={a.id} className="note"><span>{a.icon} {who(a.user_id)} · {a.title}</span><span className="muted">{dt(a.created_at)}</span></p>)}
            {!D.activity.length && <p className="muted">Событий пока нет</p>}</div>
        </div>
      </>
    },

    users: () => {
      const rows = D.profiles.filter(u => (!f.role || (u.role || 'user') === f.role) && has([u.id, u.shop_name, u.contact_name, u.phone].join(' '), f.q))
      const count = id => D.inventory.filter(i => i.user_id === id).length
      return <div className="card">
        <div className="row"><Search ph="Поиск по ID, имени, телефону" />
          <select className="sel" value={f.role} onChange={e => setFilter({ role: e.target.value })}><option value="">Все роли</option>{Object.entries(ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button className="btn ghost" onClick={() => csv('users', rows)}>Выгрузить CSV</button></div>
        <Table rows={rows} cols={[
          ['ID', u => <span className="mono">{sid(u.id)}</span>], ['Имя', u => who(u.id)], ['Роль', u => <Chip s={u.role === 'admin' ? 'rejected' : u.role === 'supplier' ? 'approved' : 'pending'} map={{ rejected: ROLE.admin, approved: ROLE.supplier, pending: ROLE.user }} />],
          ['Баланс', u => <b>{rub(u.balance)}</b>], ['Бонус / блок', u => <span className="muted">{rub(u.bonus_balance)} / {rub(u.blocked_balance)}</span>],
          ['Уровень', u => <>{u.level || lvl(u.xp || 0)} <span className="muted">· {u.xp || 0} XP</span></>], ['Кейсов', u => u.total_cases_opened || 0], ['Вещей', u => count(u.id)],
          ['', u => <div className="row"><button className="btn sm ghost" onClick={() => setModal({ user: u.id })}>Досье</button><button className="btn sm" onClick={() => editUser(u)}>Изменить</button></div>],
        ]} /></div>
    },

    suppliers: () => {
      const cnt = s => apps.filter(u => s === 'all' || ver(u) === s).length
      const rows = apps.filter(u => (f.st === 'all' || ver(u) === f.st) && has([u.shop_name, u.contact_name, u.phone].join(' '), f.q))
      return <div className="card"><div className="row"><Search ph="Поиск по магазину, контакту, телефону" /></div>
        <Filters all={false} opts={[['pending', `На проверке (${cnt('pending')})`], ['approved', `Одобрены (${cnt('approved')})`], ['rejected', `Отклонены (${cnt('rejected')})`], ['all', `Все (${cnt('all')})`]]} />
        {!rows.length ? <p className="muted">В этой категории заявок нет</p> : rows.map(u => (
          <div key={u.id} className="sub">
            <div className="row"><div style={{ flex: 1 }}><b style={{ fontSize: 17 }}>{u.shop_name || '(без названия)'}</b> <Chip s={ver(u)} map={VER} />
              <div className="muted">ID {sid(u.id)} · обновлено {dt(u.updated_at)} · товаров: {D.products.filter(p => p.supplier_id === u.id).length}</div></div>
              {ver(u) !== 'approved' && <button className="btn sm ok" onClick={() => setVerif(u, 'approved')}>Одобрить</button>}
              {ver(u) !== 'rejected' && <button className="btn sm danger" onClick={() => setVerif(u, 'rejected')}>Отклонить</button>}
              {ver(u) !== 'pending' && <button className="btn sm ghost" onClick={() => setVerif(u, 'pending')}>На проверку</button>}</div>
            <div className="kv"><div><span className="muted">Контакт</span><b>{u.contact_name || '—'}</b></div><div><span className="muted">Телефон</span><b>{u.phone || '—'}</b></div>
              <div><span className="muted">Склад</span><b>{u.warehouse_address || '—'}</b></div><div><span className="muted">Описание</span><b>{u.shop_description || '—'}</b></div>
              <div><span className="muted">Юр. и платёжные данные</span><b style={{ whiteSpace: 'pre-wrap' }}>{u.legal_info || '—'}</b></div></div>
          </div>))}</div>
    },

    products: () => {
      const rows = D.products.filter(p => (!f.st || p.status === f.st) && has([p.name, p.brand, p.sku, who(p.supplier_id)].join(' '), f.q))
      return <div className="card"><div className="row"><Search ph="Поиск по названию, бренду, артикулу, магазину" /></div>
        <Filters opts={Object.entries(PST)} />
        <Table rows={rows} cols={[
          ['Фото', p => p.images?.[0] ? <img className="thumb" src={p.images[0]} alt="" /> : '—'], ['Товар', p => <>{p.name}<br /><span className="muted">{p.brand || 'Без бренда'} · {p.sku || '—'}</span></>],
          ['Поставщик', p => who(p.supplier_id)], ['Цена', p => <>{rub(p.price)}<br /><span className="muted">РРЦ {rub(p.retail_price)}</span></>], ['Остаток', stock],
          ['Статус', p => <Chip s={p.status} map={PST} />],
          ['', p => <div className="row"><button className="btn sm ghost" onClick={() => view(p.name, p)}>Подробнее</button>
            {p.status !== 'approved' && <button className="btn sm ok" onClick={() => upd('products', p.id, { status: 'approved' })}>Одобрить</button>}
            {p.status !== 'rejected' && <button className="btn sm danger" onClick={() => upd('products', p.id, { status: 'rejected' })}>Отклонить</button>}
            {p.status !== 'hidden' && <button className="btn sm ghost" onClick={() => upd('products', p.id, { status: 'hidden' })}>Скрыть</button>}
            <button className="btn sm danger" onClick={() => del('products', p.id)}>Удалить</button></div>],
        ]} /></div>
    },

    orders: () => {
      const rows = groups.filter(g => (!f.st || g.status === f.st) && has([g.recipient, g.phone, g.address, g.items.map(i => i.product_name).join(' '), who(g.user_id)].join(' '), f.q))
      const setSt = (g, status) => {
        let reason = null
        if (['rejected', 'cancelled'].includes(status)) { reason = window.prompt('Причина отклонения / отмены:'); if (reason === null) return }
        updIn('orders', g.ids, { status, ...(reason ? { reason } : {}) })
      }
      return <div className="card"><div className="row"><Search ph="Поиск по получателю, телефону, адресу, товару" />
        <button className="btn ghost" onClick={() => csv('orders', D.orders)}>Выгрузить CSV</button></div>
        <Filters opts={Object.entries(ORD)} />
        <Table rows={rows} cols={[
          ['№ / дата', g => <>{sid(g.ids[0])}<br /><span className="muted">{dt(g.created_at)}</span></>], ['Покупатель', g => who(g.user_id)], ['Поставщик', g => who(g.supplier_id)],
          ['Товары', g => g.items.map(i => <div key={i.id} className="line">{i.product_image && <img className="thumb sm" src={i.product_image} alt="" />}{i.product_name} <span className="muted">× {i.qty}</span></div>)],
          ['Получатель', g => <>{g.recipient}<br /><span className="muted">{g.address}<br />{g.phone}</span></>], ['Сумма', g => rub(g.total)],
          ['Статус', g => <ST value={g.status} map={ORD} onChange={s => setSt(g, s)} />],
          ['Трек', g => <button className="btn sm ghost" onClick={() => { const t = window.prompt('Трек-номер:', g.tracking || ''); if (t !== null) updIn('orders', g.ids, { tracking: t || null }) }}>{g.tracking || 'Указать'}</button>],
          ['', g => <button className="btn sm ghost" onClick={() => view('Заказ ' + sid(g.ids[0]), g.items[0])}>Данные</button>],
        ]} /></div>
    },

    ship: () => <>
      <div className="card"><h2>Отправления</h2><Table rows={D.shipments} cols={[
        ['Заказ', s => sid(s.order_id)], ['Поставщик', s => who(s.supplier_id)], ['Покупатель', s => who(s.user_id)], ['Служба', s => s.carrier || '—'], ['Трек', s => s.tracking || '—'],
        ['Дата отправки', s => s.ship_date ? new Date(s.ship_date).toLocaleDateString('ru-RU') : '—'],
        ['Статус', s => <select value={s.status || ''} onChange={e => upd('shipments', s.id, { status: e.target.value })}>{!SHIP.includes(s.status) && <option>{s.status}</option>}{SHIP.map(x => <option key={x}>{x}</option>)}</select>],
        ['', s => <button className="btn sm danger" onClick={() => del('shipments', s.id)}>Удалить</button>],
      ]} /></div>
      <div className="card"><h2>Способы доставки поставщиков</h2><Table rows={D.methods} cols={[
        ['Поставщик', m => who(m.supplier_id)], ['Служба', m => m.name], ['Тип', m => m.type], ['Регионы', m => m.regions], ['Цена', m => rub(m.price)], ['Сроки', m => m.days],
        ['', m => <button className="btn sm danger" onClick={() => del('methods', m.id)}>Удалить</button>],
      ]} /></div>
    </>,

    returns: () => <div className="card"><div className="row"><h2>Возвраты и споры</h2></div>
      <Filters opts={Object.entries(RET)} />
      <Table rows={D.returns.filter(r => !f.st || r.status === f.st)} cols={[
        ['Дата', r => dt(r.created_at)], ['Заказ', r => D.orders.find(o => o.id === r.order_id)?.product_name || sid(r.order_id)], ['Покупатель', r => who(r.user_id)], ['Поставщик', r => who(r.supplier_id)],
        ['Причина', r => r.reason], ['Фото', r => r.photo_url ? <a href={r.photo_url} target="_blank" rel="noreferrer">Открыть</a> : '—'],
        ['Статус', r => <ST value={r.status} map={RET} onChange={s => upd('returns', r.id, { status: s })} />],
        ['', r => <button className="btn sm ghost" onClick={() => view('Возврат ' + sid(r.id), r)}>Подробнее</button>],
      ]} /></div>,

    money: () => {
      const net = s => sum(D.tx.filter(t => t.type === 'sale' && t.status === s), t => t.amount - t.commission)
      return <>
        <div className="stats"><Stat l="Начислено (продажи)" v={rub(sum(D.tx.filter(t => t.type === 'sale'), t => t.amount))} hot /><Stat l="Комиссия платформы" v={rub(sum(D.tx, t => t.commission))} />
          <Stat l="Доступно к выплате" v={rub(net('available'))} /><Stat l="Ожидает" v={rub(net('pending'))} /><Stat l="Выплачено" v={rub(sum(D.tx.filter(t => t.type === 'payout' && t.status === 'paid'), t => t.amount))} /></div>
        <div className="card"><div className="row"><h2>Транзакции</h2><button className="btn ghost" onClick={() => csv('transactions', D.tx)}>Выгрузить CSV</button></div>
          <Filters opts={Object.entries(TXS)} />
          <Table rows={D.tx.filter(t => !f.st || t.status === f.st)} cols={[
            ['Дата', t => dt(t.created_at)], ['Поставщик', t => who(t.supplier_id)], ['Тип', t => t.type === 'sale' ? 'Начисление' : 'Выплата'], ['Сумма', t => rub(t.amount)], ['Комиссия', t => rub(t.commission)],
            ['Статус', t => <ST value={t.status} map={TXS} onChange={s => upd('tx', t.id, { status: s })} />], ['', t => <button className="btn sm danger" onClick={() => del('tx', t.id)}>Удалить</button>],
          ]} /></div>
      </>
    },

    cases: () => <div className="two">
      <Form inline title="Новый кейс" fields={caseFields} init={{}} label="Создать кейс" onSave={saveCase(null)} />
      <div className="card"><h2>Кейсы ({D.cases.length})</h2>
        {D.cases.map(c => {
          const its = D.items.filter(i => String(i.case_id) === String(c.id))
          
          // Честный RTP: (Сумма(шанс * цена)) / Цена кейса
          const avgPrice = its.reduce((acc, i) => acc + (Number(i.chance || 0) / 100 * Number(i.price)), 0)
          const rtp = Number(c.price) ? Math.round(100 * avgPrice / Number(c.price)) : 0
          
          return <div key={c.id} className="sub"><div className="row" style={{ margin: 0 }}>
            {c.image_url ? <img className="thumb" src={c.image_url} alt="" /> : <span style={{ fontSize: 30 }}>📦</span>}
            <div style={{ flex: 1, minWidth: 140 }}><b>{c.title}</b><div className="muted">{rub(c.price)} · предметов: {its.length} · ср. выигрыш {rub(avgPrice)}</div>
              <span className={'chip ' + (rtp > 100 ? 'bad' : rtp >= 70 ? 'ok' : 'warn')}>Отдача ≈ {rtp}%</span></div>
            <button className="btn sm" onClick={() => setModal({ caseItems: c.id })}>Предметы</button>
            <button className="btn sm ghost" onClick={() => setModal({ form: { title: 'Изменить кейс', fields: caseFields, init: { ...c }, onSave: saveCase(c) } })}>Изменить</button>
            <button className="btn sm danger" onClick={() => delCase(c)}>Удалить</button></div></div>
        })}{!D.cases.length && <p className="muted">Кейсов пока нет</p>}</div>
    </div>,

    inv: () => {
      const rows = D.inventory.filter(i => (!f.rar || (i.rarity || 'common') === f.rar) && has([i.item_name, who(i.user_id), i.user_id].join(' '), f.q))
      return <div className="card"><div className="row"><Search ph="Поиск по предмету или владельцу" />
        <select className="sel" value={f.rar} onChange={e => setFilter({ rar: e.target.value })}><option value="">Любая редкость</option>{RAR_OPT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn ghost" onClick={() => csv('inventory', rows)}>Выгрузить CSV</button></div>
        <p className="muted">Найдено: {rows.length} · на сумму {rub(sum(rows, i => i.price))}{rows.length > 300 && ' · показаны первые 300'}</p>
        <Table rows={rows.slice(0, 300)} cols={[
          ['Предмет', i => <div className="line">{i.image_url && <img className="thumb sm" src={i.image_url} alt="" />}{i.item_name}</div>], ['Владелец', i => who(i.user_id)],
          ['Редкость', i => <span className="chip" style={{ color: (RAR[i.rarity] || RAR.common)[1] }}>{(RAR[i.rarity] || RAR.common)[0]}</span>], ['Цена', i => rub(i.price)],
          ['Апгрейд', i => i.is_upgraded ? 'Да' : '—'], ['Получен', i => dt(i.created_at)], ['', i => <button className="btn sm danger" onClick={() => del('inventory', i.id)}>Удалить</button>],
        ]} /></div>
    },

    log: () => {
      const rows = D.activity.filter(a => has([a.title, a.description, who(a.user_id)].join(' '), f.q))
      return <div className="card"><div className="row"><Search ph="Поиск по событию или пользователю" /><button className="btn ghost" onClick={() => csv('activity', rows)}>Выгрузить CSV</button></div>
        <Table rows={rows.slice(0, 300)} cols={[['Время', a => dt(a.created_at)], ['Пользователь', a => who(a.user_id)], ['Событие', a => <>{a.icon} {a.title}</>], ['Детали', a => <span style={{ color: a.color || '#a1a1aa' }}>{a.description}</span>]]} /></div>
    },

    tickets: () => <div className="card"><h2>Обращения поставщиков</h2>
      <Filters opts={[['open', 'Открытые'], ['closed', 'Закрытые']]} />
      <Table rows={D.tickets.filter(t => !f.st || t.status === f.st)} cols={[
        ['Дата', t => dt(t.created_at)], ['От', t => who(t.supplier_id)], ['Тема', t => t.topic], ['Заголовок', t => t.subject],
        ['Статус', t => <Chip s={t.status === 'open' ? 'pending' : 'closed'} map={{ pending: 'Открыто', closed: 'Закрыто' }} />],
        ['', t => <div className="row"><button className="btn sm ghost" onClick={() => view(t.subject || 'Обращение', t)}>Читать</button>
          <button className="btn sm" onClick={() => upd('tickets', t.id, { status: t.status === 'open' ? 'closed' : 'open' })}>{t.status === 'open' ? 'Закрыть' : 'Открыть'}</button></div>],
      ]} /></div>,

    notes: () => <>
      <Form inline title="Отправить уведомление поставщику" init={{ supplier_id: 'all' }} label="Отправить"
        fields={[{ k: 'supplier_id', l: 'Кому', t: 'select', o: [['all', 'Всем поставщикам'], ...apps.map(u => [u.id, who(u.id)])] }, { k: 'text', l: 'Текст', t: 'area', w: 1 }]}
        onSave={async (v, reset) => {
          if (!v.text?.trim()) return alert('Введите текст')
          const to = v.supplier_id === 'all' ? apps.filter(u => ver(u) === 'approved').map(u => u.id) : [v.supplier_id]
          if (await ins('notes', to.map(id => ({ supplier_id: id, text: v.text.trim(), read: false })), `Отправлено: ${to.length}`)) reset()
        }} />
      <div className="card"><h2>История уведомлений</h2><Table rows={D.notes} cols={[['Дата', n => dt(n.created_at)], ['Кому', n => who(n.supplier_id)], ['Текст', n => n.text], ['Прочитано', n => n.read ? 'Да' : 'Нет'],
        ['', n => <button className="btn sm danger" onClick={() => del('notes', n.id)}>Удалить</button>]]} /></div>
    </>,
  }

  const userDetail = () => {
    const u = U[modal.user]; if (!u) return null
    const inv = D.inventory.filter(i => i.user_id === u.id)
    return <Modal wide title={'Досье: ' + who(u.id)} onClose={() => setModal(null)}>
      <KV row={Object.fromEntries(Object.entries(u).filter(([k]) => k !== 'legal_info'))} />
      <h3>Инвентарь ({inv.length}) на {rub(sum(inv, i => i.price))}</h3>
      <Table rows={inv} cols={[['Предмет', i => i.item_name], ['Редкость', i => (RAR[i.rarity] || RAR.common)[0]], ['Цена', i => rub(i.price)], ['Получен', i => dt(i.created_at)]]} />
      <h3>Заказы</h3>
      <Table rows={groups.filter(g => g.user_id === u.id)} cols={[['Дата', g => dt(g.created_at)], ['Товары', g => g.items.map(i => i.product_name).join(', ')], ['Сумма', g => rub(g.total)], ['Статус', g => <Chip s={g.status} map={ORD} />]]} />
      <h3>Последняя активность</h3>
      <Table rows={D.activity.filter(a => a.user_id === u.id).slice(0, 20)} cols={[['Время', a => dt(a.created_at)], ['Событие', a => a.title], ['Детали', a => a.description]]} />
    </Modal>
  }
  
  const itemsModal = () => {
    const c = D.cases.find(x => String(x.id) === String(modal.caseItems)); if (!c) return null
    const its = D.items.filter(i => String(i.case_id) === String(c.id))
    
    const totalChance = its.reduce((s, i) => s + Number(i.chance || 0), 0)
    const isPerfect = Math.abs(totalChance - 100) < 0.1
    
    const splitEvenly = async () => {
      if (!its.length) return
      const share = (100 / its.length).toFixed(2)
      for (const item of its) {
        await supabase.from('case_items').update({ chance: share }).eq('id', item.id)
      }
      load()
    }

    return <Modal wide title={'Предметы кейса «' + c.title + '»'} onClose={() => setModal(null)}>
      
      <div className="row" style={{ background: isPerfect ? 'rgba(34,197,94,0.1)' : 'rgba(250,204,21,0.1)', padding: 15, borderRadius: 10, border: `1px solid ${isPerfect ? '#16a34a' : '#ca8a04'}` }}>
        <div style={{ flex: 1 }}>
          <b>Сумма шансов: <span style={{ color: isPerfect ? '#4ade80' : '#fde047' }}>{totalChance.toFixed(1)}%</span></b>
          <div className="muted" style={{ fontSize: 12 }}>В сумме должно быть 100%, иначе игра будет брать шансы как "веса".</div>
        </div>
        <button className="btn sm" onClick={splitEvenly}>⚖️ Разделить поровну (100%)</button>
      </div>

      <Table rows={its} cols={[
        ['Предмет', i => <div className="line">{i.image_url && <img className="thumb sm" src={i.image_url} alt="" />}{i.name}</div>],
        ['Цена', i => <input className="qty" type="number" min="0" defaultValue={i.price} key={i.id + i.price} onBlur={e => +e.target.value !== Number(i.price) && upd('items', i.id, { price: +e.target.value })} />],
        ['Шанс, %', i => <input className="qty" type="number" min="0" step="0.1" defaultValue={i.chance || 0} key={i.id + i.chance} onBlur={e => +e.target.value !== Number(i.chance) && upd('items', i.id, { chance: +e.target.value })} style={{ borderColor: (i.chance || 0) > 0 ? '#8b5cf6' : '#ef4444' }} />],
        ['Редкость', i => <select value={i.rarity || 'common'} onChange={e => upd('items', i.id, { rarity: e.target.value })}>{RAR_OPT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>],
        ['', i => <button className="btn sm danger" onClick={() => del('items', i.id)}>Удалить</button>],
      ]} empty="В кейсе пока нет предметов" />
      
      <h3>Добавить из товаров поставщиков</h3><SupplierAdd caseId={c.id} />
      
      <Form inline title="Добавить свой предмет" label="Добавить" init={{ rarity: 'common', chance: 0 }}
        fields={[{ k: 'name', l: 'Название' }, { k: 'price', l: 'Цена, ₽', t: 'number' }, { k: 'chance', l: 'Шанс, %', t: 'number' }, { k: 'rarity', l: 'Редкость', t: 'select', o: RAR_OPT }, { k: 'file', l: 'Изображение', t: 'file' }]}
        onSave={async (v, reset) => {
          if (!v.name?.trim() || v.price === '' || v.price == null || !v.file) return alert('Заполните название, цену и изображение')
          const done = await safe(async () => addItem(c.id, { name: v.name.trim(), price: Number(v.price), chance: Number(v.chance) || 0, rarity: v.rarity || 'common', image_url: await upload(v.file) }))
          if (done !== false) reset()
        }} />
    </Modal>
  }

  return (
    <div className="ap">
      <style>{CSS}</style>
      <aside>
        <div className="logo">⚙️ Drip<b>Cases</b><small>ADMIN</small></div>
        {MENU.map(([k, l]) => {
          const n = { suppliers: apps.filter(u => ver(u) === 'pending').length, products: D.products.filter(p => p.status === 'pending').length, orders: groups.filter(g => g.status === 'new').length,
            returns: D.returns.filter(r => ['new', 'dispute'].includes(r.status)).length, tickets: D.tickets.filter(t => t.status === 'open').length }[k]
          return <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}{n > 0 && <em>{n}</em>}</button>
        })}
        <button onClick={load} style={{ marginTop: 'auto' }}>🔄 Обновить данные</button>
      </aside>
      <main>
        <header><span className="pill">🛡️ Режим администратора</span><h1>{MENU.find(m => m[0] === tab)[1]}</h1></header>
        {errs.length > 0 && <div className="err">Не удалось загрузить: {errs.join(' · ')}.</div>}
        {views[tab]()}
      </main>
      {modal?.form && <Form {...modal.form} onClose={() => setModal(null)} />}
      {modal?.view && <Modal wide title={modal.view.title} onClose={() => setModal(null)}><KV row={modal.view.row} /></Modal>}
      {modal?.user && userDetail()}
      {modal?.caseItems && itemsModal()}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

const CSS = `
.ap{--bg:#0a0612;--card:rgba(255,255,255,.04);--line:rgba(139,92,246,.22);--p:#8b5cf6;--p2:#a855f7;--mut:#a1a1aa;display:flex;min-height:100vh;background:radial-gradient(ellipse at 85% 0,rgba(124,58,237,.28),transparent 55%),var(--bg);color:#fff;font-family:Inter,system-ui,sans-serif}
.ap *{box-sizing:border-box}
.ap aside{width:250px;flex:none;padding:24px 14px;border-right:1px solid var(--line);position:sticky;top:0;height:100vh;overflow:auto;display:flex;flex-direction:column;gap:4px}
.ap .logo{font-size:24px;font-weight:800;padding:0 10px 18px}.ap .logo b{color:var(--p2)}.ap .logo small{display:block;font-size:11px;letter-spacing:.2em;color:var(--mut);font-weight:600}
.ap aside button{background:none;border:0;color:var(--mut);text-align:left;padding:11px 14px;border-radius:12px;font:600 14px inherit;cursor:pointer;display:flex;justify-content:space-between;align-items:center}
.ap aside button:hover{color:#fff;background:var(--card)}
.ap aside button.on{color:#fff;background:linear-gradient(135deg,rgba(139,92,246,.45),rgba(168,85,247,.2));box-shadow:0 0 22px rgba(139,92,246,.3)}
.ap aside em{background:var(--p);border-radius:99px;font-style:normal;font-size:11px;padding:1px 8px}
.ap main{flex:1;min-width:0;padding:32px;display:flex;flex-direction:column;gap:20px}
.ap h1{margin:10px 0 0;font-size:38px;font-weight:800;letter-spacing:-.02em;background:linear-gradient(90deg,#fff,#c4b5fd 70%);-webkit-background-clip:text;color:transparent;width:fit-content}
.ap h2{margin:0 0 14px;font-size:19px}.ap h3{margin:22px 0 10px;font-size:16px}
.ap .pill{display:inline-block;background:rgba(220,53,69,.18);border:1px solid rgba(220,53,69,.4);padding:6px 14px;border-radius:99px;font-size:13px;font-weight:600}
.ap .card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px;backdrop-filter:blur(8px)}
.ap .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;align-items:start}
.ap .sub{padding:14px;margin-bottom:12px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:rgba(0,0,0,.25)}
.ap .stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.ap .stat{display:flex;flex-direction:column;gap:8px;padding:18px}.ap .stat b{font-size:26px}.ap .glow{color:#c4b5fd;text-shadow:0 0 18px rgba(168,85,247,.7)}
.ap .muted{color:var(--mut);font-size:13px}.ap .mono{font-family:ui-monospace,monospace;color:#d8b4fe;font-size:13px}
.ap .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.ap .row.end{justify-content:flex-end;margin:16px 0 0}.ap .row h2{margin:0;flex:1}
.ap .btn{background:linear-gradient(135deg,var(--p),var(--p2));color:#fff;border:0;border-radius:99px;padding:10px 20px;font:700 14px inherit;cursor:pointer;box-shadow:0 6px 20px rgba(139,92,246,.35)}
.ap .btn:disabled{opacity:.5}.ap .btn.sm{padding:6px 13px;font-size:12px;box-shadow:none}
.ap .btn.ghost{background:transparent;border:1px solid var(--p);box-shadow:none}.ap .btn.danger{background:rgba(239,68,68,.15);color:#fca5a5;box-shadow:none}.ap .btn.ok{background:rgba(34,197,94,.2);color:#86efac;box-shadow:none}
.ap input,.ap select,.ap textarea{width:100%;background:rgba(255,255,255,.06);border:1px solid var(--line);border-radius:10px;color:#fff;padding:9px 12px;font:14px inherit;margin-top:6px}
.ap select option{background:#150d26}.ap .search{flex:1;min-width:220px;margin:0}.ap .sel{width:auto;margin:0}.ap .qty{width:90px;padding:6px 8px;margin:0}
.ap td select{margin:0;min-width:130px;width:auto}.ap .row select,.ap .row input{margin:0;width:auto}
.ap .scroll{overflow-x:auto}.ap table{width:100%;border-collapse:collapse;font-size:14px}
.ap th{text-align:left;color:var(--mut);font-weight:600;font-size:12px;padding:10px;border-bottom:1px solid var(--line);white-space:nowrap}
.ap td{padding:11px 10px;border-bottom:1px solid rgba(255,255,255,.05);vertical-align:middle}
.ap .thumb{width:44px;height:44px;border-radius:10px;object-fit:contain;background:#1a1030}.ap .thumb.sm{width:30px;height:30px;border-radius:6px}.ap .thumb.big{width:90px;height:90px;display:block;margin-top:4px}
.ap .line{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.ap .chip{padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(139,92,246,.2);color:#c4b5fd;white-space:nowrap}
.ap .chip.ok{background:rgba(34,197,94,.15);color:#86efac}.ap .chip.bad{background:rgba(239,68,68,.15);color:#fca5a5}.ap .chip.warn{background:rgba(250,204,21,.13);color:#fde047}
.ap .modal{position:fixed;inset:0;background:rgba(5,2,12,.82);display:flex;align-items:center;justify-content:center;padding:20px;z-index:50}
.ap .modal .card{width:min(720px,100%);max-height:90vh;overflow:auto;background:#130b24}
.ap .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.ap .grid label{font-size:13px;color:var(--mut)}.ap .full{grid-column:1/-1}
.ap .kv{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:12px}.ap .kv div{display:flex;flex-direction:column;gap:3px;word-break:break-word}.ap .kv b{font-weight:600;font-size:14px}
.ap .imgs{display:flex;gap:8px;flex-wrap:wrap}.ap .imgs img{width:70px;height:70px;object-fit:cover;border-radius:8px}
.ap .note{display:flex;justify-content:space-between;gap:12px;padding:11px;border-radius:12px;margin:0 0 6px;background:rgba(255,255,255,.03);font-size:14px}
.ap .bar{display:grid;grid-template-columns:120px 1fr 50px;gap:12px;align-items:center;margin-bottom:10px;font-size:13px}.ap .bar i{height:12px;border-radius:99px;background:linear-gradient(90deg,var(--p),var(--p2));min-width:4px}.ap .bar b{text-align:right}
.ap .err{background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4);padding:12px 16px;border-radius:12px;font-size:14px}
.ap .toast{position:fixed;bottom:24px;right:24px;background:#16a34a;padding:12px 20px;border-radius:12px;font-weight:700;z-index:100;box-shadow:0 10px 30px rgba(0,0,0,.5)}
@media(max-width:820px){.ap{flex-direction:column}.ap aside{width:100%;height:auto;position:static;flex-direction:row;overflow-x:auto;padding:12px}.ap aside button{white-space:nowrap}.ap .logo{display:none}.ap main{padding:18px}.ap h1{font-size:28px}.ap .grid{grid-template-columns:1fr}}
`