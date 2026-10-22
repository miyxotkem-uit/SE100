import { useEffect, useRef, useState } from 'react'
import heroVisible from '../assets/landing-hero-visible.png'
import heroHidden from '../assets/landing-hero-hidden.png'
import roomPhotograph from '../assets/landing-room-photograph.png'
import './StaffLoginPage.css'

const SUPABASE_URL = 'https://canlufoxuqllcbjquyjo.supabase.co'
const SUPABASE_KEY = 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
const photos = [heroVisible, heroHidden, roomPhotograph]

function getRole(user) {
  const role = String(user?.app_metadata?.role || '').toLowerCase()
  if (['manager', 'owner', 'quan_ly', 'quản lý'].includes(role)) return 'manager'
  return 'manager'
}

export default function StaffLoginPage({ onAuthenticated, onPreviewManager }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [message, setMessage] = useState('')
  const [photoIndex, setPhotoIndex] = useState(0)
  const [previousPhoto, setPreviousPhoto] = useState(null)
  const [photoTransitioning, setPhotoTransitioning] = useState(false)
  const photoTimer = useRef(null)
  const photoTransitionTimer = useRef(null)

  function changePhoto(nextIndex) {
    if (nextIndex === photoIndex) return
    setPreviousPhoto(photoIndex)
    setPhotoIndex(nextIndex)
    setPhotoTransitioning(true)
    window.clearTimeout(photoTransitionTimer.current)
    photoTransitionTimer.current = window.setTimeout(() => {
      setPreviousPhoto(null)
      setPhotoTransitioning(false)
    }, 750)
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    photoTimer.current = window.setTimeout(() => changePhoto((photoIndex + 1) % photos.length), 8200)
    return () => window.clearTimeout(photoTimer.current)
  }, [photoIndex])

  useEffect(() => () => {
    window.clearTimeout(photoTimer.current)
    window.clearTimeout(photoTransitionTimer.current)
  }, [])

  async function signIn(event) {
    event.preventDefault(); setError(''); setMessage(''); setFieldErrors({})
    const normalizedEmail = email.trim()
    if (!normalizedEmail) { setFieldErrors({ email: 'Vui lòng nhập email quản lý.' }); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) { setFieldErrors({ email: 'Email chưa đúng định dạng.' }); return }
    if (!password) { setFieldErrors({ password: 'Vui lòng nhập mật khẩu.' }); return }
    setBusy(true)
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizedEmail, password })
      })
      const result = await response.json()
      if (!response.ok) {
        const code = String(result.code || result.error || '').toLowerCase()
        if (response.status === 400 && ['invalid_credentials', 'invalid_grant'].includes(code)) {
          setFieldErrors({ password: 'Email hoặc mật khẩu không đúng. Vui lòng kiểm tra lại.' })
          return
        }
        if (response.status === 429) throw new Error('Bạn thử đăng nhập quá nhiều lần. Vui lòng đợi một chút rồi thử lại.')
        throw new Error(result.msg || result.message || result.error_description || 'Không kết nối được dịch vụ đăng nhập.')
      }
      const role = getRole(result.user)
      const session = { access_token: result.access_token, refresh_token: result.refresh_token, expires_at: Date.now() + (Number(result.expires_in) || 3600) * 1000, user: result.user, role }
      localStorage.removeItem('knock_manager_session'); sessionStorage.removeItem('knock_manager_session')
      ;(remember ? localStorage : sessionStorage).setItem('knock_manager_session', JSON.stringify(session))
      onAuthenticated({ user: result.user, role })
    } catch (err) { setError(err.message || 'Đăng nhập chưa thành công. Vui lòng thử lại.') }
    finally { setBusy(false) }
  }

  async function resetPassword() {
    setError(''); setMessage('')
    if (!email.trim()) { setError('Nhập email quản trị để nhận liên kết đặt lại mật khẩu.'); return }
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(window.location.origin + '/#manager-login')}`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() })
      })
      if (!response.ok) { const result = await response.json(); throw new Error(result.msg || result.message || 'Không gửi được email khôi phục.') }
      setMessage('Nếu email thuộc một tài khoản quản lý, liên kết đặt lại mật khẩu sẽ được gửi đến hộp thư đó.')
    } catch (err) { setError(err.message) }
  }

  return (
    <main className="staff-login-page">
      <section className="staff-login-brand-panel">
        <a className="staff-login-brand" href="#home"><strong>knock.</strong><small>HOMESTAY</small></a>
        <div className="staff-login-pitch">
          <span>HỆ THỐNG QUẢN TRỊ &amp; ĐIỀU HÀNH</span>
          <h1>Quản lý doanh thu.<br/>Tối ưu vận hành.</h1>
          <p>Thiết lập danh mục phòng, duyệt tiền cọc chuyển khoản, cấu hình khóa phòng và theo dõi báo cáo doanh thu kinh doanh.</p>
        </div>
        <div className="staff-login-carousel">
          <button type="button" aria-label="Ảnh trước" onClick={() => changePhoto((photoIndex + photos.length - 1) % photos.length)}>‹</button>
          <div className="staff-login-dots">
            {photos.map((_, index) => (
              <button key={index} className={index === photoIndex ? 'active' : ''} aria-label={`Xem ảnh ${index + 1}`} aria-current={index === photoIndex ? 'true' : undefined} onClick={() => changePhoto(index)}/>
            ))}
          </div>
          <button type="button" aria-label="Ảnh tiếp theo" onClick={() => changePhoto((photoIndex + 1) % photos.length)}>›</button>
        </div>
        <div className="staff-login-photo-stage">
          <img key={photos[photoIndex]} className={`staff-login-photo${previousPhoto === null || photoTransitioning ? ' is-visible' : ''}`} src={photos[photoIndex]} alt="Không gian phòng Knock Homestay"/>
          {previousPhoto !== null && <img className={`staff-login-photo staff-login-photo-outgoing${photoTransitioning ? ' is-transitioning' : ''}`} src={photos[previousPhoto]} alt="" aria-hidden="true"/>}
        </div>
        <small className="staff-login-copyright">© 2026 Knock Homestay · Phân hệ Quản lý / Chủ homestay (FR-07 → FR-11)</small>
      </section>

      <section className="staff-login-form-panel">
        <form className="staff-login-form" onSubmit={signIn} noValidate>
          <div className="staff-login-heading">
            <h2>CỔNG QUẢN LÝ</h2>
            <p>Dành cho Chủ homestay và Quản trị viên.</p>
          </div>
          {error && <div className="staff-login-alert" role="alert"><strong>ⓘ &nbsp;Đăng nhập chưa thành công</strong><span>{error}</span></div>}
          {message && <div className="staff-login-message" role="status">{message}</div>}

          <label className={`staff-login-field ${fieldErrors.email ? 'has-error' : ''}`}>
            <span>Email quản lý</span>
            <div>
              <span aria-hidden="true">✉</span>
              <input autoComplete="username" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: '' })) }} placeholder="quanly@knockhomestay.vn" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'manager-email-error' : undefined} required/>
            </div>
            {fieldErrors.email && <small className="staff-login-field-error" id="manager-email-error">{fieldErrors.email}</small>}
          </label>

          <label className={`staff-login-field ${fieldErrors.password ? 'has-error' : ''}`}>
            <span>Mật khẩu</span>
            <div className="staff-login-password">
              <span aria-hidden="true">♙</span>
              <input id="manager-password" name="password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: '' })) }} placeholder="Nhập mật khẩu quản trị" aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'manager-password-error' : undefined} required/>
              <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPassword ? 'Ẩn' : 'Hiện'}</button>
            </div>
            {fieldErrors.password && <small className="staff-login-field-error" id="manager-password-error">{fieldErrors.password}</small>}
          </label>

          <div className="staff-login-options">
            <label><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)}/> Ghi nhớ đăng nhập</label>
            <button type="button" onClick={resetPassword}>Quên mật khẩu?</button>
          </div>

          <button className="staff-login-submit" disabled={busy}>{busy ? 'ĐANG XÁC THỰC…' : 'ĐĂNG NHẬP QUẢN LÝ'}</button>

          <div className="staff-login-role-info">
            <strong>Chức năng phân hệ Quản lý</strong>
            <div><span>FR-07 &amp; FR-11</span><span>Quản lý danh mục phòng &amp; khóa phòng</span></div>
            <div><span>FR-08 &amp; FR-09</span><span>Duyệt tiền cọc &amp; cấp mã Smart Lock</span></div>
            <div><span>FR-10</span><span>Báo cáo doanh thu &amp; tỷ lệ lấp đầy</span></div>
          </div>

          <a className="staff-login-preview-link" href="#manager-preview" onClick={(e) => { e.preventDefault(); if (onPreviewManager) onPreviewManager(); else window.location.hash = '#manager-preview' }}>Xem thử giao diện quản trị (Demo) →</a>
        </form>
      </section>
    </main>
  )
}
