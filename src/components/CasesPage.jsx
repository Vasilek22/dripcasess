import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

// ⚠️ ВАЖНО: Импортируйте вашу фоновую картинку здесь.
import cardBg from './background.jpg' 

export default function CasesPage({ onSelectCase }) {
  const [cases, setCases] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    async function fetchCases() {
      try {
        const { data, error } = await supabase
          .from('cases')
          .select('*')
          .order('created_at', { ascending: false })
          
        if (error) throw error
        setCases(data || [])
      } catch (error) {
        console.error('Ошибка загрузки кейсов:', error)
        setErrorMsg(error.message)
      } finally {
        setLoading(false)
      }
    }
    fetchCases()
  }, [])

  if (loading) return <p style={{ textAlign: 'center', marginTop: '50px', color: '#aaa', fontFamily: "'Inter', sans-serif" }}>Загрузка кейсов...</p>

  return (
    <div style={{ maxWidth: '1400px', margin: '40px auto', padding: '0 20px', color: 'white', fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: '32px', marginBottom: '10px', textAlign: 'center', fontWeight: '800', fontFamily: "'Montserrat', sans-serif" }}>
        Выбери свой <span style={{ color: '#8b5cf6' }}>Кейс</span>
      </h1>
      <p style={{ textAlign: 'center', color: '#888', marginBottom: '40px' }}>
        Открой кейс и получи стильную вещь для своего гардероба.
      </p>

      {errorMsg && (
        <div style={{ backgroundColor: 'rgba(255,0,0,0.1)', border: '1px solid red', color: 'red', padding: '15px', borderRadius: '8px', marginBottom: '20px', textAlign: 'center' }}>
          Ошибка: {errorMsg}
        </div>
      )}

      {cases.length === 0 && !errorMsg ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#666' }}>
          <span style={{ fontSize: '60px', display: 'block', marginBottom: '20px' }}>📦</span>
          <h2 style={{ margin: '0 0 10px 0', color: '#a1a1aa', fontFamily: "'Montserrat', sans-serif" }}>Кейсов пока нет</h2>
        </div>
      ) : (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', 
          gap: '20px' 
        }}>
          {cases.map((item, index) => (
            <div 
              key={item.id} 
              onClick={() => onSelectCase(item.id)}
              style={{ 
                position: 'relative',
                backgroundImage: `url(${cardBg})`,
                backgroundColor: '#110a1c',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                border: '1px solid rgba(139, 92, 246, 0.15)', 
                borderRadius: '24px', 
                padding: '20px',
                transition: 'all 0.3s ease',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = 'translateY(-5px)';
                e.currentTarget.style.boxShadow = '0 15px 35px rgba(139, 92, 246, 0.3)';
                e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.5)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.15)';
              }}
            >
              {/* Затемняющий слой поверх фона */}
              <div style={{
                position: 'absolute',
                top: 0, left: 0, right: 0, bottom: 0,
                background: 'linear-gradient(to bottom, rgba(13, 7, 20, 0.3) 0%, rgba(13, 7, 20, 0.9) 100%)',
                zIndex: 0,
                borderRadius: '24px'
              }} />

              {/* Бейдж Top */}
              {index < 2 && (
                <div style={{
                  position: 'absolute',
                  top: '15px',
                  right: '15px',
                  backgroundColor: '#8b5cf6',
                  color: 'white',
                  padding: '6px 12px',
                  borderRadius: '20px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  zIndex: 10,
                  boxShadow: '0 4px 15px rgba(139, 92, 246, 0.6)',
                  fontFamily: "'Montserrat', sans-serif" // <-- Шрифт для бейджа
                }}>
                  🔥 Top
                </div>
              )}

              {/* Картинка кейса (одежда) */}
              <div style={{ 
                height: '180px', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                position: 'relative',
                zIndex: 1,
                marginTop: '10px'
              }}>
                {item.image_url ? (
                  <img 
                    src={item.image_url} 
                    alt={item.title} 
                    style={{ 
                      width: '100%', 
                      height: '100%', 
                      objectFit: 'contain', 
                      filter: 'drop-shadow(0 15px 20px rgba(0,0,0,0.8))'
                    }} 
                  />
                ) : (
                  <span style={{ fontSize: '60px' }}>📦</span>
                )}
              </div>

              {/* Информация и кнопка */}
              <div style={{ 
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                justifyContent: 'flex-end',
                position: 'relative',
                zIndex: 1,
                marginTop: '8px'
              }}>
                <h3 style={{ 
                  margin: '0 0 6px 0', 
                  fontSize: '16px', 
                  fontWeight: '600', // Увеличил вес для Montserrat
                  color: 'white', 
                  letterSpacing: '0.5px',
                  fontFamily: "'Montserrat', sans-serif" // <-- Шрифт названия
                }}>
                  {item.title}
                </h3>
                
                <div style={{ 
                  fontSize: '21px', 
                  fontWeight: '500', // Увеличил вес для Montserrat
                  marginBottom: '8px', 
                  color: 'white',
                  fontFamily: "'Montserrat', sans-serif" // <-- Шрифт цены
                }}>
                  {item.price || 0} ₽
                </div>

                {/* Кнопка на всю ширину */}
                <button style={{ 
                  width: '100%',
                  padding: '10px', 
                  backgroundColor: '#6232d3', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '12px', 
                  fontWeight: '400', // Увеличил вес для Montserrat
                  fontSize: '14px',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                  boxSizing: 'border-box',
                  boxShadow: '0 4px 15px rgba(101, 60, 197, 0.3)',
                  fontFamily: "'Montserrat', sans-serif" // <-- Шрифт кнопки
                }}
                onMouseOver={(e) => e.target.style.backgroundColor = '#7c3aed'}
                onMouseOut={(e) => e.target.style.backgroundColor = '#6232d3'}
                >
                  Открыть
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}