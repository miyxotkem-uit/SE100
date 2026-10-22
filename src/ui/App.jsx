import { useEffect, useState } from 'react'
import StaffLoginPage from './pages/StaffLoginPage.jsx'
import StaffPortal from './pages/StaffPortal.jsx'

export default function App() {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  const isPreview = hash === '#staff-preview'
  const [user, setUser] = useState(() => {
    if (isPreview) return { email: 'letan-demo@knockhomestay.vn' }
    try {
      const raw = localStorage.getItem('knock_staff_session') || sessionStorage.getItem('knock_staff_session')
      return raw ? JSON.parse(raw).user : null
    } catch { return null }
  })

  useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === '#staff-preview') {
        setUser({ email: 'letan-demo@knockhomestay.vn' })
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (!user && !isPreview) {
    return (
      <StaffLoginPage
        onAuthenticated={(auth) => setUser(auth.user)}
        onPreviewStaff={() => setUser({ email: 'letan-demo@knockhomestay.vn' })}
      />
    )
  }

  return (
    <StaffPortal
      user={user}
      preview={isPreview || !user?.id}
      onLogout={() => {
        setUser(null)
        localStorage.removeItem('knock_staff_session')
        sessionStorage.removeItem('knock_staff_session')
        window.location.hash = ''
      }}
    />
  )
}
