import { useEffect, useState } from 'react'
import StaffLoginPage from './pages/StaffLoginPage.jsx'
import ManagerPortal from './pages/ManagerPortal.jsx'

export default function App() {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  const isPreview = hash === '#manager-preview'
  const [user, setUser] = useState(() => {
    if (isPreview) return { email: 'quanly-demo@knockhomestay.vn' }
    try {
      const raw = localStorage.getItem('knock_manager_session') || sessionStorage.getItem('knock_manager_session')
      return raw ? JSON.parse(raw).user : null
    } catch { return null }
  })

  useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === '#manager-preview') {
        setUser({ email: 'quanly-demo@knockhomestay.vn' })
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (!user && !isPreview) {
    return (
      <StaffLoginPage
        onAuthenticated={(auth) => setUser(auth.user)}
        onPreviewManager={() => setUser({ email: 'quanly-demo@knockhomestay.vn' })}
      />
    )
  }

  return (
    <ManagerPortal
      user={user}
      preview={isPreview || !user?.id}
      onLogout={() => {
        setUser(null)
        localStorage.removeItem('knock_manager_session')
        sessionStorage.removeItem('knock_manager_session')
        window.location.hash = ''
      }}
    />
  )
}
