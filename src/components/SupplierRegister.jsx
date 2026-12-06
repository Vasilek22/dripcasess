import { useState } from 'react'
import { supabase } from '../supabaseClient'

const FIELDS = [
  { k: 'shop_name',         l: 'Название магазина *',              required: true, w: 1 },
  { k: 'contact_name',      l: 'Контактное лицо *',                required: true },
  { k: 'phone',             l: 'Телефон *',              t: 'tel',  required: true },
  { k: 'warehouse_address', l: 'Адрес склада *',                   required: true, w: 1 },
  { k: 'shop_description',  l: 'Описание магазина',      t: 'area', w: 1 },
  { k: 'legal_info',        l: 'Юридические и платёжные данные (ИНН, р/с и т.д.)', t: 'area', w: 1 },
]

export default function SupplierRegister({
  session,
  profile,
  refreshProfile,
  onGoToSupplier,
  onGoToHome,
  onGoToProfile
}) {
  const [v, setV]       = useState(() => ({
    shop_name:         profile?.shop_name || '',
    contact_name:      profile?.contact_name || '',
    phone:             profile?.phone || '',
    warehouse_address: profile?.warehouse_address || '',
    shop_description:  profile?.shop_description || '',
    legal_info:        profile?.legal_info || ''
  }))
  const [busy, setBusy] = useState(false)
  const [err, setErr]   = useState('')

  const set = (k, x) => setV(p => ({ ...p, [k]: x }))

  if (!session) {
    return (
      <div className="sr"><style>{CSS}</style>
        <div className="box">
          <h1>Стать поставщиком</h1>
          <p className="muted">Войдите в аккаунт, чтобы зарегистрировать магазин.</p>
          <div className="row"><button className="btn ghost" onClick={onGoToHome}>На главную</button></div>
        </div>
      </div>
    )
  }

  const verif = profile?.verification_status

  if (verif === 'approved' && profile?.role === 'supplier') {
    return (
      <div className="sr"><style>{CSS}</style>
        <div className="box">
          <h1>Вы уже поставщик</h1>
          <p className="muted">Управляйте магазином в панели поставщика.</p>
          <div className="row">
            <button className="btn" onClick={onGoToSupplier}>Открыть панель поставщика</button>
            <button className="btn ghost" onClick={onGoToHome}>На главную</button>
          </div>
        </div>
      </div>
    )
  }

  if (verif === 'pending' && profile?.shop_name) {
    return (
      <div className="sr"><style>{CSS}</style>
        <div className="box">
          <h1>Заявка на рассмотрении ⏳</h1>
          <p className="muted">
            Мы уже получили данные магазина <b>{profile.shop_name}</b> и проверяем их.
            После одобрения администрацией вы получите уведомление и доступ к панели поставщика.
          </p>
          <div className="row">
            <button className="btn ghost" onClick={onGoToProfile}>Открыть профиль</button>
            <button className="btn ghost" onClick={onGoToHome}>На главную</button>
          </div>
        </div>
      </div>
    )
  }

  const submit = async () => {
    const missing = FIELDS.filter(f => f.required && !String(v[f.k] || '').trim())
    if (missing.length) {
      setErr('Заполните: ' + missing.map(f => f.l.replace(' *', '')).join(', '))
      return
    }
    setBusy(true)
    setErr('')

    const { error } = await supabase
      .from('profiles')
      .update({
        shop_name:           v.shop_name.trim(),
        contact_name:        v.contact_name.trim(),
        phone:               v.phone.trim(),
        warehouse_address:   v.warehouse_address.trim(),
        shop_description:    v.shop_description?.trim() || null,
        legal_info:          v.legal_info?.trim() || null,
        verification_status: 'pending'
      })
      .eq('id', session.user.id)

    if (error) {
      setBusy(false)
      setErr(error.message)
      return
    }

    await refreshProfile()
    setBusy(false)
  }

  return (
    <div className="sr"><style>{CSS}</style>
      <div className="box">
        <h1>Регистрация магазина</h1>
        <p className="muted">Эти данные сохранятся в вашем профиле и будут видны покупателям.</p>

        {verif === 'rejected' && (
          <p className="err" style={{ marginTop: 0, marginBottom: 16 }}>
            Ваша предыдущая заявка была отклонена. Вы можете отправить новую — исправьте данные и сохраните.
          </p>
        )}

        <div className="grid">
          {FIELDS.map(f => (
            <label key={f.k} className={f.w ? 'full' : ''}>{f.l}
              {f.t === 'area'
                ? <textarea
                    rows={3}
                    value={v[f.k] ?? ''}
                    onChange={e => set(f.k, e.target.value)}
                  />
                : <input
                    type={f.t || 'text'}
                    value={v[f.k] ?? ''}
                    onChange={e => set(f.k, e.target.value)}
                  />}
            </label>
          ))}
        </div>

        {err && <p className="err">{err}</p>}

        <div className="row end">
          <button className="btn ghost" onClick={onGoToHome} disabled={busy}>Отмена</button>
          <button className="btn" onClick={submit} disabled={busy}>
            {busy ? 'Сохранение…' : 'Отправить заявку'}
          </button>
        </div>
      </div>
    </div>
  )
}

const CSS = `
.sr{min-height:70vh;display:flex;align-items:center;justify-content:center;padding:48px 20px;color:#fff;font-family:Inter,system-ui,sans-serif;background:radial-gradient(ellipse at 85% 0,rgba(124,58,237,.25),transparent 55%)}
.sr *{box-sizing:border-box}
.sr .box{width:min(760px,100%);background:rgba(255,255,255,.04);border:1px solid rgba(139,92,246,.22);border-radius:18px;padding:32px;backdrop-filter:blur(8px)}
.sr h1{margin:0 0 8px;font-size:32px;font-weight:800;background:linear-gradient(90deg,#fff,#c4b5fd 70%);-webkit-background-clip:text;color:transparent;width:fit-content}
.sr .muted{color:#a1a1aa;font-size:14px;margin:0 0 22px}
.sr .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.sr .grid label{font-size:13px;color:#a1a1aa;display:flex;flex-direction:column}
.sr .full{grid-column:1/-1}
.sr input,.sr textarea{width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(139,92,246,.22);border-radius:10px;color:#fff;padding:10px 12px;font:14px inherit;margin-top:6px}
.sr textarea{resize:vertical;min-height:70px}
.sr .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.sr .row.end{justify-content:flex-end}
.sr .btn{background:linear-gradient(135deg,#8b5cf6,#a855f7);color:#fff;border:0;border-radius:99px;padding:11px 22px;font:700 14px inherit;cursor:pointer;box-shadow:0 6px 20px rgba(139,92,246,.4)}
.sr .btn:disabled{opacity:.5;cursor:not-allowed}
.sr .btn.ghost{background:transparent;border:1px solid #8b5cf6;box-shadow:none}
.sr .err{background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4);padding:12px 16px;border-radius:12px;margin:16px 0 0;color:#fca5a5;font-size:14px}
@media(max-width:640px){.sr .grid{grid-template-columns:1fr}.sr h1{font-size:26px}}
`