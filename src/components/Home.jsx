import { Fragment, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'

const ACCENT = '#8b5cf6'
const LABEL = '#a855f7'
const MUTED = '#a1a1aa'
const CARD_BG = 'linear-gradient(160deg, rgba(139, 92, 246, 0.16) 0%, rgba(30, 16, 58, 0.55) 55%, rgba(12, 6, 24, 0.85) 100%)'
const CARD_BORDER = '1px solid rgba(139, 92, 246, 0.25)'

const photo = (id, w = 400) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`
const PHOTO = {
  hoodie: photo('photo-1556821840-3a63f95609a7'),
  tee: photo('photo-1521572163474-6864f9cf17ab'),
  puffer: photo('photo-1551028719-00167b16eac5'),
  jacket: photo('photo-1556911220-e15b29be8c8f'),
  pants: photo('photo-1509551388413-e18d0ac5d495'),
}

const rub = (n) => `${(Number(n) || 0).toLocaleString('ru-RU')} ₽`

// Фейковые данные для Живой ленты
const LIVE_DROPS = [
  { user: 'Alex_99', item: 'Nike Hoodie', img: PHOTO.hoodie, price: 7490 },
  { user: 'Dima777', item: 'Jordan Tee', img: PHOTO.tee, price: 4990 },
  { user: 'Maxim', item: 'Stone Island', img: PHOTO.puffer, price: 12990 },
  { user: 'Egor', item: 'Adidas Jacket', img: PHOTO.jacket, price: 5990 },
  { user: 'Kirill', item: 'Nike Pants', img: PHOTO.pants, price: 8990 },
]

// Показываются, пока кейсы не пришли из базы
const FALLBACK_CASES = [
  { id: 'nike', title: 'Nike Case', price: 99, image_url: PHOTO.hoodie },
  { id: 'jordan', title: 'Jordan Case', price: 149, image_url: PHOTO.tee },
  { id: 'tnf', title: 'The North Face Case', price: 199, image_url: PHOTO.puffer },
  { id: 'adidas', title: 'Adidas Case', price: 99, image_url: PHOTO.jacket },
]

const STATS = [
  { icon: 'users', value: '125K+', label: 'Пользователей' },
  { icon: 'box', value: '500K+', label: 'Открытых кейсов' },
  { icon: 'trophy', value: '98.7%', label: 'Удовлетворённость' },
  { icon: 'gift', value: '1M+ ₽', label: 'Выиграно' },
]

const STEPS = [
  { icon: 'wallet', text: 'Пополни баланс удобным способом' },
  { icon: 'box', text: 'Открой кейс и узнай, что внутри' },
  { icon: 'check', text: 'Выведи выигрыш или используй его' },
]

const REVIEWS = [
  { name: 'Артём К.', img: 12, text: 'Открываю уже не первый раз, всегда топ! Спасибо DripCases 💜' },
  { name: 'Данил П.', img: 13, text: 'Быстрая выдача, крутые кейсы, рекомендую!' },
  { name: 'Максим С.', img: 14, text: 'Лучший сайт для открытия кейсов, все честно и быстро!' },
]

const ICONS = {
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  box: (
    <>
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </>
  ),
  trophy: (
    <>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </>
  ),
  wallet: (
    <>
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
}

function Icon({ name, size = 24, color = 'currentColor', fill = 'none', strokeWidth = 1.7 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ flex: '0 0 auto' }}
    >
      {ICONS[name]}
    </svg>
  )
}

function Picture({ src, alt, style }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48 }}>👕</div>
  }
  return <img src={src} alt={alt} loading="lazy" draggable={false} onError={() => setFailed(true)} style={style} />
}

function Avatar({ src, name, size = 46 }) {
  const [failed, setFailed] = useState(false)
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flex: '0 0 auto', overflow: 'hidden',
      backgroundColor: '#27272a', color: '#d8b4fe', fontWeight: 700,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {failed || !src
        ? name[0]
        : <img src={src} alt="" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
    </div>
  )
}

function SectionHead({ label, title, text, smallText }) {
  return (
    <div>
      <div style={{ color: LABEL, fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{label}</div>
      <h2 style={{ fontSize: 'clamp(28px, 3.2vw, 38px)', fontWeight: 800, margin: '0 0 10px 0', lineHeight: 1.1, letterSpacing: '-0.5px' }}>
        {title}
      </h2>
      <p style={{ color: MUTED, fontSize: smallText ? 12 : 15, margin: 0, lineHeight: 1.5 }}>{text}</p>
    </div>
  )
}

const CSS = `
.dc-home button { font-family: inherit; }
.dc-home button:focus-visible { outline: 2px solid #c4b5fd; outline-offset: 3px; }

.dc-btn-primary {
  padding: 18px 40px; background-color: ${ACCENT}; color: #fff; border: none; border-radius: 12px;
  font-size: 18px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  box-shadow: 0 0 30px rgba(139, 92, 246, 0.4); transition: all 0.2s;
}
.dc-btn-primary:hover { background-color: #7c3aed; transform: translateY(-2px); }
.dc-btn-sm { width: 100%; padding: 12px 20px; font-size: 15px; border-radius: 10px; box-shadow: none; }

.dc-btn-ghost {
  padding: 18px 40px; background-color: transparent; color: #fff; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 12px;
  font-size: 18px; font-weight: 600; cursor: pointer; transition: border-color 0.2s;
}
.dc-btn-ghost:hover { border-color: rgba(255, 255, 255, 0.5); }

.dc-btn-outline {
  padding: 11px 22px; background-color: rgba(139, 92, 246, 0.08); color: #fff; border: 1px solid ${ACCENT}; border-radius: 10px;
  font-size: 14px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: background-color 0.2s;
}
.dc-btn-outline:hover { background-color: rgba(139, 92, 246, 0.22); }

.dc-case {
  position: relative; overflow: hidden; display: flex; flex-direction: column; cursor: pointer;
  border-radius: 20px; background: ${CARD_BG}; border: ${CARD_BORDER};
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}
.dc-case:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(139, 92, 246, 0.3); border-color: rgba(139, 92, 246, 0.6); }

/* Анимация для бегущей строки */
@keyframes ticker {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
.ticker-wrap { overflow: hidden; white-space: nowrap; width: 100%; background: rgba(139, 92, 246, 0.1); border-bottom: 1px solid rgba(139, 92, 246, 0.2); padding: 12px 0; display: flex; }
.ticker-content { display: inline-flex; animation: ticker 25s linear infinite; }
.ticker-content:hover { animation-play-state: paused; }

/* Анимация для бейджа NEW */
@keyframes pulse-new {
  0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
  70% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
}
.badge-new {
  background: linear-gradient(135deg, #ef4444, #b91c1c);
  color: white; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 8px;
  animation: pulse-new 2s infinite; letter-spacing: 0.5px;
}

/* Свечение для бесплатного кейса */
@keyframes glow-rainbow {
  0% { filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.5)); }
  50% { filter: drop-shadow(0 0 25px rgba(236, 72, 153, 0.8)); }
  100% { filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.5)); }
}
.free-case-glow { animation: glow-rainbow 3s infinite; }

.dc-scroll { display: flex; gap: 16px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.dc-scroll::-webkit-scrollbar { display: none; }
.dc-arrow-btn { background: none; border: none; color: ${MUTED}; cursor: pointer; padding: 8px; display: flex; border-radius: 8px; transition: color 0.2s; }
.dc-arrow-btn:hover { color: #fff; }
`

const rowStyle = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 32 }
const asideStyle = { flex: '0 0 250px' }
const mainStyle = { flex: '1 1 600px', minWidth: 0 }

export default function Home({ session, profile, onOpenAuth, onOpenCases, onSelectCase }) {
  const [cases, setCases] = useState(FALLBACK_CASES)
  const [chestFailed, setChestFailed] = useState(false)
  const dropsRef = useRef(null)
  const howRef = useRef(null)

  // Загружаем строго 4 последних кейса
  useEffect(() => {
    let cancelled = false
    async function loadCases() {
      try {
        const { data, error } = await supabase
          .from('cases')
          .select('*')
          .order('created_at', { ascending: false }) // Сначала новые
          .limit(4) // Только 4 штуки
        if (error) throw error
        
        if (!cancelled && data?.length) {
          // Проверяем, какие кейсы добавлены недавно (менее 3 дней назад)
          const now = new Date()
          const formatted = data.map(c => {
            const created = c.created_at ? new Date(c.created_at) : new Date()
            const daysDiff = (now - created) / (1000 * 60 * 60 * 24)
            return { ...c, fromDb: true, isNew: daysDiff <= 3 }
          })
          setCases(formatted)
        }
      } catch (e) {
        console.error('Не удалось загрузить кейсы:', e)
      }
    }
    loadCases()
    return () => { cancelled = true }
  }, [])

  const openCase = (c) => (c.fromDb && onSelectCase ? onSelectCase(c.id) : onOpenCases?.())

  const scrollDrops = (dir) => {
    const el = dropsRef.current
    if (!el) return
    const step = (el.firstElementChild?.offsetWidth || 190) + 16
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  return (
    <div
      className="dc-home"
      style={{
        backgroundColor: '#06030c',
        color: 'white',
        minHeight: '100vh',
        fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <style>{CSS}</style>

      {/* ================= ЖИВАЯ ЛЕНТА (LIVE DROPS) ================= */}
      <div className="ticker-wrap">
        <div className="ticker-content">
          {[...LIVE_DROPS, ...LIVE_DROPS].map((drop, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 30px' }}>
              <img src={drop.img} alt="" style={{ width: 24, height: 24, borderRadius: 4, objectFit: 'cover' }} />
              <span style={{ fontSize: 13, color: '#e5e7eb' }}>
                <b style={{ color: '#a855f7' }}>{drop.user}</b> выбил <b>{drop.item}</b> за <b style={{ color: '#10b981' }}>{rub(drop.price)}</b>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Фоновые фиолетовые свечения */}
      {[{ top: 80, right: '5%' }, { top: 1250, left: '-10%' }, { top: 2300, right: '-8%' }].map((pos, i) => (
        <div key={i} style={{
          position: 'absolute', ...pos, width: 600, height: 600,
          background: 'radial-gradient(circle, rgba(139, 92, 246, 0.15) 0%, rgba(9, 9, 11, 0) 70%)',
          pointerEvents: 'none', zIndex: 0,
        }} />
      ))}

      {/* ГЕРОЙ */}
      <div style={{
        maxWidth: 1400, margin: '0 auto', padding: '60px 40px',
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', position: 'relative', zIndex: 1,
      }}>
        <div style={{ flex: '1 1 500px', paddingRight: 40 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 16px',
            backgroundColor: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)',
            borderRadius: 20, fontSize: 14, color: '#d8b4fe', marginBottom: 30,
          }}>
            <span style={{ fontSize: 16 }}>🔥</span> Открывай кейсы — получай стиль!
          </div>

          <h1 style={{ fontSize: 72, fontWeight: 900, margin: '0 0 10px 0', lineHeight: 1.1, letterSpacing: '-1.5px' }}>
            DripCases
          </h1>
          <h2 style={{
            fontSize: 56, fontWeight: 800, margin: '0 0 25px 0', lineHeight: 1.1,
            background: 'linear-gradient(90deg, #a855f7, #8b5cf6)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-1px',
          }}>
            Открывай кейсы<br />с одеждой!
          </h2>

          <p style={{ fontSize: 20, color: MUTED, marginBottom: 40, lineHeight: 1.5, maxWidth: 500 }}>
            Премиальная одежда, лучшие кейсы и моментальные выводы
          </p>

          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 50 }}>
            <button type="button" className="dc-btn-primary" onClick={() => onOpenCases?.()}>
              Открыть кейс <span>→</span>
            </button>
            <button
              type="button"
              className="dc-btn-ghost"
              onClick={() => howRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              Узнать больше
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
            <div style={{ display: 'flex' }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} style={{
                  width: 40, height: 40, borderRadius: '50%', backgroundColor: '#27272a', border: '2px solid #09090b',
                  marginLeft: i > 1 ? -15 : 0, backgroundImage: `url(https://i.pravatar.cc/100?img=${i + 10})`,
                  backgroundSize: 'cover', zIndex: 10 - i,
                }} />
              ))}
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 'bold' }}>+12.5K</div>
              <div style={{ fontSize: 13, color: MUTED }}>пользователей уже с нами</div>
            </div>
          </div>
        </div>

        <div style={{ flex: '1 1 500px', position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 500 }}>
          <div style={{
            position: 'absolute', width: 400, height: 400,
            background: 'radial-gradient(circle, rgba(139, 92, 246, 0.3) 0%, rgba(9, 9, 11, 0) 70%)', zIndex: 0,
          }} />
          {!chestFailed && (
            <img
              src="/chest.png"
              alt="Сундук с одеждой"
              onError={() => setChestFailed(true)}
              style={{ width: '100%', maxWidth: 600, zIndex: 1, filter: 'drop-shadow(0 20px 50px rgba(0,0,0,0.5))' }}
            />
          )}
        </div>
      </div>

      {/* ПЛАШКИ С ПРЕИМУЩЕСТВАМИ ПОД ГЕРОЕМ */}
      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 40px 60px 40px', position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'flex', flexWrap: 'wrap', backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: 20, padding: 30,
        }}>
          {[
            { icon: '⚡', text: <>Моментальные<br />выдачи</> },
            { icon: '🛡️', text: <>Безопасные<br />платежи</> },
            { icon: '⭐', text: <>Честные<br />кейсы</> },
          ].map((f, i) => (
            <div key={i} style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', gap: 15, borderRight: '1px solid rgba(255,255,255,0.1)', padding: '0 20px' }}>
              <span style={{ fontSize: 32, color: ACCENT }}>{f.icon}</span>
              <div style={{ fontSize: 16, fontWeight: 600 }}>{f.text}</div>
            </div>
          ))}
          <div style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', gap: 15, padding: '0 20px' }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%', border: `2px solid ${ACCENT}`, color: ACCENT,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: 12,
            }}>24/7</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Поддержка<br />24/7</div>
          </div>
        </div>
      </div>

      {/* НИЖНИЕ БЛОКИ */}
      <div style={{
        maxWidth: 1400, margin: '0 auto', padding: '0 40px 90px 40px', position: 'relative', zIndex: 1,
        display: 'flex', flexDirection: 'column', gap: 64,
      }}>

        {/* БЛОК БЕСПЛАТНОГО КЕЙСА (Специальное предложение) 
        <section className="free-case-glow" style={{
          background: 'linear-gradient(90deg, #4c1d95 0%, #8b5cf6 100%)',
          borderRadius: 24, padding: '40px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20
        }}>
          <div>
            <h2 style={{ margin: '0 0 10px 0', fontSize: 32, fontWeight: 900 }}>🎁 Забери бесплатный кейс!</h2>
            <p style={{ margin: 0, fontSize: 16, opacity: 0.9 }}>Каждому новому пользователю доступен 1 бесплатный кейс. Испытай удачу прямо сейчас.</p>
          </div>
          <button 
            onClick={() => alert('Для получения бесплатного кейса зарегистрируйтесь и пополните баланс на любую сумму!')}
            style={{ 
              padding: '16px 40px', background: 'white', color: '#4c1d95', border: 'none', borderRadius: 12, 
              fontSize: 18, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 10px 20px rgba(0,0,0,0.2)',
              transition: 'transform 0.2s'
            }}
            onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            Забрать бонус
          </button>
        </section>*/}

        {/* Популярные кейсы (Недавно добавленные) */}
        <section>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginBottom: 28 }}>
            <SectionHead label="Новинки" title="Недавно добавленные" text="Самые свежие и сочные кейсы на платформе!" />
            <button type="button" className="dc-btn-outline" onClick={() => onOpenCases?.()}>
              Все кейсы <Icon name="arrow" size={16} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24 }}>
            {cases.map((c) => (
              <div key={c.id} className="dc-case" onClick={() => openCase(c)}>
                {/* Бейдж "NEW" для недавних кейсов */}
                {c.isNew && (
                  <span className="badge-new" style={{ position: 'absolute', top: 14, left: 14, zIndex: 2 }}>
                    NEW
                  </span>
                )}
                
                <Picture
                  src={c.image_url}
                  alt={c.title}
                  style={{
                    width: '100%', height: 240, objectFit: 'cover',
                    WebkitMaskImage: 'linear-gradient(to bottom, #000 65%, transparent)',
                    maskImage: 'linear-gradient(to bottom, #000 65%, transparent)',
                  }}
                />
                <div style={{ padding: '0 20px 20px', textAlign: 'center', marginTop: -8 }}>
                  <div style={{ fontSize: 17, fontWeight: 700 }}>{c.title}</div>
                  <div style={{ color: '#d4d4d8', fontSize: 16, margin: '4px 0 16px' }}>{rub(c.price)}</div>
                  <button type="button" className="dc-btn-primary dc-btn-sm">Открыть</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Статистика */}
        <section style={{
          display: 'flex', flexWrap: 'wrap', padding: '28px 10px', borderRadius: 20,
          backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(139, 92, 246, 0.15)',
        }}>
          {STATS.map((s, i) => (
            <div key={s.label} style={{
              flex: '1 1 200px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '6px 20px',
              borderRight: i < STATS.length - 1 ? '1px solid rgba(255,255,255,0.1)' : 'none',
            }}>
              <Icon name={s.icon} size={44} color={ACCENT} fill="rgba(139, 92, 246, 0.2)" strokeWidth={1.5} />
              <div>
                <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>{s.value}</div>
                <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </section>

        {/* Как это работает */}
        <section ref={howRef} style={{ ...rowStyle, scrollMarginTop: 24 }}>
          <div style={asideStyle}>
            <SectionHead label="Как это работает?" title="Всего 3 шага" text="Открыть кейс — проще простого!" />
          </div>
          <div style={{ ...mainStyle, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
            {STEPS.map((s, i) => (
              <Fragment key={s.text}>
                <div style={{
                  flex: '1 1 210px', padding: '22px 28px', borderRadius: 40, background: CARD_BG,
                  border: i === STEPS.length - 1 ? '1px solid rgba(139, 92, 246, 0.55)' : CARD_BORDER,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <span style={{
                      width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 14, fontWeight: 700, backgroundColor: 'rgba(139, 92, 246, 0.35)', border: '1px solid #a78bfa',
                    }}>{i + 1}</span>
                    <Icon name={s.icon} size={28} color="#c4b5fd" />
                  </div>
                  <div style={{ color: '#d4d4d8', fontSize: 14, lineHeight: 1.45 }}>{s.text}</div>
                </div>
              </Fragment>
            ))}
          </div>
        </section>

        {/* Отзывы */}
        <section style={rowStyle}>
          <div style={asideStyle}>
            <SectionHead label="Отзывы" title="Что говорят наши клиенты?" text="Реальные отзывы от реальных пользователей" smallText />
          </div>
          <div style={{ ...mainStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
            {REVIEWS.map((r) => (
              <div key={r.name} style={{ padding: 20, borderRadius: 16, background: CARD_BG, border: CARD_BORDER }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <Avatar src={`https://i.pravatar.cc/100?img=${r.img}`} name={r.name} />
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</div>
                    <div style={{ display: 'flex', gap: 2, marginTop: 4 }} aria-label="Оценка 5 из 5">
                      {[0, 1, 2, 3, 4].map((s) => (
                        <Icon key={s} name="star" size={14} color={ACCENT} fill={ACCENT} strokeWidth={1} />
                      ))}
                    </div>
                  </div>
                </div>
                <p style={{ margin: 0, color: '#d4d4d8', fontSize: 14, lineHeight: 1.5 }}>{r.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}