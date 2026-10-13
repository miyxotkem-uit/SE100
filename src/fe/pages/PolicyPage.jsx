import gardenSide from '../assets/garden-side.png'

const policySections = [
  ['Nhận & trả phòng', 'Nhận phòng: 14:00 · Trả phòng: 12:00. Nhận sớm trước 12:00 hoặc trả muộn sau 14:00: phụ thu 30–50% giá phòng. Vui lòng trao đổi trước để kiểm tra khả năng đáp ứng.'],
  ['Số khách & phụ thu', 'Mỗi căn tiêu chuẩn 2 khách, tối đa 3 khách. Vượt số khách tiêu chuẩn: phụ thu X VNĐ/người. X: [ĐIỀN SAU]. Nhóm minh họa ở 2 người lớn mỗi căn: phụ thu 0đ.'],
  ['Trẻ em', 'Độ tuổi miễn phí: [ĐIỀN SAU: X tuổi]. Quy tắc tính trẻ em vào sức chứa: [ĐIỀN SAU].'],
  ['Thú cưng', 'Cho phép thú cưng: [ĐIỀN SAU]. Phí thú cưng và điều kiện áp dụng: [ĐIỀN SAU].'],
  ['Đặt phòng & thanh toán', 'Phòng được giữ 15 phút để thanh toán cọc. Tỷ lệ cọc: [ĐIỀN SAU: 50% hoặc 100%]. Tiền cọc: chờ cấu hình tỷ lệ. Thanh toán bằng VNPAY hoặc chuyển khoản ngân hàng. Hỗ trợ POS: [ĐIỀN SAU].'],
]

export default function PolicyPage({ onBackToSearch, onContact }) {
  return (
    <main className="policy-page">
      <section className="page-intro">
        <p className="eyebrow">AN TÂM TRƯỚC KHI GÕ CỬA</p>
        <h1>Rõ ràng để bạn yên tâm nghỉ ngơi.</h1>
        <p className="intro-copy">Tất cả chính sách lưu trú, hủy phòng và thanh toán của Knock trong một nơi. Đọc kỹ trước khi xác nhận đặt phòng.</p>
      </section>
      <div className="policy-layout">
        <section className="policy-full-card">
          <div className="policy-section first-policy-section">
            <h2>Hủy phòng & hoàn tiền</h2>
            <p>Tỷ lệ hoàn tiền theo thời điểm hủy trước ngày nhận phòng.</p>
            <div className="refund-table">
              <div className="refund-row table-head"><strong>Thời điểm hủy</strong><strong>Hoàn tiền</strong></div>
              <div className="refund-row"><span>Trước 3 ngày</span><strong>100%</strong></div>
              <div className="refund-row"><span>Trước 1–2 ngày</span><strong>50%</strong></div>
              <div className="refund-row"><span>Trong 24 giờ / Không đến</span><strong className="no-refund">0%</strong></div>
            </div>
          </div>
          {policySections.map(([title, text]) => <section className="policy-section" key={title}><h2>{title}</h2><p>{text}</p></section>)}
          <p className="policy-footnote">[ĐIỀN SAU] là dữ liệu cần cấu hình bởi homestay, không phải thông tin khách cần nhập.</p>
        </section>
        <aside className="policy-sidebar">
          <img src={gardenSide} alt="Khu vườn và lối vào Knock Homestay" />
          <section className="support-card">
            <h2>Một chuyến đi thật nhẹ nhàng.</h2>
            <p>Chúng mình luôn muốn bạn hiểu rõ chính sách trước khi chọn một khoảng nghỉ.</p>
            <button className="secondary-button" type="button" onClick={onContact}>Liên hệ Knock ↗</button>
            <button className="primary-button" type="button" onClick={onBackToSearch}>Tìm phòng ↗</button>
          </section>
          <p className="summary-footnote">Các mục [ĐIỀN SAU] sẽ được homestay bổ sung trước khi vận hành.</p>
        </aside>
      </div>
    </main>
  )
}
