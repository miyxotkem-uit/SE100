import './CancellationFooter.css'

export default function CancellationFooter({
  bookingCode = 'KN-261024-084',
}) {
  return (
    <footer className="cancellation-footer">
      <div className="footer-security-bar">
        <svg className="lock-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span>Link riêng từ email đã nhận diện đặt phòng. Không cần đăng nhập lại mã; vui lòng không chia sẻ link.</span>
      </div>

      <div className="footer-bottom-bar">
        <span className="footer-copyright">
          © Knock Homestay · Một khoảng nghỉ riêng, theo nhịp của bạn.
        </span>
        <span className="footer-demo-link">
          Link mẫu: /dat-phong/{bookingCode}/huy?token=••••••••
        </span>
      </div>
    </footer>
  )
}
