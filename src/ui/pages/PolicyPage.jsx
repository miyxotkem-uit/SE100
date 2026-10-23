import gardenSide from '../assets/garden-side.png'
import { useEffect, useState } from 'react'

const policySections = [
  ['Đặt phòng & thanh toán', 'Khi xác nhận đặt phòng, lịch được giữ trong 15 phút. Trong thời gian này, vui lòng thanh toán cọc 30% hoặc toàn bộ 100%. Nếu chưa nhận được thanh toán sau 15 phút, phòng được tự động nhả để khách khác đặt.'],
  ['Hủy phòng & hoàn cọc', 'Hủy trước ngày nhận phòng từ 3 ngày: hoàn cọc 100%. Hủy trước 1–2 ngày: hoàn cọc 50%. Hủy trong vòng 24 giờ: không hoàn tiền. Tiền hoàn được xử lý không quá 72 giờ sau khi xác nhận hủy thành công.'],
  ['Không đến nhận phòng', 'Phòng được giữ đến 18:00 ngày nhận phòng. Sau thời điểm này, đơn đặt cọc sẽ tự động bị hủy, không hoàn tiền và phòng có thể được mở cho khách khác. Đơn đã thanh toán đủ 100% vẫn được giữ phòng.'],
  ['Sức chứa & phụ thu khách thêm', 'Mỗi hạng phòng có sức chứa riêng như bảng bên dưới. Khách vượt số lượng tiêu chuẩn phụ thu 200.000đ/người/đêm, gồm giường phụ, chăn ga, khăn tắm và đồ dùng cá nhân. Không thể đặt nếu tổng khách vượt sức chứa tối đa.'],
  ['Trẻ em', 'Một trẻ dưới 6 tuổi được miễn phí khi ngủ chung giường với bố mẹ. Trẻ từ 6 đến dưới 12 tuổi phụ thu 100.000đ/đêm khi ngủ chung. Từ 12 tuổi trở lên tính như người lớn và phụ thu 200.000đ/đêm kèm giường phụ.'],
  ['Nhận & trả phòng', 'Nhận phòng từ 14:00, trả phòng trước 12:00. Nhận sớm trước 12:00 hoặc trả muộn sau 14:00 có thể phụ thu 30–50% giá phòng; vui lòng liên hệ trước để kiểm tra phòng trống.'],
  ['Thú cưng', 'Phụ thu 200.000đ/thú cưng, tối đa 2 con. Phí gồm vệ sinh đặc biệt và nệm ngủ cho thú cưng dưới 8kg.'],
]

export default function PolicyPage({ onBackToSearch, onContact }) {
  const [rooms, setRooms] = useState([])

  useEffect(() => {
    fetch('https://canlufoxuqllcbjquyjo.supabase.co/rest/v1/rooms?select=id,name,type,price,max_guests&order=id', {
      headers: {
        apikey: 'sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU',
        Authorization: 'Bearer sb_publishable_ASDCll3Lt8K67o_tbRyuRg_8kwGLXwU'
      }
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Supabase rooms returned ${response.status}`)
        return response.json()
      })
      .then((data) => { if (Array.isArray(data)) setRooms(data) })
      .catch((error) => console.warn('Không tải được sức chứa và giá phòng từ Supabase:', error))
  }, [])

  const formatMoney = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`

  return (
    <main className="policy-page">
      <section className="page-intro">
        <p className="eyebrow">THÔNG TIN LƯU TRÚ</p>
        <h1>Rõ ràng để bạn yên tâm nghỉ ngơi.</h1>
        <p className="intro-copy">Giá phòng, sức chứa và chính sách của Knock trong một nơi. Vui lòng đọc trước khi xác nhận đặt phòng.</p>
      </section>
      <div className="policy-layout">
        <section className="policy-full-card">
          <section className="policy-section first-policy-section">
            <h2>Các hạng phòng & giá tham khảo</h2>
            <div className="policy-room-list">
              {rooms.map((room) => (
                <article className="policy-room-row" key={room.id}>
                  <div><strong>{room.name}</strong><p>{room.type || `Tối đa ${room.max_guests ?? '—'} khách`}</p></div>
                  <strong>{formatMoney(room.price_min ?? room.price)}{Number(room.price_max) > Number(room.price_min ?? room.price) ? `–${formatMoney(room.price_max)}` : ''}/đêm</strong>
                </article>
              ))}
            </div>
            <p>{rooms.length ? 'Tên phòng, sức chứa và giá lấy từ bảng rooms trên Supabase.' : 'Đang tải giá và sức chứa từ Supabase.'} Giá có thể thay đổi theo thời điểm.</p>
          </section>
          <div className="policy-section">
            <h2>Hủy phòng & hoàn tiền</h2>
            <div className="refund-table">
              <div className="refund-row table-head"><strong>Thời điểm hủy</strong><strong>Hoàn cọc</strong></div>
              <div className="refund-row"><span>Trước 3 ngày</span><strong>100%</strong></div>
              <div className="refund-row"><span>Trước 1–2 ngày</span><strong>50%</strong></div>
              <div className="refund-row"><span>Trong vòng 24 giờ</span><strong className="no-refund">0%</strong></div>
            </div>
          </div>
          {policySections.map(([title, text]) => <section className="policy-section" key={title}><h2>{title}</h2><p>{text}</p></section>)}
        </section>
        <aside className="policy-sidebar">
          <img src={gardenSide} alt="Khu vườn và lối vào Knock Homestay" />
          <section className="support-card">
            <h2>Một chuyến đi thật nhẹ nhàng.</h2>
            <p>Liên hệ với Knock nếu bạn cần hỗ trợ chọn phòng hoặc xác nhận mức giá.</p>
            <button className="secondary-button" type="button" onClick={onContact}>Liên hệ Knock ↗</button>
            <button className="primary-button" type="button" onClick={onBackToSearch}>Tìm phòng ↗</button>
          </section>
        </aside>
      </div>
    </main>
  )
}
