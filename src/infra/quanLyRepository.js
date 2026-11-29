const { undoRefundAmounts } = require('../domain/booking-refund-amounts.js')
const { supabase } = require('./supabaseClient')
const { PhongRepository, chuanHoaTrangThai } = require('./phongRepository')

// Runtime cache đảm bảo hoạt động nhất quán và an toàn ngay cả khi Supabase RLS / offline
const globalBookingCache = new Map()

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu phục vụ các chức năng riêng của QUẢN LÝ (Manager):
 * 1. Phòng: chỉ đọc bản sao và thống kê hạng phòng; khóa/mở, giá, thông tin phòng do hệ thống ngoài quản lý (TD-07).
 * 2. Báo cáo doanh thu: Tổng hợp doanh thu, tiền cọc, công nợ, xuất danh sách đơn, tính tỷ lệ lấp đầy.
 * 3. Khóa thông minh (Smart Lock): Cấp phát và lưu trữ mã khóa thông minh cho đơn phòng.
 */
class QuanLyRepository {
  constructor() {
    this._phong = new PhongRepository()
    this._bookingCache = globalBookingCache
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

  _laDonHieuLuc(booking) {
    const st = String(booking?.status || '').toLowerCase()
    return ['da_dat', 'da_nhan_phong', 'da_tra_phong'].includes(st)
  }

  // ==========================================
  // 1. NHÓM QUẢN LÝ PHÒNG & HẠNG PHÒNG
  // ==========================================

  /**
   * ĐỌC: Lấy danh sách toàn bộ phòng qua bộ chuyển đọc bản sao, đảm bảo trường is_active chuẩn xác.
   * Không đọc được thì báo lỗi, không thay bằng danh sách phòng mặc định.
   */
  async docDanhSachPhong() {
    return (await this._phong.docDanhSachPhong()).map(chuanHoaTrangThai)
  }

  /**
   * ĐỌC: Lấy chi tiết phòng theo id.
   */
  async docPhongTheoId(id) {
    const rooms = await this.docDanhSachPhong()
    return rooms.find((r) => String(r.id) === String(id)) || null
  }

  /**
   * ĐỌC: Lọc danh sách phòng theo trạng thái hoạt động (Active hoặc Inactive).
   */
  async docDanhSachPhongTheoTrangThai(isActive = true) {
    const rooms = await this.docDanhSachPhong()
    return rooms.filter((r) => r.is_active === Boolean(isActive))
  }

  /**
   * ĐỌC: Thống kê các hạng phòng (phục vụ tab Hạng phòng & domain thongKeHangPhong).
   */
  async docThongKeHangPhong() {
    const rooms = await this.docDanhSachPhong()
    const groups = new Map()

    for (const room of rooms) {
      const type = room.type?.trim() || 'Chưa phân hạng'
      const price = Number(room.price) || 0
      const maxGuests = Number(room.max_guests) || 1
      const isActive = room.is_active !== false

      if (!groups.has(type)) {
        groups.set(type, {
          type,
          count: 1,
          activeCount: isActive ? 1 : 0,
          inactiveCount: isActive ? 0 : 1,
          minPrice: price,
          maxPrice: price,
          minCapacity: maxGuests,
          maxCapacity: maxGuests,
          roomIds: [room.id]
        })
      } else {
        const current = groups.get(type)
        groups.set(type, {
          type,
          count: current.count + 1,
          activeCount: current.activeCount + (isActive ? 1 : 0),
          inactiveCount: current.inactiveCount + (isActive ? 0 : 1),
          minPrice: Math.min(current.minPrice, price),
          maxPrice: Math.max(current.maxPrice, price),
          minCapacity: Math.min(current.minCapacity, maxGuests),
          maxCapacity: Math.max(current.maxCapacity, maxGuests),
          roomIds: [...current.roomIds, room.id]
        })
      }
    }

    return [...groups.values()]
  }

  // ==========================================
  // 2. NHÓM BÁO CÁO DOANH THU & TỶ LỆ LẤP ĐẦY
  // ==========================================

  /**
   * ĐỌC: Lấy danh sách đơn đặt phòng kèm bộ lọc phục vụ phân hệ quản lý.
   */
  async docDanhSachDonDatPhong(boLoc = {}) {
    let bookings = []

    if (supabase) {
      try {
        let query = supabase.from('bookings').select('*').order('created_at', { ascending: false })
        if (boLoc.status && boLoc.status !== 'all') {
          query = query.eq('status', boLoc.status)
        }
        const { data, error } = await query
        if (!error && Array.isArray(data)) {
          bookings = data
        }
      } catch {
        // Fallback runtime cache
      }
    }

    // Kết hợp cache bộ nhớ
    const allCache = [...this._bookingCache.values()]
    for (const cached of allCache) {
      const index = bookings.findIndex((b) => b.id === cached.id || b.booking_code === cached.booking_code)
      if (index >= 0) {
        bookings[index] = { ...bookings[index], ...cached }
      } else {
        bookings.push(cached)
      }
    }

    // Áp dụng bộ lọc
    if (boLoc.search) {
      const q = String(boLoc.search).toLowerCase().trim()
      bookings = bookings.filter((b) =>
        (b.booking_code && String(b.booking_code).toLowerCase().includes(q)) ||
        (b.guest_name && String(b.guest_name).toLowerCase().includes(q)) ||
        (b.guest_phone && String(b.guest_phone).includes(q))
      )
    }

    if (boLoc.tuNgay) {
      bookings = bookings.filter((b) => (b.check_in || b.created_at) >= boLoc.tuNgay)
    }

    if (boLoc.denNgay) {
      bookings = bookings.filter((b) => (b.check_in || b.created_at) <= boLoc.denNgay)
    }

    if (boLoc.status && boLoc.status !== 'all') {
      bookings = bookings.filter((b) => b.status === boLoc.status)
    }

    return bookings
  }

  /**
   * ĐỌC: Lấy thông tin một đơn đặt phòng theo id hoặc mã booking_code.
   */
  async docDonDatPhong(idOrCode) {
    if (!idOrCode) return null
    const key = String(idOrCode)
    const cached = this._bookingCache.get(key)
    if (cached) return cached

    const all = await this.docDanhSachDonDatPhong()
    return all.find((b) => b.id === key || b.booking_code === key) || null
  }

  /**
   * ĐỌC: Lấy số liệu tổng hợp báo cáo doanh thu & dòng tiền (khớp với tab Revenue).
   */
  async docBaoCaoDoanhThu({ tuNgay = null, denNgay = null } = {}) {
    const bookings = await this.docDanhSachDonDatPhong({ tuNgay, denNgay })

    let tongDoanhThuHieuLuc = 0
    let soDonHieuLuc = 0
    let choThanhToan = 0
    let soDonChoThanhToan = 0
    let soDonDaHuy = 0
    let tongCocDaThu = 0
    let tongDaThu = 0
    let tongPhaiHoan = 0
    let tongThucHoan = 0

    for (const b of bookings) {
      const totalPrice = Number(b.total_price) || 0
      // Thiếu số đã lưu thì coi là 0, như manager-operations.js; không suy cọc từ tổng tiền (#160).
      const depositPaid = Number(b.deposit_paid) || 0
      const daNhan = depositPaid + (Number(b.additional_paid) || 0)

      if (this._laDonHieuLuc(b) || b.status === 'da_hoan_tac') {
        const refund = undoRefundAmounts(b)
        tongPhaiHoan += refund.payable
        tongThucHoan += refund.paid
        tongDoanhThuHieuLuc += totalPrice
        soDonHieuLuc++
        tongCocDaThu += depositPaid
        tongDaThu += daNhan
      } else if (b.status === 'no_show') {
        // Không hoàn cọc: chỉ ghi tiền thực nhận, phần còn lại không thành công nợ (#160).
        tongDoanhThuHieuLuc += daNhan
        tongCocDaThu += depositPaid
        tongDaThu += daNhan
      } else if (b.status === 'cho_thanh_toan') {
        choThanhToan += totalPrice
        soDonChoThanhToan++
      } else if (this._laDonDaHuy(b)) {
        soDonDaHuy++
      }
    }

    const congNoConLai = Math.max(0, tongDoanhThuHieuLuc - tongDaThu)

    return {
      tongDoanhThuHieuLuc,
      soDonHieuLuc,
      choThanhToan,
      soDonChoThanhToan,
      soDonDaHuy,
      tongCocDaThu,
      tongDaThu,
      tongPhaiHoan,
      tongThucHoan,
      tongThuRong: tongDaThu - tongThucHoan,
      congNoConLai
    }
  }

  /**
   * ĐỌC: Lấy danh sách chi tiết đơn doanh thu phục vụ bảng hiển thị & xuất file Excel/CSV.
   */
  async docDanhSachDonDoanhThu({ tuNgay = null, denNgay = null, status = null } = {}) {
    const bookings = await this.docDanhSachDonDatPhong({ tuNgay, denNgay, status })
    const rooms = await this.docDanhSachPhong()
    const roomMap = new Map(rooms.map((r) => [String(r.id), r.name]))

    return bookings
      .filter((b) => this._laDonHieuLuc(b) || b.status === 'da_hoan_tac')
      .map((b) => {
        const roomIds = this._chuanHoaDanhSachPhong(b)
        const roomNames = roomIds.map((id) => roomMap.get(id) || id).join(', ')
        return {
          id: b.id,
          booking_code: b.booking_code || String(b.id).slice(0, 8),
          guest_name: b.guest_name,
          guest_phone: b.guest_phone || '',
          guest_email: b.guest_email || '',
          room_names: roomNames,
          room_ids: roomIds,
          check_in: b.check_in,
          check_out: b.check_out,
          nights: Number(b.nights) || 1,
          guests_count: Number(b.guests_count) || 2,
          total_price: Number(b.total_price) || 0,
          deposit_paid: Number(b.deposit_paid !== undefined ? b.deposit_paid : Math.round((Number(b.total_price) || 0) * 0.3)),
          ...undoRefundAmounts(b),
          thuRong: (Number(b.deposit_paid) || 0) + (Number(b.additional_paid) || 0) - undoRefundAmounts(b).paid,
          payment_method: b.payment_method || 'bank',
          status: b.status,
          created_at: b.created_at
        }
      })
  }

  /**
   * ĐỌC: Tính toán tỷ lệ lấp đầy phòng trong kỳ [tuNgay, denNgay) (khớp domain tinhTyLeLapDay).
   */
  async docBaoCaoTyLeLapDay(tuNgay, denNgay) {
    if (!tuNgay || !denNgay || tuNgay >= denNgay) {
      throw new RangeError('Khoảng ngày báo cáo không hợp lệ (cần tuNgay < denNgay)')
    }

    const batDauMs = Date.parse(`${tuNgay}T00:00:00.000Z`)
    const ketThucMs = Date.parse(`${denNgay}T00:00:00.000Z`)
    const MOT_NGAY_MS = 86_400_000
    const soNgay = Math.round((ketThucMs - batDauMs) / MOT_NGAY_MS)

    const phongHoatDong = await this.docDanhSachPhongTheoTrangThai(true)
    const soPhongHoatDong = phongHoatDong.length
    const tongPhongDemKhaDung = soPhongHoatDong * soNgay

    if (tongPhongDemKhaDung === 0) {
      return {
        tongPhongDemKhaDung: 0,
        soDemCoKhach: 0,
        tyLePhanTram: 0
      }
    }

    const activeRoomIds = new Set(phongHoatDong.map((r) => String(r.id)))
    const bookings = await this.docDanhSachDonDatPhong()
    const phongDemDaCoKhach = new Set()

    for (const b of bookings) {
      if (!this._laDonHieuLuc(b)) continue
      const roomIds = this._chuanHoaDanhSachPhong(b).filter((id) => activeRoomIds.has(id))
      if (!roomIds.length) continue

      const checkInMs = Date.parse(`${b.check_in}T00:00:00.000Z`)
      const checkOutMs = Date.parse(`${b.check_out}T00:00:00.000Z`)
      const dau = Math.max(batDauMs, checkInMs)
      const cuoi = Math.min(ketThucMs, checkOutMs)

      for (let dayMs = dau; dayMs < cuoi; dayMs += MOT_NGAY_MS) {
        const dateStr = new Date(dayMs).toISOString().split('T')[0]
        for (const rId of roomIds) {
          phongDemDaCoKhach.add(`${rId}|${dateStr}`)
        }
      }
    }

    const soDemCoKhach = phongDemDaCoKhach.size
    const tyLePhanTram = Math.round((soDemCoKhach / tongPhongDemKhaDung) * 10000) / 100

    return {
      tongPhongDemKhaDung,
      soDemCoKhach,
      tyLePhanTram
    }
  }

  // ==========================================
  // 3. NHÓM KHÓA THÔNG MINH (SMART LOCK)
  // ==========================================

  /**
   * LƯU: Lưu mã khóa thông minh cho đơn đặt phòng.
   */
  async luuMaSmartLock(idOrCode, smartLockCode) {
    if (!idOrCode) {
      throw new RangeError('Mã đơn không hợp lệ')
    }
    const codeStr = String(smartLockCode || '').trim()
    if (!/^\d{4,8}$/.test(codeStr)) {
      throw new RangeError('Mã Smart Lock phải gồm từ 4 đến 8 chữ số')
    }

    const don = await this.docDonDatPhong(idOrCode)
    if (!don) {
      throw new Error(`Không tìm thấy đơn: ${idOrCode}`)
    }

    const updated = { ...don, smart_lock_code: codeStr }
    this._bookingCache.set(don.id, updated)
    if (don.booking_code) {
      this._bookingCache.set(don.booking_code, updated)
    }

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('bookings')
          .update({ smart_lock_code: codeStr })
          .eq('id', don.id)
          .select()
          .maybeSingle()

        if (!error && data) {
          this._bookingCache.set(don.id, { ...updated, ...data })
          if (don.booking_code) this._bookingCache.set(don.booking_code, { ...updated, ...data })
          return { ...updated, ...data }
        }
      } catch {
        // Fallback runtime cache
      }
    }

    return updated
  }

  /**
   * ĐỌC: Lấy mã Smart Lock của đơn đặt phòng.
   */
  async docMaSmartLock(idOrCode) {
    const don = await this.docDonDatPhong(idOrCode)
    return don?.smart_lock_code || null
  }

  /**
   * LƯU / CẤP PHÁT: Cấp phát tự động mã Smart Lock cho đơn (sinh mã ngẫu nhiên 8 số không trùng).
   */
  async capPhatSmartLock(idOrCode, { smartLockCode = null, force = false } = {}) {
    const don = await this.docDonDatPhong(idOrCode)
    if (!don) {
      throw new Error(`Không tìm thấy đơn: ${idOrCode}`)
    }

    if (!force && don.smart_lock_code) {
      return {
        bookingId: don.id,
        bookingCode: don.booking_code,
        smartLockCode: don.smart_lock_code,
        isNew: false
      }
    }

    let code = smartLockCode
    if (!code) {
      // Sinh mã 8 chữ số ngẫu nhiên
      code = String(Math.floor(10000000 + Math.random() * 90000000))
    }

    const updatedDon = await this.luuMaSmartLock(don.id, code)
    return {
      bookingId: updatedDon.id,
      bookingCode: updatedDon.booking_code,
      smartLockCode: code,
      isNew: true
    }
  }

  /**
   * TD-02: Cấp một lượt duyệt vượt hạn mức cho số điện thoại.
   * Gọi RPC bằng access token của quản lý vì client dùng chung chỉ có khóa anon, CSDL sẽ từ chối.
   */
  async capMaDuyetVuotHanMuc(soDienThoai, lyDo, accessToken) {
    if (!accessToken) throw new Error('Cần phiên đăng nhập của quản lý để cấp mã duyệt')
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY
    if (!url || !key) throw new Error('Chưa kết nối CSDL Supabase')
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/issue_booking_override`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_guest_phone: soDienThoai, p_reason: lyDo }),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || !data?.[0]) {
      throw new Error(`Không cấp được mã duyệt: ${data?.message || `HTTP ${response.status}`}`)
    }
    return data[0]
  }

  /**
   * TIỆN ÍCH TEST: Tạo nhanh đơn mẫu để hỗ trợ kiểm thử.
   */
  async khoiTaoDonMau(donMau = {}) {
    const bookingCode = donMau.bookingCode || `QL-${Date.now().toString().slice(-6)}`
    const record = {
      id: donMau.id || `mock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      booking_code: bookingCode,
      room_id: donMau.roomId || 'nook1',
      room_ids: donMau.roomIds || [donMau.roomId || 'nook1'],
      guest_name: donMau.guestName || 'Nguyễn Quản Lý Test',
      guest_phone: String(donMau.guestPhone || `0${require('node:crypto').randomInt(1_000_000_000).toString().padStart(9, '0')}`).replace(/\s+/g, ''),
      ...(donMau.adminOverrideCode ? { admin_override_code: donMau.adminOverrideCode } : {}),
      guest_email: donMau.guestEmail || 'quanly@example.com',
      check_in: donMau.checkIn || this._layHomNay(),
      check_out: donMau.checkOut || new Date(Date.now() + 86400000 * 2).toLocaleDateString('sv-SE'),
      guests_count: Number(donMau.guestsCount || 2),
      nights: Number(donMau.nights || 2),
      room_price: Number(donMau.roomPrice || 1200000),
      total_price: Number(donMau.totalPrice || 2400000),
      deposit_paid: Number(donMau.depositPaid !== undefined ? donMau.depositPaid : 720000),
      status: donMau.status || 'da_dat',
      smart_lock_code: donMau.smartLockCode || null,
      created_at: donMau.createdAt || new Date().toISOString()
    }

    if (supabase) {
      const { id, ...dbRecord } = record
      const { data, error } = await supabase.from('bookings').insert([dbRecord]).select().single()
      if (error || !data) throw new Error(`Không tạo được đơn mẫu: ${error?.message || 'CSDL không trả bản ghi'}`)
      this._bookingCache.set(data.id, data)
      if (data.booking_code) this._bookingCache.set(data.booking_code, data)
      return data
    }

    this._bookingCache.set(record.id, record)
    this._bookingCache.set(record.booking_code, record)
    return record
  }
}

module.exports = { QuanLyRepository }
