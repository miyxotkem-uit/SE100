import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import ReviewPage from './pages/ReviewPage.jsx'
import './index.css'

function readRoute() {
  const hash = window.location.hash
  const params = new URLSearchParams(/^#review(?:\?|$)/.test(hash) ? hash.split('?')[1] || '' : '')
  return {
    bookingCode: params.get('booking') || '',
    token: params.get('token') || '',
    demoPreview: params.get('demo') === '1',
  }
}

function ReviewApp() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const sync = () => setRoute(readRoute())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  return <ReviewPage key={`${route.bookingCode}:${route.token}:${route.demoPreview}`} {...route} />
}

createRoot(document.getElementById('root')).render(<ReviewApp />)
