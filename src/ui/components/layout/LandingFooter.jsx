export default function LandingFooter({ onFindRooms }) {
  return (
    <footer className="landing-footer">
      <div className="landing-footer-columns">
        <div className="landing-footer-brand">
          <a href="#home">knock.</a>
          <small>HOMESTAY</small>
          <p>Gõ cửa bình yên.<br />Ở lại với những điều giản dị.</p>
        </div>
        <section>
          <h2>Khám phá Knock</h2>
          <a href="#about">Giới thiệu</a>
          <a href="#stay">Chỗ ở · Nook 1 &amp; Nook 2</a>
          <a href="#amenities">Tiện ích</a>
          <a href="#gallery">Hình ảnh</a>
        </section>
        <section>
          <h2>Kế hoạch lưu trú</h2>
          <button type="button" onClick={onFindRooms}>Tìm phòng</button>
          <a href="#rates">Giá phòng</a>
          <a href="#plan">Yêu cầu tư vấn</a>
          <a href="#reviews">Cảm nhận khách hàng</a>
        </section>
        <section>
          <h2>Thông tin cần biết</h2>
          <span>Chính sách và thông tin liên hệ sẽ được cập nhật.</span>
        </section>
      </div>
      <div className="landing-footer-legal">
        <span>© Knock Homestay</span>
        <span>Một khoảng nghỉ riêng, theo nhịp của bạn.</span>
      </div>
    </footer>
  )
}
