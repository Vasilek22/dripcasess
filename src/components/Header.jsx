import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import coinIcon from './coin.png'

export default function Header({
  session,
  profile,
  onLogout,
  onOpenAuth,
  onGoToAdmin,
  onGoToCases,
  onGoToHome,
  onGoToSupplier,
  onGoToSupplierRegister,
  onGoToProfile,
  onGoToUpgrade,
  currentPage,
  refreshProfile
}) {
  const [scrolled, setScrolled] = useState(false)
  const [topUpLoading, setTopUpLoading] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleTopUp = async () => {
    if (topUpLoading) return
    const amountStr = prompt('Введите сумму для пополнения (₽):')
    if (amountStr === null) return
    const amount = Number(amountStr)
    if (!Number.isFinite(amount) || amount <= 0) {
      alert('Введите корректную сумму больше 0')
      return
    }
    setTopUpLoading(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ balance: Number(profile?.balance || 0) + amount })
        .eq('id', profile.id)
      if (error) throw error

      await supabase.from('activity_log').insert([{
        user_id: session.user.id,
        title: 'Пополнение баланса',
        description: `+ ${amount} ₽`,
        icon: '💵',
        color: '#28a745'
      }])

      refreshProfile()
    } catch (err) {
      alert('Ошибка пополнения: ' + err.message)
    } finally {
      setTopUpLoading(false)
    }
  }

  const HangerIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}>
      <path d="M12 2a3 3 0 0 0-3 3v1a1 1 0 0 0 2 0V5a1 1 0 0 1 2 0v1.5c0 .5-.4.9-.9 1.1L2.6 11.6a1 1 0 0 0-.6 1.1v.3a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-.3a1 1 0 0 0-.6-1.1L13.9 7.6c-.5-.2-.9-.6-.9-1.1V5a3 3 0 0 0-3-3z" />
    </svg>
  )

  const canBecomeSupplier = session && profile?.role !== 'supplier' && profile?.role !== 'admin'
  const isAdmin = profile?.role === 'admin'
  const isSupplier = profile?.role === 'supplier'

  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      width: '100%',
      backgroundColor: scrolled ? 'rgba(9, 9, 11, 0.85)' : 'transparent',
      backdropFilter: scrolled ? 'blur(20px)' : 'none',
      WebkitBackdropFilter: scrolled ? 'blur(20px)' : 'none',
      borderBottom: scrolled ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid transparent',
      transition: 'all 0.3s ease',
      color: 'white',
      boxSizing: 'border-box'
    }}>
      
      {/* Стили для анимации пульсации кнопки "Стать поставщиком" */}
      <style>{`
        @keyframes pulse-glow {
          0% { box-shadow: 0 0 15px rgba(168, 85, 247, 0.4); }
          50% { box-shadow: 0 0 25px rgba(236, 72, 153, 0.7); }
          100% { box-shadow: 0 0 15px rgba(168, 85, 247, 0.4); }
        }
      `}</style>

      <div style={{
        maxWidth: '1400px',
        margin: '0 auto',
        padding: '0 20px',
        height: '72px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '20px'
      }}>

        {/* Логотип */}
        <div onClick={onGoToHome} style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
          <HangerIcon />
          <span style={{ fontSize: '22px', fontWeight: '800', letterSpacing: '0.5px' }}>
            <span style={{ color: 'white' }}>Drip</span><span style={{ color: '#8b5cf6' }}>Cases</span>
          </span>
        </div>

        {/* Навигация (только обычные ссылки) */}
        <nav style={{ display: 'flex', gap: '28px', fontSize: '15px', fontWeight: '500', alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            onClick={onGoToCases}
            style={{
              color: currentPage === 'cases' ? '#8b5cf6' : '#aaa',
              cursor: 'pointer',
              transition: 'color 0.2s',
              fontWeight: currentPage === 'cases' ? '600' : '500'
            }}
            onMouseOver={(e) => { if (currentPage !== 'cases') e.target.style.color = '#fff' }}
            onMouseOut={(e) => { if (currentPage !== 'cases') e.target.style.color = '#aaa' }}
          >
            Кейсы
          </span>

          <span
            onClick={onGoToUpgrade}
            style={{
              color: currentPage === 'upgrade' ? '#f1c40f' : '#aaa',
              cursor: 'pointer',
              transition: 'color 0.2s',
              fontWeight: currentPage === 'upgrade' ? '600' : '500'
            }}
            onMouseOver={(e) => { if (currentPage !== 'upgrade') e.target.style.color = '#f1c40f' }}
            onMouseOut={(e) => { if (currentPage !== 'upgrade') e.target.style.color = '#aaa' }}
          >
            Апгрейд
          </span>

          <span
            style={{ color: '#aaa', cursor: 'pointer', transition: 'color 0.2s' }}
            onMouseOver={(e) => e.target.style.color = '#fff'}
            onMouseOut={(e) => e.target.style.color = '#aaa'}
          >
            FAQ
          </span>

          <span
            style={{ color: '#aaa', cursor: 'pointer', transition: 'color 0.2s' }}
            onMouseOver={(e) => e.target.style.color = '#fff'}
            onMouseOut={(e) => e.target.style.color = '#aaa'}
          >
            Отзывы
          </span>
        </nav>

        {/* Правая часть: Кнопки панелей, баланс, профиль */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          
          {/* ✅ СТИЛЬНАЯ КНОПКА "СТАТЬ ПОСТАВЩИКОМ" (для обычных юзеров) */}
          {canBecomeSupplier && (
            <button
              onClick={onGoToSupplierRegister}
              style={{
                padding: '10px 20px',
                background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                animation: 'pulse-glow 2s infinite',
                whiteSpace: 'nowrap'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px) scale(1.05)'
                e.currentTarget.style.animation = 'none'
                e.currentTarget.style.boxShadow = '0 0 30px rgba(236, 72, 153, 0.8)'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = 'translateY(0) scale(1)'
                e.currentTarget.style.animation = 'pulse-glow 2s infinite'
                e.currentTarget.style.boxShadow = 'none'
              }}
            >
              ✨ Стать поставщиком
            </button>
          )}

          {/* ✅ СТИЛЬНАЯ КНОПКА "АДМИН-ПАНЕЛЬ" */}
          {isAdmin && (
            <button
              onClick={onGoToAdmin}
              style={{
                padding: '10px 16px',
                background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', // Красный градиент
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 15px rgba(239, 68, 68, 0.4)',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.6)'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 4px 15px rgba(239, 68, 68, 0.4)'
              }}
            >
              ⚙️ {currentPage === 'admin' ? 'На главную' : 'Админ-панель'}
            </button>
          )}

          {/* ✅ СТИЛЬНАЯ КНОПКА "ПАНЕЛЬ ПОСТАВЩИКА" */}
          {isSupplier && (
            <button
              onClick={onGoToSupplier}
              style={{
                padding: '10px 16px',
                background: 'linear-gradient(135deg, #7e1bcf 0%, #833bf6 100%)', // Сине-голубой градиент
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 15px #7e1bcf',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 6px 20px #7e1bcf'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 4px 15px #7e1bcf'
              }}
            >
              💼 {currentPage === 'supplier' ? 'На главную' : 'Панель поставщика'}
            </button>
          )}

          {/* Баланс и Профиль */}
          {session ? (
            <>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '5px 5px 5px 12px',
                background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(139, 92, 246, 0.05) 100%)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                borderRadius: '12px',
                boxShadow: '0 4px 20px rgba(139, 92, 246, 0.15)'
              }}>
                <img
                  src={coinIcon}
                  alt="coin"
                  style={{ width: '26px', height: '26px', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
                />
                <span style={{ fontWeight: '700', fontSize: '15px', color: 'white', letterSpacing: '0.3px' }}>
                  {Number(profile?.balance || 0).toLocaleString('ru-RU')} ₽
                </span>
                <button
                  onClick={handleTopUp}
                  disabled={topUpLoading}
                  title="Пополнить баланс"
                  style={{
                    width: '30px', height: '30px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: topUpLoading ? '#6d4dc4' : '#8b5cf6',
                    color: 'white', border: 'none', borderRadius: '8px',
                    cursor: topUpLoading ? 'wait' : 'pointer',
                    fontSize: '18px',
                    boxShadow: '0 2px 10px rgba(139, 92, 246, 0.4)',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={(e) => { if (!topUpLoading) e.currentTarget.style.background = '#7c3aed' }}
                  onMouseOut={(e) => { if (!topUpLoading) e.currentTarget.style.background = '#8b5cf6' }}
                >
                  {topUpLoading ? '…' : '+'}
                </button>
              </div>

              <div
                onClick={onGoToProfile}
                style={{
                  width: '40px', height: '40px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '16px', fontWeight: 'bold', cursor: 'pointer',
                  border: currentPage === 'profile' ? '2px solid white' : '2px solid rgba(255,255,255,0.1)',
                  boxShadow: '0 4px 15px rgba(139, 92, 246, 0.3)',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                title="Профиль"
              >
                {session.user.email[0].toUpperCase()}
              </div>
            </>
          ) : (
            <button
              onClick={onOpenAuth}
              style={{
                padding: '10px 24px',
                background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                color: 'white', border: 'none', borderRadius: '10px',
                cursor: 'pointer', fontSize: '15px', fontWeight: '600',
                boxShadow: '0 4px 15px rgba(139, 92, 246, 0.4)',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              Войти
            </button>
          )}
        </div>
      </div>
    </header>
  )
}