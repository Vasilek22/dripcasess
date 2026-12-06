import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

// Функция расчета уровня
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

// Статусы доставки для отображения
const DELIVERY_STATUS = {
  new: { label: 'Ожидает подтверждения', color: '#fde047', icon: '⏳' },
  accepted: { label: 'Собирается', color: '#60a5fa', icon: '📦' },
  ready: { label: 'Готов к отправке', color: '#a855f7', icon: '✅' },
  shipped: { label: 'В пути', color: '#f59e0b', icon: '🚚' },
  delivered: { label: 'Доставлен', color: '#10b981', icon: '🎉' },
  cancelled: { label: 'Отменён (вещи возвращены)', color: '#ef4444', icon: '↩️' },
  rejected: { label: 'Отклонён (вещи возвращены)', color: '#ef4444', icon: '↩️' }
}

export default function Profile({ session, profile, onLogout, refreshProfile }) {
  const [inventory, setInventory] = useState([])
  const [activities, setActivities] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  // Вкладки
  const [activeTab, setActiveTab] = useState('inventory') // inventory | orders

  // Состояния для оформления доставки
  const [isSelectingMode, setIsSelectingMode] = useState(false)
  const [selectedItems, setSelectedItems] = useState([])
  const [showAddressModal, setShowAddressModal] = useState(false)
  const [addressData, setAddressData] = useState({ name: '', phone: '', address: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Состояния для продажи
  const [itemToSell, setItemToSell] = useState(null)
  const [isSelling, setIsSelling] = useState(false)

  const fetchData = async () => {
    if (!session) return
    try {
      const { data: invData } = await supabase
        .from('inventory')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
      setInventory(invData || [])

      const { data: actData } = await supabase
        .from('activity_log')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(5)
      setActivities(actData || [])

      const { data: ordData } = await supabase
        .from('supplier_orders')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
      setOrders(ordData || [])

    } catch (error) {
      console.error('Ошибка загрузки данных профиля:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [session])

  if (!session) return null

  const joinDate = session.user.created_at 
    ? new Date(session.user.created_at).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
    : 'сегодня'

  const firstLetter = session.user.email[0].toUpperCase()

  const cardStyle = {
    backgroundColor: 'rgba(20, 15, 30, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: '16px',
    padding: '24px',
    position: 'relative',
    overflow: 'hidden',
    backdropFilter: 'blur(10px)',
    boxShadow: '0 4px 30px rgba(0, 0, 0, 0.3)'
  }

  const btnStyle = {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
    fontSize: '14px'
  }

  const totalXp = profile?.xp || 0;
  const { level: currentLevel, currentLevelXp, nextLevelXp } = getLevelInfo(totalXp);
  
  const xpIntoCurrentLevel = totalXp - currentLevelXp;
  const xpNeededForNext = nextLevelXp - currentLevelXp;
  const xpPercentage = Math.min((xpIntoCurrentLevel / xpNeededForNext) * 100, 100);

  const toggleSelection = (item) => {
    setSelectedItems(prev => {
      const isSelected = prev.find(i => i.id === item.id)
      if (isSelected) return prev.filter(i => i.id !== item.id)
      return [...prev, item]
    })
  }

  const selectedTotal = selectedItems.reduce((sum, item) => sum + Number(item.price), 0)
  const canCheckout = selectedTotal >= 3000

  // Продажа предмета
  const confirmSell = async () => {
    if (!itemToSell) return
    setIsSelling(true)
    try {
      const { error: delError } = await supabase.from('inventory').delete().eq('id', itemToSell.id)
      if (delError) throw delError

      const { data: p } = await supabase.from('profiles').select('balance').eq('id', session.user.id).single()
      if (p) {
        await supabase.from('profiles').update({ balance: (p.balance || 0) + Number(itemToSell.price) }).eq('id', session.user.id)
        
        await supabase.from('activity_log').insert([{
          user_id: session.user.id,
          title: `Продажа предмета`,
          description: `+${itemToSell.price} ₽`,
          icon: '💰',
          color: '#10b981'
        }])
        
        if (refreshProfile) refreshProfile()
        setInventory(prev => prev.filter(i => i.id !== itemToSell.id))
        setSelectedItems(prev => prev.filter(i => i.id !== itemToSell.id))
      }
    } catch (err) {
      alert('Ошибка продажи: ' + err.message)
    } finally {
      setIsSelling(false)
      setItemToSell(null)
    }
  }

  const handleCheckoutSubmit = async () => {
    if (!addressData.name || !addressData.phone || !addressData.address) {
      alert('Пожалуйста, заполните все поля')
      return
    }
    if (selectedTotal < 3000) {
      alert('Минимальная сумма для заказа 3000 ₽')
      return
    }

    setIsSubmitting(true)

    try {
      const newOrders = selectedItems.map(item => ({
        user_id: session.user.id,
        supplier_id: null,
        product_name: item.item_name,
        product_image: item.image_url,
        price: Number(item.price),
        qty: 1,
        size: 'OS',
        recipient: addressData.name,
        address: addressData.address,
        phone: addressData.phone,
        status: 'new',
        tracking: null,
        rarity: item.rarity || 'common',
        comment: `Доставка 500 ₽. Сумма вещей: ${selectedTotal} ₽`
      }))

      const { data: inserted, error: ordError } = await supabase.from('supplier_orders').insert(newOrders).select()
      if (ordError) throw new Error(`Ошибка БД: ${ordError.message} (Код: ${ordError.code})`)

      const ids = selectedItems.map(i => i.id)
      const { error: delError } = await supabase.from('inventory').delete().in('id', ids)
      if (delError) throw delError

      await supabase.from('activity_log').insert([{
        user_id: session.user.id,
        title: 'Оформлен заказ на доставку',
        description: `${selectedItems.length} шт. на сумму ${selectedTotal} ₽`,
        icon: '📦',
        color: '#8b5cf6'
      }])

      alert('Заказ успешно оформлен! Ожидайте доставку.')
      setShowAddressModal(false)
      setIsSelectingMode(false)
      setSelectedItems([])
      setInventory(prev => prev.filter(i => !ids.includes(i.id)))
      setOrders(prev => [...inserted, ...prev])
      setActiveTab('orders')
    } catch (err) {
      alert('Ошибка оформления: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Компонент карточки предмета
  const ItemCard = ({ item }) => {
    const isSelected = selectedItems.some(i => i.id === item.id)
    return (
      <div 
        onClick={() => isSelectingMode && toggleSelection(item)}
        style={{ 
          backgroundColor: 'rgba(255,255,255,0.03)', 
          borderRadius: '12px', 
          padding: '12px', 
          textAlign: 'center', 
          border: isSelected ? '2px solid #a855f7' : '1px solid rgba(255,255,255,0.05)',
          transition: 'transform 0.2s, boxShadow 0.2s, border 0.2s',
          cursor: isSelectingMode ? 'pointer' : 'default',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}
        onMouseOver={(e) => {
          if (!isSelectingMode) {
            e.currentTarget.style.transform = 'translateY(-5px)'
            e.currentTarget.style.boxShadow = '0 10px 20px rgba(139, 92, 246, 0.2)'
          }
        }}
        onMouseOut={(e) => {
          if (!isSelectingMode) {
            e.currentTarget.style.transform = 'translateY(0)'
            e.currentTarget.style.boxShadow = 'none'
          }
        }}
      >
        {isSelected && (
          <div style={{ position: 'absolute', top: 8, right: 8, background: '#a855f7', color: 'white', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, zIndex: 2 }}>✓</div>
        )}

        <div>
          <div style={{ height: '110px', borderRadius: '8px', overflow: 'hidden', marginBottom: '12px', backgroundColor: 'rgba(0,0,0,0.2)' }}>
            <img 
              src={item.image_url || 'https://via.placeholder.com/150'} 
              alt={item.item_name} 
              style={{ width: '100%', height: '100%', objectFit: 'contain' }} 
            />
          </div>
          <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff' }}>
            {item.item_name}
          </div>
          <div style={{ fontSize: '15px', color: '#a855f7', fontWeight: '800', marginBottom: '10px' }}>
            {item.price} ₽
          </div>
        </div>

        {!isSelectingMode && (
          <button 
            onClick={(e) => { e.stopPropagation(); setItemToSell(item) }}
            style={{ 
              width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.3)', 
              backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#fca5a5', fontSize: '12px', fontWeight: 'bold', 
              cursor: 'pointer', transition: 'all 0.2s' 
            }}
            onMouseOver={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.2)' }}
            onMouseOut={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)' }}
          >
            💰 Продать
          </button>
        )}
      </div>
    )
  }

  // ГРУППИРОВКА ЗАКАЗОВ
  const groupedOrders = Object.values(orders.reduce((acc, o) => {
    const key = `${o.created_at}_${o.address}`
    if (!acc[key]) {
      acc[key] = { ...o, items: [], total: 0 }
    }
    acc[key].items.push(o)
    acc[key].total += Number(o.price)
    return acc
  }, {})).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  return (
    <div style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 20px', color: 'white', fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif", paddingBottom: isSelectingMode ? '120px' : '40px' }}>
      
      {/* ================= ВЕРХНИЙ БЛОК ================= */}
      <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', gap: '30px', backgroundImage: 'radial-gradient(circle at 70% 50%, rgba(139, 92, 246, 0.15) 0%, transparent 60%)', marginBottom: '20px' }}>
        <div style={{ flex: '1 1 500px', display: 'flex', gap: '24px', zIndex: 1 }}>
          <div style={{ position: 'relative' }}>
            <div style={{ width: '120px', height: '120px', borderRadius: '50%', background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.3), rgba(20, 15, 30, 0.8))', border: '3px solid #8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', fontWeight: 'bold', boxShadow: '0 0 30px rgba(139, 92, 246, 0.5)' }}>
              {firstLetter}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <h1 style={{ margin: 0, fontSize: '32px', fontWeight: '800' }}>{session.user.email.split('@')[0]}</h1>
              <span style={{ color: '#8b5cf6', fontSize: '24px' }}>✔️</span>
            </div>
            
            <div style={{ display: 'flex', gap: '20px', color: '#a1a1aa', fontSize: '14px', marginBottom: '15px' }}>
              <span>ID: #{session.user.id.slice(0, 6)}</span>
              <span>📅 С нами с {joinDate}</span>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <span style={{ padding: '6px 12px', backgroundColor: 'rgba(139, 92, 246, 0.2)', color: '#a855f7', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>
                👑 {profile?.role === 'admin' ? 'Администратор' : profile?.role === 'supplier' ? 'Поставщик' : 'Пользователь'}
              </span>
            </div>
          </div>
        </div>

        <div style={{ flex: '1 1 400px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', zIndex: 1 }}>
          <div style={{ display: 'flex', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '16px', padding: '20px 30px', border: '1px solid rgba(255,255,255,0.05)', gap: '40px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>📦</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>{profile?.total_cases_opened || 0}</div>
              <div style={{ color: '#a1a1aa', fontSize: '12px' }}>Кейсов</div>
            </div>
            <div style={{ width: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>👕</div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>{inventory.length}</div>
              <div style={{ color: '#a1a1aa', fontSize: '12px' }}>Вещей</div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= БАЛАНС И УРОВЕНЬ ================= */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px', marginBottom: '20px' }}>
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '18px' }}>💳 Ваш баланс</h3>
          <div style={{ display: 'flex', gap: '40px', alignItems: 'center' }}>
            <div style={{ fontSize: '42px', fontWeight: '900', display: 'flex', alignItems: 'baseline', gap: '5px' }}>
              {profile?.balance || 0} <span style={{ fontSize: '24px', color: '#a855f7' }}>₽</span>
            </div>
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '18px' }}>👑 Ваш уровень</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ width: '60px', height: '60px', background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', fontWeight: 'bold', boxShadow: '0 0 20px rgba(139, 92, 246, 0.4)' }}>
              {currentLevel}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#a1a1aa', marginBottom: '8px' }}>
                <span>{xpIntoCurrentLevel} / {xpNeededForNext} XP</span>
                <span>До {currentLevel + 1} ур.</span>
              </div>
              <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ width: `${xpPercentage}%`, height: '100%', background: 'linear-gradient(90deg, #8b5cf6, #d8b4fe)', borderRadius: '4px' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= ПЕРЕКЛЮЧАТЕЛЬ ВКЛАДОК ================= */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px' }}>
        <button 
          onClick={() => setActiveTab('inventory')} 
          style={{ ...btnStyle, background: activeTab === 'inventory' ? 'rgba(139, 92, 246, 0.2)' : 'transparent', color: activeTab === 'inventory' ? '#c4b5fd' : '#a1a1aa', border: 'none', fontSize: '16px' }}
        >
          👕 Мой инвентарь
        </button>
        <button 
          onClick={() => setActiveTab('orders')} 
          style={{ ...btnStyle, background: activeTab === 'orders' ? 'rgba(139, 92, 246, 0.2)' : 'transparent', color: activeTab === 'orders' ? '#c4b5fd' : '#a1a1aa', border: 'none', fontSize: '16px' }}
        >
          🚚 Мои заказы {groupedOrders.length > 0 && `(${groupedOrders.length})`}
        </button>
      </div>

      {/* ================= ВКЛАДКА: ИНВЕНТАРЬ ================= */}
      {activeTab === 'inventory' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
          
          <div style={{ ...cardStyle, gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: isSelectingMode ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent', paddingBottom: isSelectingMode ? '15px' : '0' }}>
              <div>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', fontSize: '18px' }}>
                  {isSelectingMode ? '🛒 Выберите вещи для доставки' : '👕 Мой инвентарь'}
                  <span style={{ fontSize: '14px', color: '#a1a1aa', fontWeight: 'normal' }}>({inventory.length})</span>
                </h3>
                {isSelectingMode && <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#a855f7' }}>Нажмите на вещи, чтобы добавить их в посылку. Минимум на 3000 ₽.</p>}
              </div>
              
              <div style={{ display: 'flex', gap: '10px' }}>
                {inventory.length > 0 && (
                  <button 
                    onClick={() => {
                      setIsSelectingMode(!isSelectingMode)
                      setSelectedItems([])
                    }}
                    style={{ 
                      ...btnStyle, padding: '8px 16px', 
                      background: isSelectingMode ? 'rgba(239, 68, 68, 0.2)' : 'rgba(139, 92, 246, 0.2)', 
                      color: isSelectingMode ? '#fca5a5' : '#c4b5fd', 
                      border: isSelectingMode ? '1px solid #ef4444' : '1px solid #8b5cf6' 
                    }}
                  >
                    {isSelectingMode ? '✕ Отменить выбор' : '📦 Выбрать для доставки'}
                  </button>
                )}
              </div>
            </div>
            
            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#a1a1aa' }}>Загрузка...</div>
            ) : inventory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#666' }}>
                <span style={{ fontSize: '40px', display: 'block', marginBottom: '10px' }}>📭</span>
                <p style={{ margin: 0 }}>Ваш инвентарь пока пуст</p>
                <p style={{ fontSize: '12px', marginTop: '5px' }}>Открывайте кейсы, чтобы получать крутые вещи!</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '15px' }}>
                {/* ВЫВОДИМ ВСЕ ПРЕДМЕТЫ БЕЗ ОГРАНИЧЕНИЙ */}
                {inventory.map((item, i) => (
                  <ItemCard key={i} item={item} />
                ))}
              </div>
            )}
          </div>

          {/* Активность */}
          <div style={{ ...cardStyle, gridColumn: '1 / -1' }}>
            <h3 style={{ margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '18px' }}>⚡ Последняя активность</h3>
            {activities.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', color: '#666' }}>Событий пока нет</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {activities.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '15px', borderBottom: i < activities.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>{item.icon || '📦'}</div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: '600' }}>{item.title}</div>
                        <div style={{ fontSize: '13px', color: item.color || '#a1a1aa' }}>{item.description}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '12px', color: '#a1a1aa', whiteSpace: 'nowrap', marginLeft: '10px' }}>
                      {new Date(item.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= ВКЛАДКА: ЗАКАЗЫ ================= */}
      {activeTab === 'orders' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              🚚 Отслеживание заказов
            </h3>
            <button onClick={fetchData} style={{ ...btnStyle, background: 'transparent', border: '1px solid #a855f7', color: '#a855f7', padding: '6px 12px', fontSize: '12px' }}>
              Обновить 🔄
            </button>
          </div>
          
          {groupedOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#666' }}>
              <span style={{ fontSize: '40px', display: 'block', marginBottom: '10px' }}>📭</span>
              <p>У вас пока нет активных заказов на доставку</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {groupedOrders.map((g, i) => {
                const status = DELIVERY_STATUS[g.status] || DELIVERY_STATUS.new
                return (
                  <div key={i} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '16px', padding: '20px', border: `1px solid ${status.color}44` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '15px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px', marginBottom: '15px' }}>
                      <div>
                        <div style={{ fontSize: '14px', color: '#aaa' }}>Заказ от {new Date(g.created_at).toLocaleDateString('ru-RU')}</div>
                        <div style={{ fontSize: '16px', fontWeight: 'bold', marginTop: '4px' }}>Сумма: {g.total} ₽</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '24px' }}>{status.icon}</span>
                        <div>
                          <div style={{ fontSize: '12px', color: '#aaa' }}>Статус доставки</div>
                          <div style={{ fontSize: '15px', fontWeight: 'bold', color: status.color }}>{status.label}</div>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', marginBottom: '15px' }}>
                      {g.items.map((item, j) => (
                        <div key={j} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.03)', padding: '8px 12px', borderRadius: '8px' }}>
                          {item.product_image && <img src={item.product_image} style={{ width: 36, height: 36, objectFit: 'contain', borderRadius: 4 }} />}
                          <span style={{ fontSize: '14px' }}>{item.product_name}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '13px', color: '#aaa' }}>
                      <div><b>Адрес:</b> {g.address}</div>
                      {(g.status === 'shipped' || g.status === 'delivered') && g.tracking && (
                        <div style={{ color: '#f59e0b', fontWeight: 'bold' }}>
                          🚚 Трек-номер: <span style={{ color: '#fff', background: '#f59e0b', padding: '2px 8px', borderRadius: 4 }}>{g.tracking}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: '40px' }}>
        <button onClick={onLogout} style={{ padding: '12px 30px', backgroundColor: 'rgba(220, 53, 69, 0.1)', color: '#dc3545', border: '1px solid rgba(220, 53, 69, 0.3)', borderRadius: '8px', cursor: 'pointer', fontSize: '16px', fontWeight: '600', transition: 'all 0.2s' }} onMouseOver={(e) => e.target.style.backgroundColor = 'rgba(220, 53, 69, 0.2)'} onMouseOut={(e) => e.target.style.backgroundColor = 'rgba(220, 53, 69, 0.1)'}>
          Выйти из аккаунта
        </button>
      </div>

      {/* ================= ПЛАВАЮЩАЯ ПАНЕЛЬ ОФОРМЛЕНИЯ ================= */}
      {isSelectingMode && (
        <div style={{ 
          position: 'fixed', bottom: 0, left: 0, right: 0, 
          background: 'rgba(20, 15, 30, 0.95)', backdropFilter: 'blur(10px)',
          borderTop: '1px solid rgba(139, 92, 246, 0.3)',
          padding: '20px', display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'space-between', alignItems: 'center',
          zIndex: 900, boxShadow: '0 -10px 30px rgba(0,0,0,0.5)'
        }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 'bold' }}>Выбрано: {selectedItems.length} шт.</div>
            <div style={{ fontSize: 14, color: selectedTotal >= 3000 ? '#10b981' : '#ef4444' }}>
              Сумма: {selectedTotal} ₽ {selectedTotal < 3000 && `(добавьте еще на ${3000 - selectedTotal} ₽)`}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 15 }}>
            <button onClick={() => { setIsSelectingMode(false); setSelectedItems([]); }} style={{ ...btnStyle, background: 'transparent', border: '1px solid #fff', color: '#fff' }}>Отмена</button>
            <button 
              onClick={() => setShowAddressModal(true)} 
              disabled={!canCheckout}
              style={{ ...btnStyle, background: canCheckout ? '#8b5cf6' : '#3f3f46', color: '#fff', cursor: canCheckout ? 'pointer' : 'not-allowed', padding: '10px 30px' }}
            >
              Оформить доставку
            </button>
          </div>
        </div>
      )}

      {/* ================= МОДАЛКА АДРЕСА ================= */}
      {showAddressModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div style={{ background: '#1a1a24', padding: '30px', borderRadius: '20px', width: '100%', maxWidth: '450px', border: '1px solid #8b5cf6' }}>
            <h2 style={{ marginTop: 0, marginBottom: '20px' }}>Данные для доставки</h2>
            <input placeholder="ФИО получателя" value={addressData.name} onChange={e => setAddressData({...addressData, name: e.target.value})} style={{ width: '100%', padding: 12, marginBottom: 15, borderRadius: 8, border: '1px solid #444', background: '#2a2a35', color: '#fff', outline: 'none' }} />
            <input placeholder="Номер телефона" value={addressData.phone} onChange={e => setAddressData({...addressData, phone: e.target.value})} style={{ width: '100%', padding: 12, marginBottom: 15, borderRadius: 8, border: '1px solid #444', background: '#2a2a35', color: '#fff', outline: 'none' }} />
            <textarea placeholder="Полный адрес (город, улица, дом, квартира, индекс)" value={addressData.address} onChange={e => setAddressData({...addressData, address: e.target.value})} style={{ width: '100%', padding: 12, marginBottom: 20, borderRadius: 8, border: '1px solid #444', background: '#2a2a35', color: '#fff', outline: 'none', minHeight: 80, resize: 'vertical' }} />
            <div style={{ background: 'rgba(139,92,246,0.1)', padding: 15, borderRadius: 8, marginBottom: 20, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Вещи:</span> <b>{selectedTotal} ₽</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Доставка:</span> <b>500 ₽</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 5, marginTop: 5 }}><span>Итого к оплате:</span> <b style={{ color: '#10b981' }}>{selectedTotal + 500} ₽</b></div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowAddressModal(false)} disabled={isSubmitting} style={{ flex: 1, padding: 12, background: '#3f3f46', border: 'none', borderRadius: 8, color: '#fff', cursor: isSubmitting ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>Отмена</button>
              <button onClick={handleCheckoutSubmit} disabled={isSubmitting} style={{ flex: 1, padding: 12, background: isSubmitting ? '#555' : '#8b5cf6', border: 'none', borderRadius: 8, color: '#fff', cursor: isSubmitting ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
                {isSubmitting ? 'Отправка...' : 'Подтвердить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= МОДАЛКА ПРОДАЖИ ================= */}
      {itemToSell && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div style={{ background: '#1a1a24', padding: '30px', borderRadius: '20px', width: '100%', maxWidth: '400px', border: '1px solid #ef4444', textAlign: 'center' }}>
            <h2 style={{ marginTop: 0, marginBottom: '20px', color: '#fca5a5' }}>Продать предмет?</h2>
            
            <div style={{ width: '120px', height: '120px', margin: '0 auto 20px', background: 'rgba(255,255,255,0.05)', borderRadius: '16px', padding: '10px' }}>
              <img src={itemToSell.image_url} alt={itemToSell.item_name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            
            <h3 style={{ margin: '0 0 5px', fontSize: '18px' }}>{itemToSell.item_name}</h3>
            <p style={{ margin: '0 0 25px', color: '#10b981', fontSize: '20px', fontWeight: 'bold' }}>+{itemToSell.price} ₽</p>
            
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setItemToSell(null)} disabled={isSelling} style={{ flex: 1, padding: 12, background: '#3f3f46', border: 'none', borderRadius: 8, color: '#fff', cursor: isSelling ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>Отмена</button>
              <button onClick={confirmSell} disabled={isSelling} style={{ flex: 1, padding: 12, background: isSelling ? '#555' : '#ef4444', border: 'none', borderRadius: 8, color: '#fff', cursor: isSelling ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
                {isSelling ? 'Продажа...' : 'Продать'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}