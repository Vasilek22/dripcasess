import { useEffect, useState, useCallback } from 'react'
import { supabase } from './supabaseClient'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './components/Home'
import AdminPanel from './components/AdminPanel'
import SupplierPanel from './components/SupplierPanel'
import CasesPage from './components/CasesPage'
import CaseDetail from './components/CaseDetail'
import Profile from './components/Profile'
import Auth from './components/Auth'
import UpgradePage from './components/UpgradePage'
import SupplierRegister from './components/SupplierRegister'

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showAuth, setShowAuth] = useState(false)

  const [currentPage, setCurrentPage] = useState(() => {
    return localStorage.getItem('currentPage') || 'home'
  })
  const [selectedCaseId, setSelectedCaseId] = useState(null)

  useEffect(() => {
    localStorage.setItem('currentPage', currentPage)
  }, [currentPage])

  // Выносим fetchProfile в useCallback, чтобы не было stale closure
  const fetchProfile = useCallback(async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) throw error

      // 🔍 ЛОГ: что реально пришло из базы
      console.log('🔍 [fetchProfile] Данные из базы:', data)
      console.log('🔍 [fetchProfile] Роль из базы:', data?.role)

      setProfile(data || { balance: 0, role: 'user', total_cases_opened: 0, total_items_received: 0 })
    } catch (error) {
      console.error('❌ Ошибка загрузки профиля:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchProfile(session.user.id)
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) {
        fetchProfile(session.user.id)
        setShowAuth(false)
      } else {
        setProfile(null)
        setCurrentPage('home')
        localStorage.removeItem('currentPage')
      }
    })

    return () => subscription.unsubscribe()
  }, [fetchProfile])

  // Принудительное обновление профиля (можно вызывать после смены роли)
  const refreshProfile = useCallback(async () => {
    if (session) {
      console.log('🔄 [refreshProfile] Принудительное обновление профиля...')
      await fetchProfile(session.user.id)
    }
  }, [session, fetchProfile])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setProfile(null)
    setCurrentPage('home')
    localStorage.removeItem('currentPage')
  }

  if (loading) {
    return <p style={{ textAlign: 'center', marginTop: '50px', color: 'white' }}>Загрузка...</p>
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      minHeight: '100vh',
      fontFamily: 'Arial, sans-serif',
      backgroundColor: '#09090b',
      color: 'white'
    }}>

      <Header
        session={session}
        profile={profile}
        onLogout={handleLogout}
        onOpenAuth={() => setShowAuth(true)}
        onGoToAdmin={() => setCurrentPage(currentPage === 'admin' ? 'home' : 'admin')}
        onGoToSupplier={() => setCurrentPage(currentPage === 'supplier' ? 'home' : 'supplier')}
        onGoToSupplierRegister={() => setCurrentPage('supplier-register')}
        onGoToCases={() => { setCurrentPage('cases'); setSelectedCaseId(null); }}
        onGoToHome={() => { setCurrentPage('home'); setSelectedCaseId(null); }}
        onGoToProfile={() => setCurrentPage(currentPage === 'profile' ? 'home' : 'profile')}
        onGoToUpgrade={() => setCurrentPage(currentPage === 'upgrade' ? 'home' : 'upgrade')}
        currentPage={currentPage}
        refreshProfile={refreshProfile}
      />

      <main style={{ flex: 1 }}>
        {currentPage === 'admin' && profile?.role === 'admin' ? (
          <AdminPanel profile={profile} />
        ) : currentPage === 'supplier' && profile?.role === 'supplier' ? (
          <SupplierPanel profile={profile} />
        ) : currentPage === 'supplier-register' ? (
          <SupplierRegister
            session={session}
            profile={profile}
            refreshProfile={refreshProfile}
            onGoToSupplier={() => setCurrentPage('supplier')}
            onGoToProfile={() => setCurrentPage('profile')}
            onGoToHome={() => { setCurrentPage('home'); setSelectedCaseId(null); }}
          />
        ) : currentPage === 'profile' && session ? (
          <Profile 
            session={session} 
            profile={profile} 
            onLogout={handleLogout} 
            refreshProfile={refreshProfile} 
          />
        ) : currentPage === 'upgrade' ? (
          <UpgradePage profile={profile} refreshProfile={refreshProfile} />
        ) : currentPage === 'cases' ? (
          selectedCaseId ? (
            <CaseDetail 
              caseId={selectedCaseId} 
              onBack={() => setSelectedCaseId(null)} 
              session={session} 
              profile={profile} 
              refreshProfile={refreshProfile}
              onOpenAuth={() => setShowAuth(true)}
            />
          ) : (
            <CasesPage onSelectCase={setSelectedCaseId} />
          )
        ) : (
          <Home session={session} profile={profile} onOpenAuth={() => setShowAuth(true)} />
        )}
      </main>

      <Footer />

      {showAuth && <Auth onClose={() => setShowAuth(false)} />}
    </div>
  )
}

export default App