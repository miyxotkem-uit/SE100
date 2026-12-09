const { supabase } = require('./supabaseClient')
const { PhongRepository } = require('./phongRepository')

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu HỦY PHÒNG & HOÀN CỌC trên CSDL Supabase.
 * Thuần túy thao tác cơ sở dữ liệu, đáp ứng đầy đủ các màn hình của luồng Hủy phòng.
 */
class HuyPhongRepository {
  /**
   * ĐỌC: Lấy toàn bộ thông tin đơn đặt phòng phục vụ màn hình hủy & hoàn cọc theo bookingCode.
   * Dữ liệu trả về được chuẩn hóa khớp chính xác với state của màn hình CancellationPage.
   */
  async docThongTinHuyPhong(bookingCode) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data: booking, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('booking_code', bookingCode)
      .maybeSingle()

    if (error) {
      throw new Error(`Lỗi khi đọc đơn đặt phòng ${bookingCode}: ${error.message}`)
    }

    if (!booking) {
      return null
    }

    // Thông tin phòng chỉ để hiển thị; không đọc được thì trang hủy vẫn dùng dữ liệu đơn như trước.
    const room = booking.room_id
      ? await new PhongRepository().docPhongTheoId(booking.room_id).catch(() => null)
      : null

    // Metadata cũ chỉ dùng để đọc; ghi mới phải được CSDL xác nhận thành công.
    const cached = {}

    // Trích xuất metadata lưu trong guest_note nếu schema Supabase chưa chạy ALTER TABLE
    let meta = {}
    if (booking.guest_note && booking.guest_note.includes('[CANCEL_META]:')) {
      try {
        const jsonStr = booking.guest_note.split('[CANCEL_META]:')[1]
        meta = JSON.parse(jsonStr)
      } catch {
        meta = {}
      }
    }

    const dbDeposit = booking.deposit_paid == null ? null : Number(booking.deposit_paid)
    const depositPaid = booking.status === 'cho_duyet_coc' ? 0
      : Number(cached.depositPaid ?? dbDeposit ?? meta.depositPaid ?? booking.room_price ?? (booking.total_price ? booking.total_price / 2 : 0))
    const deduction = Number(cached.deduction ?? booking.refund_deduction ?? meta.deduction ?? 0)
    const dbRefund = booking.status === 'da_huy' || booking.status === 'no_show' ? Number(booking.refund_amount ?? 0) : null
    const refundAmount = Number(cached.refundAmount ?? dbRefund ?? meta.refundAmount ?? (depositPaid - deduction))
    const isNoShow = booking.status === 'no_show'
    const isCancelled = isNoShow || cached.status === 'da_huy' || booking.status === 'da_huy' || meta.status === 'da_huy'

    const bank = cached.bank || booking.refund_bank || meta.bank || ''
    const accNum = cached.accountNumber || booking.refund_account_number || meta.accountNumber || ''
    const rawLast4 = accNum.replace(/\s+/g, '').slice(-4)
    const maskedAccountNumber = rawLast4 ? `•••• ${rawLast4}` : ''
    const accountHolder = cached.accountHolder || booking.refund_account_holder || meta.accountHolder || ''
    const receivedAt = cached.receivedAt || booking.refund_received_at || meta.receivedAt || ''

    const storedRefundStatus = [booking.refund_status, meta.refundStatus, cached.refundStatus].includes('da_hoan_tien')
      ? 'da_hoan_tien'
      : [booking.refund_status, meta.refundStatus, cached.refundStatus].find((status) =>
          status === 'da_tiep_nhan_tai_khoan' || status === 'da_nhan_tai_khoan')
        || booking.refund_status || meta.refundStatus || cached.refundStatus
    const hasReceivedAccount = Boolean(bank || accNum || accountHolder || receivedAt)
    const refundStatus = storedRefundStatus === 'da_hoan_tien'
      ? 'da_hoan_tien'
      : hasReceivedAccount || storedRefundStatus === 'da_tiep_nhan_tai_khoan' || storedRefundStatus === 'da_nhan_tai_khoan'
        ? 'da_tiep_nhan_tai_khoan'
        : isCancelled && storedRefundStatus === 'chua_yeu_cau'
          ? 'cho_cap_nhat_tai_khoan'
          : storedRefundStatus || null
    const completedAt = cached.completedAt || booking.refund_completed_at || meta.completedAt || ''
    const transactionCode = cached.transactionCode || booking.refund_transaction_code || meta.transactionCode || ''

    // Xác định mã bước ban đầu cho UI: 'confirm-cancel' | 'update-account' | 'account-received' | 'refunded'
    let currentUIStatus = 'confirm-cancel'
    if (refundStatus === 'da_hoan_tien') {
      currentUIStatus = 'refunded'
    } else if (refundStatus === 'da_tiep_nhan_tai_khoan') {
      currentUIStatus = 'account-received'
    } else if (isCancelled) {
      currentUIStatus = 'update-account'
    }

    const checkInThu = this._dinhDangThu(booking.check_in)
    const checkInTime = checkInThu ? `14:00 · ${checkInThu}` : '14:00'
    const checkOutThu = this._dinhDangThu(booking.check_out)
    const checkOutTime = checkOutThu ? `12:00 · ${checkOutThu}` : '12:00'
    const policyDeadline = this._tinhPolicyDeadline(booking.check_in)

    const roomIds = Array.isArray(booking.room_ids) && booking.room_ids.length > 0
      ? booking.room_ids
      : (booking.room_id ? [booking.room_id] : [])
    const formatCode = (id) => (id.startsWith('nook') ? `NK-0${id.slice(4)}` : String(id).toUpperCase())
    const formatName = (id) => (id.startsWith('nook') ? `Nook ${id.slice(4)}` : id)
    const roomCode = roomIds.length > 1
      ? roomIds.map(formatCode).join(', ')
      : (booking.room_id === 'nook1' ? 'NK-01' : (booking.room_id === 'nook2' ? 'NK-02' : booking.room_id || 'NK-01'))
    const roomName = roomIds.length > 1
      ? `Combo ${roomIds.length} phòng: ${roomIds.map(formatName).join(' + ')}`
      : (room?.name || (booking.room_id === 'nook1' ? 'Nook 1' : 'Nook 2'))

    return {
      id: booking.id,
      bookingCode: booking.booking_code,
      roomCode,
      roomName,
      roomIds,
      roomImage: room?.image || null,
      guests: `${booking.guests_count || 2} người lớn`,
      nights: Number(booking.nights || 1),
      checkInDate: this._dinhDangNgay(booking.check_in),
      checkInTime,
      checkOutDate: this._dinhDangNgay(booking.check_out),
      checkOutTime,
      totalStay: Number(booking.total_price || 0),
      depositPaid,
      deduction,
      refundAmount,
      refundStatus,
      refundPercent: depositPaid > 0 && refundAmount === depositPaid ? '100%' : `${Math.round((refundAmount / (depositPaid || 1)) * 100)}%`,
      policyDeadline,
      cancelTime: cached.cancelTime || (booking.cancelled_at ? this._dinhDangThoiGian(booking.cancelled_at) : (meta.cancelTime || '')),
      cancelStatus: isNoShow ? 'Vắng mặt · no_show' : isCancelled ? 'Đã hủy · Không thể khôi phục' : 'Chờ xác nhận hủy',
      cancellationReason: cached.reason || booking.cancellation_reason || meta.reason || '',
      maskedEmail: this._anEmail(booking.guest_email || ''),
      initialStatus: currentUIStatus,
      status: isCancelled ? 'da_huy' : booking.status,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      policyRule: `Áp dụng ví dụ: hủy trước ${policyDeadline}, hoàn 100% cọc.`,
      accountInfo: {
        bank,
        accountNumber: accNum,
        maskedAccountNumber,
        accountHolder,
        receivedAt,
        previousAccountNote: meta.previousAccountNote || (accNum ? `Thông tin tài khoản nhận hoàn: ${bank} · ${maskedAccountNumber}.` : 'Thông tin tài khoản nhận hoàn cọc.'),
      },
      refundDetails: {
        account: bank && maskedAccountNumber ? `${bank} · ${maskedAccountNumber}` : (meta.refundDetails?.account || ''),
        note: meta.refundDetails?.note || 'Hoàn về tài khoản khách hàng đã cung cấp.',
        estimatedDate: meta.estimatedDate || '3–5 ngày làm việc',
        completedAt,
        transactionCode,
      },
      rawBooking: booking
    }
  }

  /**
   * LƯU: Bước 1 - Xác nhận hủy đơn đặt phòng trên Supabase.
   */
  async xacNhanHuyPhong(bookingCode, { reason = 'Khách yêu cầu hủy qua giao diện', refundAmount, deduction = 0 } = {}) {
    if (!supabase) throw new Error('Chưa kết nối CSDL Supabase')
    const { data: booking, error: readError } = await supabase.from('bookings').select('*')
      .eq('booking_code', bookingCode).maybeSingle()
    if (readError) throw new Error(readError.message)
    if (!booking) throw new Error(`Không tìm thấy đơn đặt phòng có mã ${bookingCode}`)
    const waitingForVerification = booking.status === 'cho_duyet_coc'
    const paid = Number(booking.deposit_paid ?? 0)
    const refund = waitingForVerification ? 0 : (refundAmount === undefined ? paid - deduction : Number(refundAmount))
    const verifiedDeduction = waitingForVerification ? 0 : deduction
    const { data, error } = await supabase.from('bookings').update({
      status: 'da_huy', cancelled_at: new Date().toISOString(), cancellation_reason: reason,
      refund_amount: refund, refund_deduction: verifiedDeduction,
      refund_status: refund > 0 ? 'cho_cap_nhat_tai_khoan' : 'khong_hoan'
    }).eq('booking_code', bookingCode).eq('status', booking.status).select().maybeSingle()
    if (error) throw new Error(`Không hủy được đơn: ${error.message}`)
    if (!data) throw new Error('Trạng thái đơn đã thay đổi, vui lòng tải lại')
    return data
  }

  /**
   * LƯU: Bước 2 - Cập nhật thông tin tài khoản ngân hàng nhận tiền hoàn cọc.
   */
  async capNhatTaiKhoanHoanTien(bookingCode, { bank, accountNumber, accountHolder }) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    if (!bank?.trim() || !/^[0-9]{6,20}$/.test(accountNumber || '') || !accountHolder?.trim()) {
      throw new Error('Vui lòng cung cấp đầy đủ thông tin: ngân hàng, số tài khoản, tên chủ tài khoản')
    }

    const { data: booking, error: findError } = await supabase
      .from('bookings')
      .select('*')
      .eq('booking_code', bookingCode)
      .maybeSingle()

    if (findError || !booking) {
      throw new Error(`Không tìm thấy đơn đặt phòng có mã ${bookingCode}`)
    }

    const updatePayload = {
      refund_bank: bank.trim(),
      refund_account_number: accountNumber.trim(),
      refund_account_holder: accountHolder.trim().toUpperCase(),
      refund_status: 'da_tiep_nhan_tai_khoan',
      refund_received_at: new Date().toISOString()
    }
    const { data, error } = await supabase
      .from('bookings')
      .update(updatePayload)
      .eq('id', booking.id)
      .eq('status', 'da_huy')
      .gt('refund_amount', 0)
      .in('refund_status', ['chua_yeu_cau', 'cho_cap_nhat_tai_khoan'])
      .is('refund_bank', null)
      .is('refund_account_number', null)
      .is('refund_account_holder', null)
      .is('refund_received_at', null)
      .select('id, booking_code, refund_bank, refund_account_number, refund_account_holder, refund_status, refund_received_at')

    if (error) throw new Error(`Không lưu được tài khoản nhận hoàn: ${error.message}`)
    if (!Array.isArray(data) || data.length !== 1) {
      throw new Error('Tài khoản nhận hoàn đã được tiếp nhận hoặc đơn không còn đủ điều kiện')
    }
    return data[0]
  }

  /**
   * LƯU: Bước 4 - Đánh dấu đã hoàn tiền thành công (khớp màn hình RefundCompleteInfo).
   */
  async hoanTatHoanTien(bookingCode, { transactionCode } = {}) {
    if (!supabase) throw new Error('Chưa kết nối CSDL Supabase')
    // #221: chỉ ghi qua RPC confirm_booking_cancel_refund; CSDL kiểm quyền manager và điều kiện đơn.
    const { data: booking, error: findError } = await supabase
      .from('bookings').select('id').eq('booking_code', bookingCode).maybeSingle()
    if (findError) throw new Error(`Không đọc được đơn ${bookingCode}: ${findError.message}`)
    if (!booking) throw new Error('Không tìm thấy đơn đã hủy để hoàn tiền')
    const { error } = await supabase.rpc('confirm_booking_cancel_refund', {
      p_booking_id: booking.id, p_transaction_code: transactionCode ?? '',
    })
    if (error) throw new Error(`Không ghi nhận được hoàn tiền: ${error.message}`)
    const { data, error: readError } = await supabase
      .from('bookings').select('*').eq('id', booking.id).maybeSingle()
    if (readError) throw new Error(`Không đọc lại được đơn ${bookingCode}: ${readError.message}`)
    return data
  }

  /**
   * TIỆN ÍCH: Khởi tạo một đơn đặt phòng mẫu trên Supabase để test luồng hủy phòng.
   */
  async khoiTaoDonMauHuyPhong(donMau = {}) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const bookingCode = donMau.bookingCode || `KN-${Date.now().toString().slice(-6)}`
    const record = {
      booking_code: bookingCode,
      room_id: donMau.roomId || 'nook1',
      room_ids: [donMau.roomId || 'nook1'],
      guest_name: donMau.guestName || 'Nguyễn Minh An',
      guest_phone: String(donMau.guestPhone || `0${require('node:crypto').randomInt(1_000_000_000).toString().padStart(9, '0')}`).replace(/\s+/g, ''),
      ...(donMau.adminOverrideCode ? { admin_override_code: donMau.adminOverrideCode } : {}),
      guest_email: donMau.guestEmail || 'minhan@example.com',
      guest_note: donMau.guestNote || 'Đơn đặt phòng thử nghiệm luồng hủy phòng',
      check_in: donMau.checkIn || '2026-11-20',
      check_out: donMau.checkOut || '2026-11-22',
      guests_count: Number(donMau.guestsCount || 2),
      room_price: Number(donMau.roomPrice || 1200000),
      nights: Number(donMau.nights || 2),
      total_price: Number(donMau.totalPrice || 2400000),
      deposit_paid: Number(donMau.depositPaid ?? donMau.roomPrice ?? (donMau.totalPrice ? donMau.totalPrice / 2 : 1200000)),
      payment_method: 'vnpay',
      status: donMau.status || 'da_dat'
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

  _anEmail(email) {
    if (!email || !email.includes('@')) return 'm•••@gmail.com'
    const [name, domain] = email.split('@')
    return `${name.slice(0, 1)}•••@${domain}`
  }

  _dinhDangNgay(dateStr) {
    if (!dateStr) return ''
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return String(dateStr)
      const day = String(d.getDate()).padStart(2, '0')
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const year = d.getFullYear()
      return `${day}/${month}/${year}`
    } catch {
      return String(dateStr)
    }
  }

  _dinhDangThoiGian(isoStr) {
    if (!isoStr) return ''
    try {
      const d = new Date(isoStr)
      if (isNaN(d.getTime())) return String(isoStr)
      const hours = String(d.getHours()).padStart(2, '0')
      const mins = String(d.getMinutes()).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const year = d.getFullYear()
      return `${hours}:${mins} · ${day}/${month}/${year} (UTC+7)`
    } catch {
      return String(isoStr)
    }
  }

  _dinhDangThu(dateStr) {
    if (!dateStr) return ''
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return ''
      const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
      return days[d.getDay()]
    } catch {
      return ''
    }
  }

  _tinhPolicyDeadline(checkInStr) {
    if (!checkInStr) return '14:00 · 3 ngày trước nhận phòng'
    try {
      const d = new Date(checkInStr)
      if (isNaN(d.getTime())) return '14:00 · 3 ngày trước nhận phòng'
      d.setDate(d.getDate() - 3)
      const day = String(d.getDate()).padStart(2, '0')
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const year = d.getFullYear()
      return `14:00 · ${day}/${month}/${year}`
    } catch {
      return '14:00 · 3 ngày trước nhận phòng'
    }
  }
}

module.exports = { HuyPhongRepository }
