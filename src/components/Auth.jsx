import { useState } from 'react'
import { supabase } from '../supabaseClient'

const ACCENT = '#8b5cf6'
const ACCENT_HOVER = '#7c3aed'
const BG_DARK = '#0a0612'
const CARD_BG = 'rgba(20, 15, 30, 0.85)'
const BORDER = '1px solid rgba(139, 92, 246, 0.3)'
const INPUT_BG = 'rgba(255, 255, 255, 0.05)'
const TEXT_MUTED = '#a1a1aa'

export default function Auth({ onClose }) {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isRegister, setIsRegister] = useState(false)
  const [message, setMessage] = useState(null)

  const handleAuth = async (e) => {
    e.preventDefault()
    setMessage(null)

    if (password.length < 6) {
      setMessage('Ошибка: Пароль должен быть не менее 6 символов.')
      return
    }

    setLoading(true)

    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (data.user && !data.session) {
          setMessage('Регистрация успешна! Проверьте почту (или отключите Confirm email в Supabase).')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        onClose()
      }
    } catch (error) {
      if (error.code === 'over_email_send_rate_limit') {
        setMessage('Ошибка: Лимит писем. Отключите "Confirm email" в Supabase.')
      } else {
        setMessage(`Ошибка: ${error.message}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: 'rgba(5, 2, 12, 0.85)',
      backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: 20,
      fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif"
    }}>
      {/* Фоновое свечение */}
      <div style={{
        position: 'absolute', width: 400, height: 400,
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.2) 0%, rgba(9, 9, 11, 0) 70%)',
        zIndex: 0, pointerEvents: 'none',
      }} />

      <div style={{
        width: '100%', maxWidth: 400,
        padding: '32px',
        background: CARD_BG,
        border: BORDER,
        borderRadius: 20,
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5), 0 0 30px rgba(139, 92, 246, 0.15)',
        position: 'relative', zIndex: 1,
        color: 'white',
      }}>
        <h2 style={{
          textAlign: 'center',
          marginBottom: 24,
          fontSize: 28,
          fontWeight: 800,
          background: 'linear-gradient(90deg, #fff, #c4b5fd 70%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}>
          {isRegister ? 'Регистрация' : 'Вход'}
        </h2>

        {message && (
          <div style={{
            padding: '12px 16px',
            marginBottom: 20,
            backgroundColor: message.includes('Ошибка') ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
            border: `1px solid ${message.includes('Ошибка') ? 'rgba(239, 68, 68, 0.4)' : 'rgba(34, 197, 94, 0.4)'}`,
            color: message.includes('Ошибка') ? '#fca5a5' : '#86efac',
            borderRadius: 10,
            fontSize: 14,
            lineHeight: 1.4,
          }}>
            {message}
          </div>
        )}

        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 13, color: TEXT_MUTED, marginBottom: 6, display: 'block' }}>Email</label>
            <input
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '12px 16px',
                fontSize: 15,
                borderRadius: 10,
                border: '1px solid rgba(139, 92, 246, 0.2)',
                backgroundColor: INPUT_BG,
                color: 'white',
                outline: 'none',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                boxSizing: 'border-box',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = ACCENT;
                e.target.style.boxShadow = '0 0 0 3px rgba(139, 92, 246, 0.2)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = 'rgba(139, 92, 246, 0.2)';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: 13, color: TEXT_MUTED, marginBottom: 6, display: 'block' }}>Пароль</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '12px 16px',
                fontSize: 15,
                borderRadius: 10,
                border: '1px solid rgba(139, 92, 246, 0.2)',
                backgroundColor: INPUT_BG,
                color: 'white',
                outline: 'none',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                boxSizing: 'border-box',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = ACCENT;
                e.target.style.boxShadow = '0 0 0 3px rgba(139, 92, 246, 0.2)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = 'rgba(139, 92, 246, 0.2)';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '14px',
              fontSize: 16,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              backgroundColor: ACCENT,
              color: 'white',
              border: 'none',
              borderRadius: 10,
              marginTop: 8,
              boxShadow: '0 0 20px rgba(139, 92, 246, 0.4)',
              transition: 'background-color 0.2s, transform 0.1s',
              opacity: loading ? 0.7 : 1,
            }}
            onMouseOver={(e) => !loading && (e.target.style.backgroundColor = ACCENT_HOVER)}
            onMouseOut={(e) => !loading && (e.target.style.backgroundColor = ACCENT)}
          >
            {loading ? 'Загрузка...' : (isRegister ? 'Зарегистрироваться' : 'Войти')}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: TEXT_MUTED }}>
          <p style={{ marginBottom: 12 }}>
            {isRegister ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
            <button
              onClick={() => { setIsRegister(!isRegister); setMessage(null); }}
              style={{
                background: 'none', border: 'none',
                color: '#c4b5fd', cursor: 'pointer',
                textDecoration: 'underline', fontSize: 14, padding: 0,
                fontWeight: 600,
              }}
            >
              {isRegister ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </p>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none',
              color: TEXT_MUTED, cursor: 'pointer',
              textDecoration: 'underline', fontSize: 13, padding: 0,
            }}
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  )
}