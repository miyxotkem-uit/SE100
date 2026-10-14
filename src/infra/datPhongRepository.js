const { supabase } = require('./supabaseClient')

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu Đặt Phòng trên CSDL Supabase.
 * Thuần túy thao tác cơ sở dữ liệu, không chứa quy tắc nghiệp vụ.
 */
class DatPhongRepository {
  /**
   * LƯU: Lưu một đơn đặt phòng mới vào bảng bookings trên Supabase.
   */
  async luuDonDatPhong(don) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const record = {
      booking_code: don.bookingCode || don.booking_code || `KNOCK-${Date.now().toString().slice(-4)}`,
      room_id: don.roomId || don.room_id || null,
      room_ids: don.roomIds || don.room_ids || (don.roomId ? [don.roomId] : []),
      guest_name: don.guestName || don.guest_name || '',
      guest_phone: don.guestPhone || don.guest_phone || '',
      guest_email: don.guestEmail || don.guest_email || '',
      guest_note: don.guestNote || don.guest_note || '',
      check_in: don.checkIn || don.check_in,
      check_out: don.checkOut || don.check_out,
      guests_count: Number(don.guestsCount || don.guests_count || 2),
      room_price: Number(don.roomPrice || don.room_price || 0),
      nights: Number(don.nights || 1),
      total_price: Number(don.totalPrice || don.total_price || 0),
      payment_method: don.paymentMethod || don.payment_method || 'vnpay',
      receipt_url: don.receiptUrl || don.receipt_url || null,
      status: don.status || 'da_dat'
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
   * ĐỌC: Lấy thông tin đơn đặt phòng theo id.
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
   * ĐỌC: Lấy danh sách đơn đặt phòng theo mã phòng.
   */
  async docDatPhongTheoPhong(roomId) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('room_id', String(roomId))

    if (error) {
      throw new Error(`Lỗi khi đọc đơn đặt phòng của phòng ${roomId}: ${error.message}`)
    }

    return data || []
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
