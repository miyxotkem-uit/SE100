const { supabase } = require('./supabaseClient')

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu Đặt Phòng trên CSDL Supabase.
 * Thuần túy thao tác cơ sở dữ liệu, không chứa quy tắc nghiệp vụ.
 */
class DatPhongRepository {
  async demDonMoTheoSoDienThoai(phone) {
    if (!supabase) throw new Error('Chưa kết nối CSDL Supabase')
    const normalized = String(phone || '').replace(/\s+/g, '')
    const { data, error } = await supabase.from('bookings').select('status, created_at, receipt_url')
      .eq('guest_phone', normalized)
      .in('status', ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'])
    if (error) throw new Error(`Không đọc được số đơn đang mở: ${error.message}`)
    // Khớp trigger expire_holds_before_open_limit: đơn giữ chỗ quá hạn chưa biên nhận sẽ bị hủy khi tạo đơn.
    const cutoff = Date.now() - 15 * 60 * 1000
    return (data || []).filter((don) => don.status !== 'cho_thanh_toan'
      || String(don.receipt_url || '').trim()
      || !(Date.parse(don.created_at) <= cutoff)).length
  }

  /**
   * LƯU: Lưu một đơn đặt phòng mới vào bảng bookings trên Supabase.
   * Hỗ trợ cả đặt đơn phòng và đặt combo nhiều phòng (multi-room).
   */
  async luuDonDatPhong(don) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const roomIds = don.roomIds || don.room_ids || (don.roomId ? [don.roomId] : (don.room_id ? [don.room_id] : []))
    const primaryRoomId = don.roomId || don.room_id || (roomIds.length > 0 ? roomIds[0] : null)

    const record = {
      booking_code: don.bookingCode || don.booking_code || `KNOCK-${Date.now().toString().slice(-4)}`,
      room_id: primaryRoomId,
      room_ids: roomIds,
      guest_name: don.guestName || don.guest_name || '',
      guest_phone: String(don.guestPhone || don.guest_phone || '').replace(/\s+/g, ''),
      admin_override_code: don.adminOverrideCode || don.admin_override_code || null,
      guest_email: don.guestEmail || don.guest_email || '',
      guest_note: don.guestNote || don.guest_note || '',
      check_in: don.checkIn || don.check_in,
      check_out: don.checkOut || don.check_out,
      guests_count: Number(don.guestsCount || don.guests_count || 2),
      room_price: Number(don.roomPrice || don.room_price || 0),
      nights: Number(don.nights || 1),
      total_price: Number(don.totalPrice || don.total_price || 0),
      deposit_paid: Number(don.depositPaid ?? don.deposit_paid ?? 0),
      deposit_percent: Number(don.depositPercent ?? don.deposit_percent ?? 100),
      benefit: don.benefit ?? null,
      ...(don.createdAt ? { created_at: don.createdAt } : {}),
      payment_method: don.paymentMethod || don.payment_method || 'vnpay',
      receipt_url: don.receiptUrl || don.receipt_url || null,
      status: don.status || 'cho_thanh_toan'
    }

    const { data, error } = await supabase
      .from('bookings')
      .insert([record])
      .select()
      .single()

    if (error) {
      throw new Error(`Lỗi khi lưu đơn đặt phòng: ${error.message}`)
    }

    return data
  }

  /**
   * ĐỌC: Lấy toàn bộ danh sách đơn đặt phòng đã lưu trong bảng bookings.
   */
  async docDanhSachDatPhong() {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Lỗi khi đọc danh sách đặt phòng: ${error.message}`)
    }

    return data || []
  }

  /**
   * ĐỌC: Lấy thông tin đơn đặt phòng theo id (UUID).
   */
  async docDatPhongTheoId(id) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new Error(`Lỗi khi đọc đơn đặt phòng ${id}: ${error.message}`)
    }

    return data
  }

  /**
   * ĐỌC: Lấy thông tin đơn đặt phòng theo mã booking_code (vd: KNOCK-2410).
   */
  async docDatPhongTheoMa(bookingCode) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('booking_code', String(bookingCode))
      .maybeSingle()

    if (error) {
      throw new Error(`Lỗi khi đọc đơn đặt phòng theo mã ${bookingCode}: ${error.message}`)
    }

    return data
  }

  /**
   * ĐỌC: Lấy danh sách đơn đặt phòng theo mã phòng.
   */
  async docDatPhongTheoPhong(roomId) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .or(`room_id.eq.${roomId},room_ids.cs.{"${roomId}"}`)

    if (error) {
      throw new Error(`Lỗi khi đọc đơn đặt phòng của phòng ${roomId}: ${error.message}`)
    }

    return data || []
  }

  /**
   * CẬP NHẬT: Cập nhật trạng thái đơn đặt phòng hoặc biên nhận chuyển khoản.
   */
  async capNhatTrangThai(idOrCode, status, extra = {}, expectedStatus) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(idOrCode))
    const query = supabase
      .from('bookings')
      .update({ status, ...extra })
    if (expectedStatus) query.eq('status', expectedStatus)

    const { data, error } = isUuid
      ? await query.eq('id', idOrCode).select().maybeSingle()
      : await query.eq('booking_code', idOrCode).select().maybeSingle()

    if (error) {
      throw new Error(`Lỗi khi cập nhật trạng thái đơn ${idOrCode}: ${error.message}`)
    }

    return data
  }

  /**
   * XÁC NHẬN NHẬN PHÒNG (CHECK-IN THỰC TẾ):
   * Chuyển trạng thái sang da_nhan_phong và ghi nhận actual_check_in.
   */
  async xacNhanCheckIn(idOrCode, actualCheckInTime = new Date().toISOString()) {
    return this.capNhatTrangThai(idOrCode, 'da_nhan_phong', {
      actual_check_in: actualCheckInTime
    })
  }

  /**
   * XÁC NHẬN TRẢ PHÒNG (CHECK-OUT THỰC TẾ):
   * Chuyển trạng thái sang da_tra_phong và ghi nhận actual_check_out.
   */
  async xacNhanCheckOut(idOrCode, actualCheckOutTime = new Date().toISOString()) {
    return this.capNhatTrangThai(idOrCode, 'da_tra_phong', {
      actual_check_out: actualCheckOutTime
    })
  }

  /**
   * XÓA: Xóa một đơn đặt phòng theo id (dùng dọn dẹp hoặc hủy).
   */
  async xoaDonDatPhong(id) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { error } = await supabase
      .from('bookings')
      .delete()
      .eq('id', id)

    if (error) {
      throw new Error(`Lỗi khi xóa đơn đặt phòng ${id}: ${error.message}`)
    }

    return true
  }
}

module.exports = { DatPhongRepository }
