const { supabase } = require('./supabaseClient')

const MA_LOI_TRUNG_UNIQUE = '23505'

/**
 * Tầng Infra - Lưu và đọc bảng reviews trên Supabase.
 * Điều kiện được đánh giá là luật của tầng domain; CSDL chỉ giữ ràng buộc trong migration 20261106_reviews.sql.
 */
class DanhGiaRepository {
  async luuDanhGia({ bookingId, roomId, rating, title, comment, detailRatings = {}, authorName = null }) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert([{
        booking_id: bookingId,
        room_id: roomId,
        rating,
        title,
        comment,
        detail_ratings: detailRatings,
        author_name: authorName,
      }])
      .select()
      .single()

    if (error) {
      if (error.code === MA_LOI_TRUNG_UNIQUE) {
        throw Object.assign(new Error(`Đơn ${bookingId} đã có đánh giá`), { code: 'REVIEW_ALREADY_SUBMITTED' })
      }
      throw new Error(`Lỗi khi lưu đánh giá của đơn ${bookingId}: ${error.message}`)
    }

    return data
  }

  async docDanhGiaTheoPhong(roomId) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    // shortcut: PostgREST mặc định trả tối đa 1000 dòng, nên điểm trung bình lệch nếu một phòng vượt mức đó; khi ấy chuyển sang tính bằng SQL.
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Lỗi khi đọc đánh giá của phòng ${roomId}: ${error.message}`)
    }

    const items = data || []
    const average = items.length
      ? items.reduce((tong, danhGia) => tong + danhGia.rating, 0) / items.length
      : null

    return { items, count: items.length, average }
  }
}

module.exports = { DanhGiaRepository }
