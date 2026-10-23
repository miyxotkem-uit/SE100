export default function ContactPage({ onBackToSearch, onOpenPolicy }) {
  return (
    <main className="contact-page">
      <section className="page-intro" aria-labelledby="contact-title">
        <p className="eyebrow">KNOCK HOMESTAY</p>
        <h1 id="contact-title">Liên hệ Knock.</h1>
        <p className="intro-copy">Một góc nhỏ, một khoảng nghỉ riêng.</p>
      </section>

      <section className="contact-card">
        <span className="contact-mark" aria-hidden="true">k.</span>
        <div>
          <h2>Knock Homestay</h2>
          <p>Thông tin hiện có trong giao diện minh họa.</p>
          <p className="contact-note">Kênh liên hệ cụ thể chưa được cung cấp.</p>
        </div>
      </section>

      <div className="contact-actions">
        <button className="secondary-button" type="button" onClick={onOpenPolicy}>Xem chính sách</button>
        <button className="primary-button" type="button" onClick={onBackToSearch}>Tìm phòng ↗</button>
      </div>
    </main>
  )
}
