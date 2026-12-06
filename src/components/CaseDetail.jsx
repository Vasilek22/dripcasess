import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'

const MAX_COUNT = 5
const SPIN_MS = 5000
const GAP = 10
const STRIP_LEN = 64
const WIN_FROM = 52

const RARITY = {
  legendary: { label: 'Легендарный', color: '#fbbf24', border: '#fbbf24', order: 0 },
  epic: { label: 'Эпический', color: '#a855f7', border: '#a855f7', order: 1 },
  rare: { label: 'Редкий', color: '#3b82f6', border: '#3b82f6', order: 2 },
  common: { label: 'Обычный', color: '#a1a1aa', border: 'rgba(255,255,255,0.1)', order: 3 },
}
const rarityOf = (item) => RARITY[item?.rarity] || RARITY.common

const pickWithChance = (list) => {
  if (!list || list.length === 0) return null

  const available = list.filter(item => Number(item.chance) > 0)
  if (available.length === 0) return list[Math.floor(Math.random() * list.length)]

  let totalWeight = 0
  const itemsWithWeight = available.map(item => {
    const weight = Number(item.chance)
    totalWeight += weight
    return { item, weight }
  })

  let random = Math.random() * totalWeight
  for (const { item, weight } of itemsWithWeight) {
    if (random < weight) return item
    random -= weight
  }
  return available[available.length - 1]
}

const getLevelInfo = (totalXp) => {
  const thresholds = [0, 1000, 5000, 15000, 30000, 50000]
  let level = 1
  let currentLevelXp = 0
  let nextLevelXp = thresholds[1]
  for (let i = 0; i < thresholds.length; i++) {
    if (totalXp >= thresholds[i]) {
      level = i + 1
      currentLevelXp = thresholds[i]
      nextLevelXp = thresholds[i + 1] || thresholds[i] * 2
    }
  }
  return { level, currentLevelXp, nextLevelXp }
}

const sizeFor = (count) =>
  count > 1
    ? { w: 120, h: 140, img: 64, font: 11, pad: 12 }
    : { w: 150, h: 180, img: 90, font: 12, pad: 20 }

function ItemImage({ src, alt, size, marginBottom = 0 }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <div style={{ width: size, height: size, marginBottom, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.5 }}>📦</div>
  return <img src={src} alt={alt} draggable={false} onError={() => setFailed(true)} style={{ width: size, height: size, marginBottom, objectFit: 'contain' }} />
}

function RouletteCard({ item, size }) {
  const r = rarityOf(item)
  return (
    <div style={{ flex: `0 0 ${size.w}px`, boxSizing: 'border-box', height: size.h, backgroundColor: '#1a1a24', borderRadius: 8, border: `2px solid ${r.border}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 10, boxShadow: item.rarity === 'legendary' ? '0 0 15px rgba(251, 191, 36, 0.3)' : 'none' }}>
      <ItemImage src={item.image_url} alt={item.name} size={size.img} marginBottom={10} />
      <div style={{ fontSize: size.font, textAlign: 'center', fontWeight: 'bold', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
    </div>
  )
}

function Roulette({ strip, winIndex, spinning, size, spinId }) {
  const boxRef = useRef(null)
  const stripRef = useRef(null)

  useEffect(() => {
    if (!spinning || winIndex == null) return

    const box = boxRef.current
    const stripEl = stripRef.current
    if (!box || !stripEl) return

    const winnerEl = stripEl.children[winIndex]
    if (!winnerEl) return

    const half = box.clientWidth / 2
    const winnerCenter = winnerEl.offsetLeft + winnerEl.offsetWidth / 2
    const targetX = -(winnerCenter - half)

    stripEl.style.transition = 'none'
    stripEl.style.transform = 'translateX(0px)'

    void stripEl.offsetWidth

    stripEl.style.transition = `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.9, 0.3, 1)`
    stripEl.style.transform = `translateX(${targetX}px)`

  }, [spinning, winIndex, spinId])

  return (
    <div style={{ position: 'relative', margin: '0 auto', maxWidth: 900, width: '100%' }}>
      <div style={{ position: 'absolute', top: -15, left: '50%', transform: 'translateX(-50%)', zIndex: 10, fontSize: 40, color: '#8b5cf6', filter: 'drop-shadow(0 0 10px #8b5cf6)', pointerEvents: 'none' }}>▼</div>
      
      <div ref={boxRef} style={{ overflow: 'hidden', border: '2px solid rgba(139, 92, 246, 0.3)', borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.5)', padding: `${size.pad}px 0`, boxShadow: 'inset 0 0 50px rgba(0,0,0,0.8)' }}>
        <div ref={stripRef} style={{ 
          display: 'flex', 
          gap: GAP, 
          width: 'max-content', 
          transform: 'translateX(0px)',
          willChange: 'transform' 
        }}>
          {strip.map((item, i) => <RouletteCard key={`${spinId}-${i}`} item={item} size={size} />)}
        </div>
      </div>
    </div>
  )
}

export default function CaseDetail({ caseId, onBack, session, profile, refreshProfile, onOpenAuth }) {
  const [caseData, setCaseData] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [buying, setBuying] = useState(false)

  const [count, setCount] = useState(1)
  const [rolls, setRolls] = useState(null)
  const [spinId, setSpinId] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const timerRef = useRef(null)

  const [actionLoading, setActionLoading] = useState(false)
  const [insertedItems, setInsertedItems] = useState([])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      clearTimeout(timerRef.current)
      setLoading(true); setError(null); setRolls(null); setSpinning(false); setShowResult(false)

      try {
        const { data: caseInfo, error: caseError } = await supabase.from('cases').select('*').eq('id', caseId).single()
        if (caseError) throw caseError

        const { data: itemsData } = await supabase.from('case_items').select('*').eq('case_id', caseId)

        if (cancelled) return
        setCaseData(caseInfo)
        setItems(itemsData || [])
      } catch (e) {
        if (!cancelled) setError(e?.message || 'Неизвестная ошибка')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchData()
    return () => { cancelled = true }
  }, [caseId])

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      return rarityOf(b).order - rarityOf(a).order || String(a.name).localeCompare(String(b.name), 'ru')
    })
  }, [items])

  const price = Number(caseData?.price) || 0
  const total = price * count
  const isEmpty = items.length === 0

  const handleOpenCase = async () => {
    if (!session || !profile) {
      if (onOpenAuth) onOpenAuth(); // Открываем модалку логина
      return;
    }
    if (spinning || buying || isEmpty) return
    if (profile.balance < total) return alert(`Недостаточно средств! Нужно ${total} ₽, у вас ${profile.balance} ₽.`)

    setBuying(true)

    try {
      const lanes = Array.from({ length: count }, () => {
        const won = pickWithChance(items)
        const winIndex = WIN_FROM + Math.floor(Math.random() * 5)
        
        const strip = Array.from({ length: STRIP_LEN }, () => pickWithChance(items))
        strip[winIndex] = won
        return { strip, winIndex, won }
      })
      const wonItems = lanes.map(l => l.won)

      const newBalance = profile.balance - total
      const newCasesOpened = (profile.total_cases_opened || 0) + count
      const newItemsReceived = (profile.total_items_received || 0) + count
      
      const gainedXp = count * 10
      const newXp = (profile.xp || 0) + gainedXp
      const { level: newLevel } = getLevelInfo(newXp)

      const { error: profileError } = await supabase.from('profiles').update({
        balance: newBalance,
        total_cases_opened: newCasesOpened,
        total_items_received: newItemsReceived,
        xp: newXp,
        level: newLevel
      }).eq('id', profile.id)

      if (profileError) throw new Error('Ошибка списания баланса: ' + profileError.message)

      const inventoryRows = wonItems.map(item => ({
        user_id: session.user.id,
        item_name: item.name,
        image_url: item.image_url,
        price: Number(item.price) || 0,
        rarity: item.rarity || 'common',
        is_upgraded: false
      }))
      
      const { data: insertedData, error: invError } = await supabase.from('inventory').insert(inventoryRows).select()
      
      if (invError) {
        console.error('ПОЛНАЯ ОШИБКА:', invError)
        alert('Ошибка сохранения в инвентарь: ' + invError.message)
      } else if (insertedData) {
        setInsertedItems(insertedData)
      }

      await supabase.from('activity_log').insert([{
        user_id: session.user.id,
        title: `Открыт кейс: ${caseData.title}`,
        description: `+${gainedXp} XP`,
        icon: '📦',
        color: '#8b5cf6'
      }])

      refreshProfile()
      setShowResult(false)
      setRolls(lanes)
      setSpinId((n) => n + 1)
      setSpinning(true)

      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        setSpinning(false)
        setShowResult(true)
        setBuying(false)
      }, SPIN_MS + 150)

    } catch (err) {
      console.error(err)
      alert(err.message)
      setBuying(false)
    }
  }

  const handleAction = async (action) => {
    if (actionLoading) return
    setActionLoading(true)

    try {
      if (action === 'keep') {
        setShowResult(false)
        setRolls(null)
      } 
      else if (action === 'sell') {
        const sellPrice = won.reduce((sum, item) => sum + (Number(item.price) || 0), 0)
        
        if (insertedItems.length > 0) {
          const idsToDelete = insertedItems.map(i => i.id)
          const { error: delError } = await supabase.from('inventory').delete().in('id', idsToDelete)
          if (delError) throw delError
        }

        const { data: p } = await supabase.from('profiles').select('balance').eq('id', profile.id).single()
        if (p) {
          const { error: balError } = await supabase.from('profiles').update({ balance: p.balance + sellPrice }).eq('id', profile.id)
          if (balError) throw balError
          
          await supabase.from('activity_log').insert([{
            user_id: session.user.id,
            title: `Продажа предметов`,
            description: `+${sellPrice} ₽`,
            icon: '💰',
            color: '#10b981'
          }])

          refreshProfile()
        }
        setShowResult(false)
        setRolls(null)
      }
    } catch (err) {
      console.error(err)
      alert('Ошибка: ' + err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const changeCount = (n) => {
    if (spinning) return
    setCount(n); 
    setRolls(null);
    setShowResult(false)
  }

  if (loading) return <p style={{ textAlign: 'center', marginTop: 50, color: '#aaa' }}>Загрузка кейса...</p>
  if (error) return <div style={{ textAlign: 'center', color: 'white', marginTop: 50 }}><p>Ошибка: {error}</p><button onClick={onBack}>Назад</button></div>

  const size = sizeFor(count)
  const won = rolls ? rolls.map((l) => l.won) : []
  const single = won.length === 1

  return (
    <div style={{ maxWidth: 1000, margin: '40px auto', padding: '0 20px', color: 'white' }}>
      
      <style>{`
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-15px); }
          100% { transform: translateY(0px); }
        }
        @keyframes popIn {
          0% { opacity: 0; transform: scale(0.8); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#a1a1aa', cursor: 'pointer', fontSize: 16, marginBottom: 20 }}>← Назад к кейсам</button>

      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: '0 0 10px 0' }}>{caseData?.title}</h1>
        <p style={{ color: '#a1a1aa' }}>{caseData?.description}</p>
      </div>

      {isEmpty ? (
        <div style={{ textAlign: 'center', padding: '60px 0', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px dashed rgba(255,255,255,0.1)' }}>
          <span style={{ fontSize: '60px', display: 'block', marginBottom: '20px' }}>🕸️</span>
          <h2 style={{ margin: '0 0 10px 0', color: '#a1a1aa' }}>В этом кейсе пока нет предметов</h2>
        </div>
      ) : (
        <>
          {rolls ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingTop: 15 }}>
              {rolls.map((lane, i) => <Roulette key={`${spinId}-${i}`} strip={lane.strip} winIndex={lane.winIndex} spinning={spinning} size={size} spinId={spinId} />)}
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '350px', margin: '40px 0' }}>
              {caseData?.image_url ? (
                <img 
                  src={caseData.image_url} 
                  alt={caseData.title} 
                  style={{ width: '100%', maxWidth: '350px', objectFit: 'contain', filter: 'drop-shadow(0 0 40px rgba(139, 92, 246, 0.5))', animation: 'float 3s ease-in-out infinite' }} 
                />
              ) : (
                <div style={{ fontSize: '140px', filter: 'drop-shadow(0 0 40px rgba(139, 92, 246, 0.5))', animation: 'float 3s ease-in-out infinite' }}>📦</div>
              )}
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: 40 }}>
            <div style={{ color: '#a1a1aa', fontSize: 14, marginBottom: 10 }}>Сколько кейсов открыть</div>
            <div style={{ display: 'inline-flex', gap: 8, marginBottom: 24 }}>
              {Array.from({ length: MAX_COUNT }, (_, i) => i + 1).map((n) => {
                const active = n === count
                return (
                  <button key={n} onClick={() => changeCount(n)} disabled={spinning} style={{ width: 44, height: 44, borderRadius: 10, fontSize: 16, fontWeight: 700, color: 'white', border: `1px solid ${active ? '#8b5cf6' : 'rgba(255,255,255,0.15)'}`, backgroundColor: active ? '#8b5cf6' : 'rgba(255,255,255,0.04)', opacity: spinning && !active ? 0.4 : 1, cursor: spinning ? 'not-allowed' : 'pointer', transition: 'all 0.2s' }}>{n}</button>
                )
              })}
            </div>
            <div>
              <button 
                onClick={handleOpenCase} 
                disabled={spinning || buying} 
                style={{ 
                  padding: '16px 60px', fontSize: 20, fontWeight: 800, 
                  backgroundColor: (!session) ? '#8b5cf6' : ((spinning || buying) ? '#4c1d95' : '#8b5cf6'), 
                  color: 'white', border: 'none', borderRadius: 12, 
                  cursor: (spinning || buying) ? 'not-allowed' : 'pointer', 
                  boxShadow: (spinning || buying) ? 'none' : '0 0 30px rgba(139, 92, 246, 0.5)', 
                  transition: 'all 0.2s' 
                }}
              >
                {!session 
                  ? '🔒 Войти, чтобы открыть' 
                  : (spinning ? 'Открывается...' : buying ? 'Списание...' : `Открыть${count > 1 ? ` ×${count}` : ''} за ${total.toLocaleString('ru-RU')} ₽`)
                }
              </button>
            </div>
          </div>
        </>
      )}

      <div style={{ marginTop: 70 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 20px 0' }}>Что внутри кейса <span style={{ color: '#a1a1aa', fontSize: 16, fontWeight: 400 }}>({items.length})</span></h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 16 }}>
          {sortedItems.map((item, i) => {
            const r = rarityOf(item)
            return (
              <div key={item.id ?? i} style={{ backgroundColor: '#1a1a24', borderRadius: 12, border: `2px solid ${r.border}`, padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                <ItemImage src={item.image_url} alt={item.name} size={90} marginBottom={10} />
                <div style={{ fontSize: 14, fontWeight: 'bold' }}>{item.name}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: r.color, marginTop: 4 }}>{r.label}</div>
              </div>
            )
          })}
        </div>
      </div>

      {showResult && won.length > 0 && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,2,10,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(10px)', padding: 20 }}>
          <div style={{ 
            backgroundColor: '#0d0714', 
            padding: '40px', 
            borderRadius: '32px', 
            textAlign: 'center', 
            border: '1px solid rgba(139, 92, 246, 0.4)', 
            maxWidth: single ? 450 : 850, 
            width: '100%', 
            position: 'relative',
            animation: 'popIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
            boxShadow: '0 20px 80px rgba(0, 0, 0, 0.8), 0 0 50px rgba(139, 92, 246, 0.15)'
          }}>
            
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '80%', height: '80%', background: 'radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

            <h2 style={{ color: 'white', marginTop: 0, marginBottom: 10, fontSize: 32, fontWeight: 900, position: 'relative', zIndex: 1, textShadow: '0 0 20px rgba(139, 92, 246, 0.5)' }}>
              🎉 Вы получили:
            </h2>
            <p style={{ color: '#a1a1aa', marginBottom: 30, position: 'relative', zIndex: 1 }}>Отличный дроп! Забирай или продавай.</p>
            
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginBottom: 40, position: 'relative', zIndex: 1 }}>
              {won.map((item, i) => {
                const r = rarityOf(item)
                return (
                  <div key={i} style={{ 
                    flex: single ? '1 1 100%' : '0 0 160px', 
                    padding: single ? 20 : 14, 
                    backgroundColor: 'rgba(255,255,255,0.03)', 
                    borderRadius: 16, 
                    border: `2px solid ${r.order < 3 ? r.color : 'rgba(255,255,255,0.1)'}`,
                    boxShadow: r.order < 3 ? `0 0 20px ${r.color}44` : 'none',
                    display: 'flex', flexDirection: 'column', alignItems: 'center'
                  }}>
                    <ItemImage src={item.image_url} alt={item.name} size={single ? 120 : 80} marginBottom={single ? 15 : 10} />
                    <h3 style={{ margin: 0, fontSize: single ? 24 : 15, color: 'white', fontWeight: 'bold' }}>{item.name}</h3>
                    <p style={{ color: r.order < 3 ? r.color : '#a855f7', fontWeight: '900', margin: '5px 0 0 0', fontSize: single ? 16 : 13, letterSpacing: '0.5px', textTransform: 'uppercase' }}>{r.label}</p>
                  </div>
                )
              })}
            </div>

            <div style={{ display: 'flex', gap: 15, flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
              <button 
                onClick={() => handleAction('keep')} 
                disabled={actionLoading} 
                style={{ 
                  flex: '1 1 200px', padding: '18px', 
                  backgroundColor: 'transparent', 
                  color: '#c4b5fd', 
                  border: '2px solid #8b5cf6', 
                  borderRadius: 16, fontSize: 16, fontWeight: '800', 
                  cursor: actionLoading ? 'not-allowed' : 'pointer', 
                  transition: 'all 0.2s' 
                }}
                onMouseOver={(e) => { if(!actionLoading) e.currentTarget.style.backgroundColor = 'rgba(139, 92, 246, 0.15)' }}
                onMouseOut={(e) => { if(!actionLoading) e.currentTarget.style.backgroundColor = 'transparent' }}
              >
                🎒 Оставить в профиле
              </button>
              
              <button 
                onClick={() => handleAction('sell')} 
                disabled={actionLoading} 
                style={{ 
                  flex: '1 1 200px', padding: '18px', 
                  backgroundColor: '#10b981', 
                  color: 'white', border: 'none', borderRadius: 16, fontSize: 16, fontWeight: '800', 
                  cursor: actionLoading ? 'not-allowed' : 'pointer', 
                  boxShadow: '0 8px 25px rgba(16, 185, 129, 0.4)', 
                  transition: 'all 0.2s' 
                }}
                onMouseOver={(e) => { if(!actionLoading) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.backgroundColor = '#059669' } }}
                onMouseOut={(e) => { if(!actionLoading) { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.backgroundColor = '#10b981' } }}
              >
                💰 Продать за {won.reduce((s, i) => s + (Number(i.price) || 0), 0).toLocaleString('ru-RU')} ₽
              </button>
            </div>
            
            {actionLoading && <p style={{ color: '#8b5cf6', marginTop: 20, fontSize: 14, fontWeight: 'bold' }}>Секунду...</p>}
          </div>
        </div>
      )}

    </div>
  )
}