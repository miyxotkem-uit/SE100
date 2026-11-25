const { randomUUID } = require('node:crypto')
const { supabase } = require('./supabaseClient')
const { PhongRepository, chuanHoaTrangThai } = require('./phongRepository')

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu phục vụ phân hệ Nhân viên & Quản lý.
 * Thuần túy thao tác CSDL Supabase (bảng bookings, rooms, storage), không chứa quy tắc tầng domain/app.
 */
class NhanVienRepository {
  constructor() {
    this._phong = new PhongRepository()
    this._bookingCache = new Map()
  }

  _layHomNay() {
    return new Date().toLocaleDateString('sv-SE')
  }

  _chuanHoaDanhSachPhong(booking) {
    const ids = [...new Set([...(booking.room_ids || []), booking.room_id].filter(Boolean).map(String))]
    return ids
  }

  _laDonDaHuy(booking) {
    const st = String(booking?.status || '').toLowerCase()
    return ['da_huy', 'huy', 'cancelled', 'canceled', 'expired'].includes(st)
  }

  _dangChiemPhong(booking, dayStr) {
    if (this._laDonDaHuy(booking)) return false
    return booking.check_in <= dayStr && booking.check_out > dayStr
  }

  /**
   * ĐỌC: Lấy toàn bộ danh sách phòng qua bộ chuyển đọc bản sao.
   * Đảm bảo luôn trả về trường is_active (mặc định true nếu bản sao thiếu cột).
   */
  async docDanhSachPhong() {
    return (await this._phong.docDanhSachPhong()).map(chuanHoaTrangThai)
  }

  /**
   * ĐỌC: Lấy thông tin một phòng theo id.
   */
  async docPhongTheoId(id) {
    const phong = await this._phong.docPhongTheoId(id)
    return phong && chuanHoaTrangThai(phong)
  }


  /**
   * ĐỌC: Lấy danh sách đơn đặt phòng kèm bộ lọc trạng thái, tìm kiếm, lượt nhận/trả phòng.
   */
  async docDanhSachDonDatPhong(filter = {}) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { status = 'all', search = '', view = 'all', today = this._layHomNay() } = filter

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Lỗi khi đọc danh sách đặt phòng: ${error.message}`)
    }

    let result = (data || []).map((booking) => {
      const cached = this._bookingCache.get(booking.id) || this._bookingCache.get(booking.booking_code)
      return cached ? { ...booking, ...cached } : booking
    })

    // Lọc theo từ khóa tìm kiếm (mã đơn, tên, số điện thoại, email)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter((b) => {
        const text = `${b.booking_code || ''} ${b.guest_name || ''} ${b.guest_phone || ''} ${b.guest_email || ''}`.toLowerCase()
        return text.includes(q)
      })
    }

    // Lọc theo trạng thái
    if (status && status !== 'all') {
      if (status === 'cancelled' || status === 'da_huy') {
        result = result.filter((b) => this._laDonDaHuy(b))
      } else {
        result = result.filter((b) => b.status === status)
      }
    }

    // Lọc theo lượt nhận hoặc trả phòng hôm nay
    if (view === 'arrivals') {
      result = result.filter((b) => b.status === 'da_dat' && b.check_in <= today)
    } else if (view === 'departures') {
      result = result.filter((b) => b.status === 'da_nhan_phong' && b.check_out <= today)
    }

    return result
  }

  /**
   * ĐỌC: Lấy thông tin đơn đặt phòng theo id hoặc mã đơn.
   */
  async docDonDatPhong(idOrCode) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    let query = supabase.from('bookings').select('*')
    if (String(idOrCode).includes('-') && idOrCode.length > 20) {
      query = query.eq('id', idOrCode)
    } else {
      query = query.eq('booking_code', String(idOrCode))
    }

    const { data, error } = await query.maybeSingle()
    if (error) {
      throw new Error(`Lỗi khi đọc đơn ${idOrCode}: ${error.message}`)
    }

    if (!data) return null
    const cached = this._bookingCache.get(data.id) || this._bookingCache.get(data.booking_code)
    return cached ? { ...data, ...cached, identity_path: data.identity_path } : data
  }

  /**
   * ĐỌC: Lấy các chỉ số tổng quan trong ngày cho màn hình nhân viên.
   */
  async docTongQuanHomNay(homNay = null) {
    const todayStr = homNay || this._layHomNay()
    const [rooms, bookings] = await Promise.all([
      this.docDanhSachPhong(),
      this.docDanhSachDonDatPhong()
    ])

    const liveBookings = bookings.filter((b) => !this._laDonDaHuy(b))
    const arrivals = liveBookings.filter((b) => b.status === 'da_dat' && b.check_in <= todayStr)
    const departures = liveBookings.filter((b) => b.status === 'da_nhan_phong' && b.check_out <= todayStr)
    const pendingPayments = bookings.filter((b) => b.status === 'cho_duyet_coc')

    const roomsFreeToday = rooms.filter((room) => {
      const isOccupied = liveBookings.some((b) => {
        const roomIds = this._chuanHoaDanhSachPhong(b)
        return roomIds.includes(String(room.id)) && this._dangChiemPhong(b, todayStr)
      })
      return !isOccupied
    }).length

    const upcoming = liveBookings
      .filter((b) => b.check_in >= todayStr)
      .sort((a, b) => a.check_in.localeCompare(b.check_in))
      .slice(0, 5)

    return {
      today: todayStr,
      arrivalsCount: arrivals.length,
      arrivalsGuests: arrivals.reduce((sum, b) => sum + (Number(b.guests_count) || 0), 0),
      departuresCount: departures.length,
      departuresGuests: departures.reduce((sum, b) => sum + (Number(b.guests_count) || 0), 0),
      roomsFreeToday,
      totalRooms: rooms.length,
      pendingPaymentsCount: pendingPayments.length,
      pendingPaymentsTotal: pendingPayments.reduce((sum, b) => sum + (Number(b.total_price) || 0), 0),
      upcoming
    }
  }

  /**
   * ĐỌC: Lấy dữ liệu ma trận lịch phòng 7 ngày.
   */
  async docLichPhong7Ngay(startDate = null) {
    const start = startDate ? new Date(startDate) : new Date()
    start.setHours(12, 0, 0, 0)

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(d.getDate() + i)
      return d.toLocaleDateString('sv-SE')
    })

    const [rooms, bookings] = await Promise.all([
      this.docDanhSachPhong(),
      this.docDanhSachDonDatPhong()
    ])

    const matrix = rooms.map((room) => {
      const schedule = days.map((dayStr) => {
        const booking = bookings.find((b) => {
          const roomIds = this._chuanHoaDanhSachPhong(b)
          return roomIds.includes(String(room.id)) && this._dangChiemPhong(b, dayStr)
        })
        return {
          date: dayStr,
          status: booking ? 'occupied' : 'free',
          booking: booking || null
        }
      })
      return {
        room,
        schedule
      }
    })

    return { days, matrix }
  }

  /**
   * LƯU: Cập nhật thông tin / trạng thái đơn đặt phòng.
   */
  async capNhatDonDatPhong(idOrCode, patch) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const don = await this.docDonDatPhong(idOrCode)
    if (!don) {
      throw new Error(`Không tìm thấy đơn đặt phòng: ${idOrCode}`)
    }

    // Ghi runtime cache
    const existingCache = this._bookingCache.get(don.id) || {}
    const updated = { ...don, ...existingCache, ...patch }
    this._bookingCache.set(don.id, updated)
    if (don.booking_code) {
      this._bookingCache.set(don.booking_code, updated)
    }

    const { data, error } = await supabase
      .from('bookings')
      .update(patch)
      .eq('id', don.id)
      .select()
      .maybeSingle()

    if (error) {
      // Nếu lỗi cột mở rộng, runtime cache đã lưu giữ
      return updated
    }

    return data || updated
  }

  /**
   * LƯU: Quản lý duyệt chuyển khoản (cho_duyet_coc -> da_dat).
   */
  async xacNhanThanhToan(idOrCode, soTienDaDoiChieu) {
    const don = await this.docDonDatPhong(idOrCode)
    if (!don || don.status !== 'cho_duyet_coc' || !['bank', 'chuyen_khoan'].includes(don.payment_method)
      || !don.receipt_url?.trim()) throw new Error('Đơn không ở trạng thái chờ duyệt cọc.')
    const total = Number(don.total_price)
    const paid = Number(soTienDaDoiChieu)
    if (!Number.isSafeInteger(paid) || paid <= 0 || !Number.isSafeInteger(total)
      || (paid !== Math.round(total * 0.3) && paid !== total)) throw new Error('Tiền đã đối chiếu phải bằng 30% hoặc 100% tổng đơn.')
    const { data, error } = await supabase.from('bookings')
      .update({ status: 'da_dat', deposit_paid: paid })
      .eq('id', don.id).eq('status', 'cho_duyet_coc').select().maybeSingle()
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Trạng thái đơn đã thay đổi, vui lòng tải lại.')
    this._bookingCache.delete(don.id)
    this._bookingCache.delete(don.booking_code)
    return data
  }

  /**
   * LƯU: Check-in nhận phòng (da_dat -> da_nhan_phong).
   * Hỗ trợ lưu trữ CCCD vào bucket guest-identification nếu có truyền file/buffer.
   */
  async xacNhanCheckIn(idOrCode, { identityFile, identityUrl } = {}) {
    const don = await this.docDonDatPhong(idOrCode)
    if (!don) {
      throw new Error(`Không tìm thấy đơn đặt phòng: ${idOrCode}`)
    }

    if (!identityFile && !identityUrl) {
      return this.capNhatDonDatPhong(don.id, { status: 'da_nhan_phong' })
    }

    if (don.status !== 'da_dat') throw new Error('Đơn đã thay đổi trạng thái. Hãy tải lại danh sách.')
    let identityPath = identityUrl
    if (identityFile) {
      const contentType = identityFile.type || 'image/jpeg'
      const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[contentType]
      if (!extension) throw new Error('Ảnh CCCD phải là JPG, PNG hoặc WEBP.')
      if (!supabase.storage) throw new Error('Chưa kết nối kho ảnh CCCD.')
      identityPath = `${don.id}/${randomUUID()}.${extension}`
      const { error } = await supabase.storage.from('guest-identification')
        .upload(identityPath, identityFile, { upsert: false, contentType })
      if (error) throw new Error(`Không tải được ảnh CCCD: ${error.message}`)
    } else if (identityPath !== don.identity_path && identityPath !== `${don.id}/identity-card`) {
      throw new Error('Đường dẫn ảnh CCCD không thuộc đơn đặt phòng.')
    }

    let saved
    let rejected = false
    try {
      const { data, error, status } = await supabase.from('bookings')
        .update({ status: 'da_nhan_phong', identity_path: identityPath })
        .eq('id', don.id).eq('status', 'da_dat').select().maybeSingle()
      if (error) {
        const code = error.code ?? ''
        // Lỗi SQL xác định PATCH bị từ chối. Lỗi kết nối hoặc hoàn tất chưa rõ cần đọc lại.
        rejected = !(status >= 500) && /^[0-9A-Z]{5}$/.test(code) && !/^(08|40003|57P0[1-3])/.test(code)
        throw new Error(`Không lưu được ảnh CCCD vào đơn: ${error.message}`)
      }
      if (!data) throw new Error('Đơn đã thay đổi trạng thái. Hãy tải lại danh sách.')
      saved = data
    } catch (error) {
      // Đọc lại sau lỗi để giữ ảnh đã được PATCH gắn vào đơn dù mất phản hồi.
      const lookup = rejected ? null : await Promise.resolve(supabase.from('bookings').select('*').eq('id', don.id).maybeSingle())
        .catch(() => null)
      const current = lookup?.error ? null : lookup?.data
      if (current?.identity_path === identityPath && ['da_nhan_phong', 'da_tra_phong'].includes(current.status)) {
        saved = current
      } else {
        if (identityFile && (rejected || (current && current.status !== 'da_dat' && current.identity_path !== identityPath))) {
          await Promise.resolve(supabase.storage.from('guest-identification').remove([identityPath])).catch(() => {})
        }
        throw error
      }
    }
    this._bookingCache.delete(don.id)
    this._bookingCache.delete(don.booking_code)
    return saved
  }

  /**
   * LƯU: Check-out trả phòng (da_nhan_phong -> da_tra_phong).
   */
  async xacNhanCheckOut(idOrCode) {
    return this.capNhatDonDatPhong(idOrCode, { status: 'da_tra_phong' })
  }

  /**
   * LƯU: Hủy đơn đặt phòng (chuyển sang da_huy).
   */
  async huyDon(idOrCode, reason = '') {
    const patch = { status: 'da_huy' }
    return this.capNhatDonDatPhong(idOrCode, patch)
  }

  /**
   * ĐỌC: Lấy liên kết ảnh CCCD có chữ ký (Signed URL hết hạn sau expiresIn giây).
   */
  async layLienKetCCCD(idOrCode, expiresIn = 300) {
    if (!supabase?.storage) return null
    const don = await this.docDonDatPhong(idOrCode)
    if (!don) return null

    try {
      const objectPath = don.identity_path || `${don.id}/identity-card`
      const { data, error } = await supabase.storage
        .from('guest-identification')
        .createSignedUrl(objectPath, expiresIn)

      if (error || !data?.signedUrl) return null
      return data.signedUrl
    } catch {
      return null
    }
  }

  /**
   * TIỆN ÍCH: Tạo nhanh một đơn đặt phòng mẫu trên Supabase để phục vụ kiểm thử.
   */
  async khoiTaoDonMau(donMau = {}) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const bookingCode = donMau.bookingCode || `NV-${Date.now().toString().slice(-6)}`
    const record = {
      booking_code: bookingCode,
      room_id: donMau.roomId || 'nook1',
      room_ids: donMau.roomIds || [donMau.roomId || 'nook1'],
      guest_name: donMau.guestName || 'Nguyễn Nhân Viên Test',
      guest_phone: String(donMau.guestPhone || `0${require('node:crypto').randomInt(1_000_000_000).toString().padStart(9, '0')}`).replace(/\s+/g, ''),
      ...(donMau.adminOverrideCode ? { admin_override_code: donMau.adminOverrideCode } : {}),
      guest_email: donMau.guestEmail || 'nvtest@example.com',
      guest_note: donMau.guestNote || 'Đơn test chức năng nhân viên',
      check_in: donMau.checkIn || this._layHomNay(),
      check_out: donMau.checkOut || new Date(Date.now() + 86400000 * 2).toLocaleDateString('sv-SE'),
      guests_count: Number(donMau.guestsCount || 2),
      room_price: Number(donMau.roomPrice || 1200000),
      nights: Number(donMau.nights || 2),
      total_price: Number(donMau.totalPrice || 2400000),
      payment_method: donMau.paymentMethod || 'bank',
      receipt_url: donMau.receiptUrl || 'https://example.com/receipt.png',
      status: donMau.status || 'cho_thanh_toan'
    }

    const { data, error } = await supabase
      .from('bookings')
      .insert([record])
      .select()
      .single()

    if (error) {
      throw new Error(`Lỗi tạo đơn đặt phòng mẫu: ${error.message}`)
    }

    return data
  }
}

module.exports = { NhanVienRepository }
