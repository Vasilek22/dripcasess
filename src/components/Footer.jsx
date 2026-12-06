export default function Footer() {
  return (
    <footer style={{
      marginTop: 'auto',
      background: 'linear-gradient(180deg, #0d0714 0%, #110a1c 100%)',
      borderTop: '1px solid rgba(139, 92, 246, 0.2)',
      color: '#a1a1aa',
      fontFamily: "'Inter', sans-serif",
      padding: '40px 20px 20px',
      boxSizing: 'border-box'
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '30px',
        marginBottom: '30px'
      }}>
        {/* Колонка 1 — Бренд */}
        <div>
          <h3 style={{
            margin: '0 0 12px 0',
            fontSize: '20px',
            fontWeight: '800',
            color: 'white',
            fontFamily: "'Montserrat', sans-serif",
            letterSpacing: '0.5px'
          }}>
            Drip<span style={{ color: '#8b5cf6' }}>Cases</span>
          </h3>
          <p style={{
            margin: 0,
            fontSize: '14px',
            lineHeight: '1.6',
            color: '#888'
          }}>
            Открывай кейсы и получай стильные вещи для своего гардероба.
          </p>
        </div>

        {/* Колонка 2 — Навигация */}
        <div>
          <h4 style={{
            margin: '0 0 12px 0',
            fontSize: '14px',
            fontWeight: '700',
            color: 'white',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            fontFamily: "'Montserrat', sans-serif"
          }}>
            Навигация
          </h4>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {['Главная', 'Кейсы', 'Профиль', 'Поддержка'].map((link) => (
              <li key={link}>
                <a
                  href="#"
                  style={{
                    color: '#a1a1aa',
                    textDecoration: 'none',
                    fontSize: '14px',
                    transition: 'color 0.2s'
                  }}
                  onMouseOver={(e) => e.target.style.color = '#8b5cf6'}
                  onMouseOut={(e) => e.target.style.color = '#a1a1aa'}
                >
                  {link}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Колонка 3 — Соцсети */}
        <div>
          <h4 style={{
            margin: '0 0 12px 0',
            fontSize: '14px',
            fontWeight: '700',
            color: 'white',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            fontFamily: "'Montserrat', sans-serif"
          }}>
            Мы в сети
          </h4>
          <div style={{ display: 'flex', gap: '10px' }}>
            {[
              { name: 'Telegram', icon: '✈️', href: '#' },
              { name: 'Discord', icon: '💬', href: '#' },
              { name: 'YouTube', icon: '▶️', href: '#' }
            ].map((social) => (
              <a
                key={social.name}
                href={social.href}
                title={social.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: 'rgba(139, 92, 246, 0.1)',
                  border: '1px solid rgba(139, 92, 246, 0.2)',
                  color: 'white',
                  fontSize: '18px',
                  textDecoration: 'none',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.background = '#8b5cf6';
                  e.currentTarget.style.transform = 'translateY(-3px)';
                  e.currentTarget.style.boxShadow = '0 6px 15px rgba(139, 92, 246, 0.4)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {social.icon}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Разделитель */}
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        paddingTop: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        fontSize: '13px',
        color: '#666'
      }}>
        <p style={{ margin: 0 }}>
          © {new Date().getFullYear()} Drop-Cases. Все права защищены.
        </p>
        <p style={{ margin: 0 }}>
          Сделано с <span style={{ color: '#8b5cf6' }}>♥</span> для вас
        </p>
      </div>
    </footer>
  )
}