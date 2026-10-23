import './CancellationHeader.css'

export default function CancellationHeader({ onContactClick, onHomeClick }) {
  return (
    <header className="cancellation-header">
      <div className="cancellation-header-brand" onClick={onHomeClick} role="button" tabIndex={0}>
        <span className="brand-title">knock.</span>
        <span className="brand-sub">HOMESTAY</span>
      </div>

      <div className="cancellation-header-title">
        <span>QUẢN LÝ ĐẶT PHÒNG</span>
      </div>

      <div className="cancellation-header-action">
        <button
          type="button"
          className="header-contact-btn"
          onClick={onContactClick}
        >
          <svg className="contact-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Liên hệ Knock</span>
        </button>
      </div>
    </header>
  )
}
