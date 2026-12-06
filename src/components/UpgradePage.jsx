import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

const getRarityColor = (rarity) => {
  switch (rarity) {
    case 'legendary': return '#fbbf24'
    case 'epic': return '#a855f7'
    case 'rare': return '#3b82f6'
    default: return '#a1a1aa'
  }
}

export default function UpgradePage({ profile, refreshProfile, onOpenAuth }) {
  const [inventory, setInventory] = useState([])
  const [supplierItems, setSupplierItems] = useState([])
  const [loading, setLoading] = useState(true)

  const [myItem, setMyItem] = useState(null)
  const [targetItem, setTargetItem] = useState(null)
  
  const [activeMultiplier, setActiveMultiplier] = useState(null)
  const [isSpinning, setIsSpinning] = useState(false)
  const [result, setResult] = useState(null)
  const [arrowRotation, setArrowRotation] = useState(0)
  
  const [isShaking, setIsShaking] = useState(false)
  const [flash, setFlash] = useState(false)
  const [filterInv, setFilterInv] = useState('all')

  useEffect(() => {
    async function fetchData() {
      setLoading(true)

      try {
        // 1. Загружаем ВИТРИНУ (доступна всем, даже гостям)
        const { data: supData, error: supError } = await supabase
          .from('supplier_products')
          .select('*')
          .eq('status', 'approved')

        if (supError) throw supError
        setSupplierItems((supData || []).sort((a, b) => b.price - a.price))

        // 2. Загружаем ИНВЕНТАРЬ (только если пользователь залогинен)
        if (profile?.id) {
          const { data: invData, error: invError } = await supabase
            .from('inventory')
            .select('*')
            .eq('user_id', profile.id)
            .eq('is_upgraded', false)

          if (invError) throw invError
          setInventory((invData || []).sort((a, b) => b.price - a.price))
        }
      } catch (err) {
        console.error('Ошибка загрузки данных:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [profile])

  useEffect(() => {
    setTargetItem(null)
    setActiveMultiplier(null)
  }, [myItem])

  const getChance = () => {
    if (!myItem || !targetItem) return 0
    const price1 = Number(myItem.price || 0)
    const price2 = Number(targetItem.price || 0)
    if (price1 === 0 || price2 === 0) return 0
    
    let chance = (price1 / price2) * 100
    if (chance > 99) chance = 99
    return Number(chance.toFixed(2))
  }

  const currentChance = getChance()

  const handleMultiplier = (mult) => {
    if (!myItem) return
    setActiveMultiplier(mult)

    const targetPrice = Number(myItem.price) * mult
    
    const available = supplierItems.filter(item => Number(item.price) > Number(myItem.price))
    
    if (available.length === 0) {
      alert('В витрине нет предметов дороже вашего!')
      return
    }

    const closest = available.reduce((prev, curr) => {
      return (Math.abs(curr.price - targetPrice) < Math.abs(prev.price - targetPrice) ? curr : prev)
    })

    setTargetItem(closest)
  }

  // Моментальная продажа без подтверждения
  const quickSell = async (e, item) => {
    e.stopPropagation()
    if (isSpinning) return

    try {
      const { error } = await supabase.from('inventory').delete().eq('id', item.id)
      if (error) throw error

      const { data: p } = await supabase.from('profiles').select('balance').eq('id', profile.id).single()
      if (p) {
        await supabase.from('profiles').update({ balance: p.balance + Number(item.price) }).eq('id', profile.id)
        refreshProfile()
        setInventory(prev => prev.filter(i => i.id !== item.id))
        if (myItem?.id === item.id) setMyItem(null)
      }
    } catch (err) {
      alert('Ошибка продажи: ' + err.message)
    }
  }

  const handleUpgrade = async () => {
    if (!myItem || !targetItem || isSpinning) return
    
    setIsSpinning(true)
    setResult(null)

    const winChance = currentChance
    const isWin = Math.random() * 100 <= winChance
    
    let targetDeg = 0
    if (isWin) {
      targetDeg = Math.random() * (winChance / 100 * 360)
    } else {
      targetDeg = (winChance / 100 * 360) + Math.random() * ((100 - winChance) / 100 * 360)
    }

    const totalRotation = arrowRotation + 1800 + targetDeg
    setArrowRotation(totalRotation)

    setTimeout(async () => {
      try {
        if (isWin) {
          setFlash(true)
          setTimeout(() => setFlash(false), 500)

          const { error: delError } = await supabase.from('inventory').delete().eq('id', myItem.id)
          if (delError) throw delError

          const { data: newItemData, error: insError } = await supabase.from('inventory').insert([{
            user_id: profile.id,
            item_name: targetItem.name,
            price: targetItem.price,
            image_url: targetItem.images?.[0] || null,
            rarity: targetItem.rarity || 'common',
            is_upgraded: false
          }]).select().single()

          if (insError) throw insError

          setInventory(prev => {
            const filtered = prev.filter(i => i.id !== myItem.id)
            return [newItemData, ...filtered].sort((a, b) => b.price - a.price)
          })

          setResult({ success: true, item: targetItem })
        } else {
          setIsShaking(true)
          setTimeout(() => setIsShaking(false), 500)

          const { error: delError } = await supabase.from('inventory').delete().eq('id', myItem.id)
          if (delError) throw delError
          
          setInventory(prev => prev.filter(i => i.id !== myItem.id))
          setResult({ success: false, item: myItem })
        }

        setMyItem(null)
        setTargetItem(null)
        setActiveMultiplier(null)
        
      } catch (err) {
        console.error('Ошибка при апгрейде:', err)
        alert('Ошибка при апгрейде: ' + err.message)
      } finally {
        setIsSpinning(false)
        setTimeout(() => setArrowRotation(0), 500)
      }
    }, 4000)
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: '#a855f7', fontSize: '24px', fontFamily: "'Montserrat', sans-serif" }}>
      <div style={{ animation: 'pulse 1.5s infinite' }}>Загрузка...</div>
    </div>
  )

  const winAngle = (currentChance / 100) * 360
  const winColor = currentChance > 50 ? '#10b981' : '#a855f7' 

  const filteredInventory = inventory.filter(item => filterInv === 'all' || item.rarity === filterInv)
  
  const filteredSupplierItems = supplierItems.filter(item => {
    if (!myItem) return true
    return Number(item.price) > Number(myItem.price)
  })

  // Вспомогательный компонент для отображения выбранного предмета (Слева/Справа)
  const SelectedItemBox = ({ item, type, onClick }) => (
    <div 
      className="glass-panel" 
      style={{ 
        flex: 1, height: '320px', borderRadius: '24px', display: 'flex', flexDirection: 'column', 
        alignItems: 'center', justifyContent: 'center', cursor: onClick ? 'pointer' : 'default', 
        position: 'relative', overflow: 'hidden',
        border: item ? `2px solid ${getRarityColor(item.rarity)}44` : '2px dashed rgba(255,255,255,0.1)',
        background: item ? `radial-gradient(circle at 50% 50%, ${getRarityColor(item.rarity)}22 0%, transparent 70%)` : 'rgba(20, 15, 30, 0.6)'
      }}
      onClick={onClick}
    >
      {item ? (
        <>
          <img 
            src={(item.image_url || item.images?.[0]) || 'https://via.placeholder.com/150'} 
            alt={item.item_name || item.name} 
            style={{ width: '150px', height: '150px', objectFit: 'contain', marginBottom: '20px', filter: `drop-shadow(0 0 20px ${getRarityColor(item.rarity)}88)` }} 
          />
          <h3 style={{ margin: 0, fontSize: '20px', color: 'white', textAlign: 'center', padding: '0 20px' }}>
            {item.item_name || item.name}
          </h3>
          <p style={{ margin: '8px 0 0', color: getRarityColor(item.rarity), fontWeight: 'bold', fontSize: '18px' }}>
            {item.price} ₽
          </p>
          
          <div style={{ 
            position: 'absolute', bottom: '15px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.6)', padding: '4px 12px', borderRadius: '12px', fontSize: '12px', color: '#ccc'
          }}>
            {type === 'my' ? 'Ваш предмет' : 'Цель'}
          </div>
        </>
      ) : (
        <div style={{ textAlign: 'center', color: '#666' }}>
          <div style={{ fontSize: '80px', marginBottom: '10px', opacity: 0.3 }}>
            {type === 'my' ? '📦' : '🎯'}
          </div>
          <h3 style={{ margin: 0, fontSize: '18px', color: '#888' }}>
            {type === 'my' ? 'Выберите свой предмет' : 'Выберите цель'}
          </h3>
        </div>
      )}
    </div>
  )

  return (
    <div style={{ 
      maxWidth: '1400px', margin: '40px auto', padding: '0 20px', color: 'white', 
      fontFamily: "'Inter', sans-serif", minHeight: '100vh',
      animation: isShaking ? 'shake 0.5s' : 'none'
    }}>
      
      <style>{`
        @keyframes pulse { 0% { opacity: 0.5; } 50% { opacity: 1; } 100% { opacity: 0.5; } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes shake { 0%, 100% { transform: translateX(0); } 10%, 30%, 50%, 70%, 90% { transform: translateX(-10px); } 20%, 40%, 60%, 80% { transform: translateX(10px); } }
        @keyframes flash { 0% { opacity: 1; } 100% { opacity: 0; } }
        
        .glass-panel {
          background: rgba(20, 15, 30, 0.6);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(168, 85, 247, 0.2);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        }
        .item-card { transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); }
        .item-card:hover { transform: translateY(-4px) scale(1.02); z-index: 10; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255,255,255,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(168, 85, 247, 0.3); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(168, 85, 247, 0.6); }
        
        .neon-pointer {
          filter: drop-shadow(0 0 10px ${winColor}) drop-shadow(0 0 20px ${winColor});
          transition: all 0.3s;
        }
      `}</style>

      {flash && <div style={{ position: 'fixed', inset: 0, backgroundColor: 'white', zIndex: 9999, animation: 'flash 0.5s forwards', pointerEvents: 'none' }} />}

      <h1 style={{ textAlign: 'center', fontFamily: "'Montserrat', sans-serif", fontSize: '42px', fontWeight: '900', marginBottom: '30px' }}>
        <span style={{ color: '#fff' }}>UP</span>
        <span style={{ color: '#a855f7', textShadow: '0 0 20px rgba(168, 85, 247, 0.6)', display: 'inline-block', transform: 'skewX(-10deg)' }}>GRADE</span>
      </h1>

      {/* ================= ВЕРХНЯЯ ЧАСТЬ: АПГРЕЙДЕР ================= */}
      <div style={{ display: 'flex', gap: '20px', alignItems: 'stretch', justifyContent: 'center', marginBottom: '30px', flexWrap: 'wrap' }}>
        
        {/* Левая плашка (Мой предмет) */}
        <SelectedItemBox item={myItem} type="my" />

        {/* Центр (Рулетка) */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '340px' }}>
          
          <div style={{ position: 'relative', width: '320px', height: '320px', marginBottom: '20px' }}>
            <div style={{ 
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: '340px', height: '340px', borderRadius: '50%',
              background: `radial-gradient(circle, ${winColor}33 0%, transparent 60%)`,
              filter: 'blur(20px)', zIndex: 0, transition: 'background 0.5s'
            }} />

            <div style={{
              width: '100%', height: '100%', borderRadius: '50%', position: 'relative', zIndex: 1,
              background: `conic-gradient(${winColor} 0deg, ${winColor} ${winAngle}deg, #151020 ${winAngle}deg, #151020 360deg)`,
              padding: '8px', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8), 0 0 40px rgba(0,0,0,0.6)'
            }}>
              <div style={{
                width: '100%', height: '100%', borderRadius: '50%',
                background: '#0a0512', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                border: '2px solid rgba(255,255,255,0.03)', position: 'relative', zIndex: 1,
                boxShadow: 'inset 0 0 50px rgba(0,0,0,0.9)'
              }}>
                {Array.from({ length: 60 }).map((_, i) => {
                  const isFifth = i % 5 === 0;
                  return (
                    <div key={i} style={{
                      position: 'absolute', top: '50%', left: '50%',
                      width: isFifth ? '3px' : '1px', height: isFifth ? '10px' : '4px',
                      background: isFifth ? winColor : 'rgba(255,255,255,0.1)',
                      transform: `translate(-50%, -50%) rotate(${i * 6}deg) translateY(-138px)`,
                      borderRadius: '2px', zIndex: 2, boxShadow: isFifth ? `0 0 5px ${winColor}` : 'none'
                    }} />
                  )
                })}

                <div style={{ textAlign: 'center', transform: isSpinning ? 'scale(0.95)' : 'scale(1)', transition: 'transform 0.3s', zIndex: 3 }}>
                  <h2 style={{ margin: 0, fontSize: '64px', lineHeight: 1, color: '#fff', fontFamily: "'Montserrat', sans-serif", textShadow: `0 0 30px ${winColor}` }}>
                    {isSpinning ? '??' : `${currentChance}%`}
                  </h2>
                  <span style={{ fontSize: '12px', color: '#9ca3af', letterSpacing: '6px', marginTop: '8px', display: 'block', fontWeight: 'bold' }}>ШАНС</span>
                </div>
              </div>
            </div>

            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              transform: `rotate(${arrowRotation}deg)`,
              transition: isSpinning ? 'transform 4s cubic-bezier(0.1, 0.8, 0.1, 1)' : 'none',
              zIndex: 10, pointerEvents: 'none'
            }}>
              <div className="neon-pointer" style={{
                position: 'absolute', top: '-14px', left: '50%', transform: 'translateX(-50%)',
                width: '32px', height: '24px', background: winColor, clipPath: 'polygon(50% 100%, 0 0, 100% 0)' 
              }} />
            </div>
          </div>

          {/* Множители */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '15px' }}>
            {[2, 5, 10].map(mult => (
              <button
                key={mult}
                onClick={() => handleMultiplier(mult)}
                disabled={!myItem || isSpinning}
                style={{
                  padding: '6px 16px', background: activeMultiplier === mult ? 'rgba(168, 85, 247, 0.4)' : 'rgba(255,255,255,0.05)',
                  color: activeMultiplier === mult ? '#fff' : (myItem ? '#aaa' : '#555'),
                  border: `1px solid ${activeMultiplier === mult ? '#a855f7' : 'rgba(255,255,255,0.1)'}`,
                  borderRadius: '12px', fontSize: '14px', fontWeight: 'bold', 
                  cursor: (!myItem || isSpinning) ? 'not-allowed' : 'pointer', transition: 'all 0.2s', opacity: !myItem ? 0.5 : 1
                }}
              >
                x{mult}
              </button>
            ))}
          </div>

          <button
            onClick={handleUpgrade}
            disabled={!myItem || !targetItem || isSpinning}
            style={{
              width: '100%', maxWidth: '340px', padding: '18px 0', fontSize: '20px', fontWeight: '900',
              background: (!myItem || !targetItem || isSpinning) ? '#27272a' : 'linear-gradient(135deg, #a855f7, #7e22ce)',
              color: (!myItem || !targetItem || isSpinning) ? '#52525b' : '#fff',
              border: 'none', borderRadius: '16px', 
              cursor: (!myItem || !targetItem || isSpinning) ? 'not-allowed' : 'pointer',
              boxShadow: (!myItem || !targetItem || isSpinning) ? 'none' : '0 10px 30px rgba(168, 85, 247, 0.4)',
              transition: 'all 0.2s', fontFamily: "'Montserrat', sans-serif", textTransform: 'uppercase', letterSpacing: '1px',
            }}
          >
            {isSpinning ? 'Крутится...' : 'Улучшить'}
          </button>

          {result && !isSpinning && (
            <div style={{ 
              marginTop: '15px', padding: '10px 20px', borderRadius: '12px', fontWeight: 'bold',
              background: result.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: result.success ? '#10b981' : '#ef4444',
              border: `1px solid ${result.success ? '#10b981' : '#ef4444'}`,
              textAlign: 'center', animation: 'fadeIn 0.5s', fontSize: '14px'
            }}>
              {result.success ? `🎉 Вы получили ${result.item.name}!` : `💀 Предмет сгорел...`}
            </div>
          )}
        </div>

        {/* Правая плашка (Цель) */}
        <SelectedItemBox item={targetItem} type="target" />
      </div>

      {/* ================= НИЖНЯЯ ЧАСТЬ: ИНВЕНТАРЬ И МАГАЗИН ================= */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
        
        {/* ЛЕВАЯ КОЛОНКА: ИНВЕНТАРЬ */}
        <div className="glass-panel" style={{ borderRadius: '24px', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', color: '#e5e7eb', fontWeight: '600' }}>Мой инвентарь</h3>
            <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#d8b4fe', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>
              {inventory.length} шт.
            </span>
          </div>
          
          <div style={{ display: 'flex', gap: '6px', marginBottom: '15px', flexWrap: 'wrap' }}>
            {['all', 'legendary', 'epic', 'rare', 'common'].map(r => (
              <button 
                key={r} onClick={() => setFilterInv(r)}
                style={{
                  padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                  background: filterInv === r ? getRarityColor(r) : 'rgba(255,255,255,0.05)',
                  color: filterInv === r ? '#000' : '#aaa', border: 'none', transition: 'all 0.2s'
                }}
              >
                {r === 'all' ? 'ВСЕ' : r.toUpperCase()}
              </button>
            ))}
          </div>

          {!profile ? (
             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', background: 'rgba(0,0,0,0.2)', borderRadius: '16px' }}>
                <h2 style={{ fontSize: '20px', marginBottom: '10px' }}>Вы не авторизованы</h2>
                <p style={{ color: '#aaa', marginBottom: '20px' }}>Войдите, чтобы открыть инвентарь</p>
                <button onClick={onOpenAuth} style={{ padding: '12px 30px', background: '#fbbf24', color: '#000', fontWeight: 'bold', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>
                  Войти
                </button>
             </div>
          ) : (
            <div className="custom-scrollbar" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px', maxHeight: '350px', overflowY: 'auto', paddingRight: '8px' }}>
              {filteredInventory.map(item => {
                const isSelected = myItem?.id === item.id
                const rColor = getRarityColor(item.rarity)
                return (
                  <div 
                    key={item.id} className="item-card" onClick={() => !isSpinning && setMyItem(item)}
                    style={{
                      padding: '10px 6px', borderRadius: '12px', cursor: 'pointer', textAlign: 'center',
                      background: isSelected ? 'rgba(168, 85, 247, 0.15)' : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${isSelected ? '#a855f7' : 'rgba(255,255,255,0.05)'}`,
                      position: 'relative'
                    }}
                  >
                    {!isSpinning && (
                      <button 
                        onClick={(e) => quickSell(e, item)} title="Моментальная продажа"
                        style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(0,0,0,0.5)', border: 'none', color: '#10b981', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}
                      >
                        💸
                      </button>
                    )}
                    <div style={{ height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '8px' }}>
                      <img src={item.image_url || 'https://via.placeholder.com/60'} alt={item.item_name} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                    </div>
                    <div style={{ fontSize: '11px', fontWeight: '600', color: '#e5e7eb', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.item_name}</div>
                    <div style={{ fontSize: '12px', color: rColor, fontWeight: '800', marginTop: '2px' }}>{item.price} ₽</div>
                  </div>
                )
              })}
              {filteredInventory.length === 0 && <p style={{ color: '#6b7280', gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0' }}>Нет предметов</p>}
            </div>
          )}
        </div>

        {/* ПРАВАЯ КОЛОНКА: ВИТРИНА */}
        <div className="glass-panel" style={{ borderRadius: '24px', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', color: '#e5e7eb', fontWeight: '600' }}>Витрина</h3>
            <span style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#d8b4fe', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>
              {filteredSupplierItems.length} доступно
            </span>
          </div>
          
          {!myItem && (
            <div style={{ padding: '8px', background: 'rgba(250,204,21,0.1)', color: '#fde047', borderRadius: '8px', fontSize: '12px', marginBottom: '10px', textAlign: 'center', border: '1px solid rgba(250,204,21,0.3)' }}>
              Выберите свой предмет, чтобы увидеть цели.
            </div>
          )}

          <div className="custom-scrollbar" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '10px', maxHeight: '350px', overflowY: 'auto', paddingRight: '8px' }}>
            {filteredSupplierItems.map(item => {
              const isSelected = targetItem?.id === item.id
              const rColor = getRarityColor(item.rarity)
              return (
                <div 
                  key={item.id} className="item-card"
                  onClick={() => { if (!isSpinning) { setTargetItem(item); setActiveMultiplier(null); } }}
                  style={{
                    padding: '10px 6px', borderRadius: '12px', cursor: 'pointer', textAlign: 'center',
                    background: isSelected ? 'rgba(168, 85, 247, 0.15)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${isSelected ? '#a855f7' : 'rgba(255,255,255,0.05)'}`,
                  }}
                >
                  <div style={{ height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '8px' }}>
                    <img src={item.images?.[0] || 'https://via.placeholder.com/60'} alt={item.name} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: '600', color: '#e5e7eb', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                  <div style={{ fontSize: '12px', color: rColor, fontWeight: '800', marginTop: '2px' }}>{item.price} ₽</div>
                </div>
              )
            })}
            {filteredSupplierItems.length === 0 && myItem && <p style={{ color: '#6b7280', gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0' }}>Нет предметов дороже вашего</p>}
            {filteredSupplierItems.length === 0 && !myItem && <p style={{ color: '#6b7280', gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0' }}>В витрине пока нет предметов</p>}
          </div>
        </div>

      </div>
    </div>
  )
}