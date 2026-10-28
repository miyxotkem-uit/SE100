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
  if (['staff', 'employee', 'nhan_vien', 'nhân viên', 'receptionist', 'le_tan'].includes(role)) return 'staff'
  if (['manager', 'owner', 'quan_ly', 'quản lý'].includes(role)) return 'staff' // Cho phép cả quản lý xem phân hệ nhân viên nếu cần
  return 'staff'
}

export default function StaffLoginPage({ onAuthenticated, onPreviewStaff }) {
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
    if (!normalizedEmail) { setFieldErrors({ email: 'Vui lòng nhập email công việc.' }); return }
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
      localStorage.removeItem('knock_staff_session'); sessionStorage.removeItem('knock_staff_session')
      ;(remember ? localStorage : sessionStorage).setItem('knock_staff_session', JSON.stringify(session))
      onAuthenticated({ user: result.user, role })
    } catch (err) { setError(err.message || 'Đăng nhập chưa thành công. Vui lòng thử lại.') }
    finally { setBusy(false) }
  }

  async function resetPassword() {
    setError(''); setMessage('')
    if (!email.trim()) { setError('Nhập email công việc để nhận liên kết đặt lại mật khẩu.'); return }
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(window.location.origin + '/#staff-login')}`, {
        method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() })
      })
      if (!response.ok) { const result = await response.json(); throw new Error(result.msg || result.message || 'Không gửi được email khôi phục.') }
      setMessage('Nếu email thuộc một tài khoản nhân viên, liên kết đặt lại mật khẩu sẽ được gửi đến hộp thư đó.')
    } catch (err) { setError(err.message) }
  }

  return (
    <main className="staff-login-page">
      <section className="staff-login-brand-panel">
        <a className="staff-login-brand" href="#home"><strong>knock.</strong><small>HOMESTAY</small></a>
        <div className="staff-login-pitch">
          <span>HỆ THỐNG VẬN HÀNH NHÂN VIÊN</span>
          <h1>Tiếp đón chu đáo.<br/>Vận hành nhịp nhàng.</h1>
          <p>Xử lý nhận phòng, trả phòng, lưu trữ thông tin CCCD và điều phối dọn dẹp phòng homestay.</p>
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
        <small className="staff-login-copyright">© 2026 Knock Homestay · Phân hệ nhân viên (FR-12 & FR-13)</small>
      </section>

      <section className="staff-login-form-panel">
        <form className="staff-login-form" onSubmit={signIn} noValidate>
          <div className="staff-login-heading">
            <h2>CỔNG NHÂN VIÊN</h2>
            <p>Dành cho nhân viên lễ tân và nhân viên dọn dẹp.</p>
          </div>
          {error && <div className="staff-login-alert" role="alert"><strong>ⓘ &nbsp;Đăng nhập chưa thành công</strong><span>{error}</span></div>}
          {message && <div className="staff-login-message" role="status">{message}</div>}

          <label className={`staff-login-field ${fieldErrors.email ? 'has-error' : ''}`}>
            <span>Email nhân viên</span>
            <div>
              <span aria-hidden="true">✉</span>
              <input autoComplete="username" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: '' })) }} placeholder="letan@knockhomestay.vn" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'staff-email-error' : undefined} required/>
            </div>
            {fieldErrors.email && <small className="staff-login-field-error" id="staff-email-error">{fieldErrors.email}</small>}
          </label>

          <label className={`staff-login-field ${fieldErrors.password ? 'has-error' : ''}`}>
            <span>Mật khẩu</span>
            <div className="staff-login-password">
              <span aria-hidden="true">♙</span>
              <input id="staff-password" name="password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: '' })) }} placeholder="Nhập mật khẩu" aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'staff-password-error' : undefined} required/>
              <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPassword ? 'Ẩn' : 'Hiện'}</button>
            </div>
            {fieldErrors.password && <small className="staff-login-field-error" id="staff-password-error">{fieldErrors.password}</small>}
          </label>

          <div className="staff-login-options">
            <label><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)}/> Ghi nhớ đăng nhập</label>
            <button type="button" onClick={resetPassword}>Quên mật khẩu?</button>
          </div>

          <button className="staff-login-submit" disabled={busy}>{busy ? 'ĐANG XÁC THỰC…' : 'ĐĂNG NHẬP NHÂN VIÊN'}</button>

          <div className="staff-login-role-info">
            <strong>Nghiệp vụ phân hệ nhân viên</strong>
            <div><span>FR-12 · Lễ tân</span><span>Check-in / Check-out, lưu CCCD/Hộ chiếu</span></div>
            <div><span>FR-13 · Dọn dẹp</span><span>Danh sách phòng dọn, cập nhật phòng sạch</span></div>
          </div>

          <a className="staff-login-preview-link" href="#staff-preview" onClick={(e) => { e.preventDefault(); if (onPreviewStaff) onPreviewStaff(); else window.location.hash = '#staff-preview' }}>Xem thử giao diện nhân viên (Demo) →</a>
        </form>
      </section>
    </main>
  )
}
