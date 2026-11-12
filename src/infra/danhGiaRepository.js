const { supabase } = require('./supabaseClient')

/** Node adapter for protected review RPCs; no direct table write is permitted. */
class DanhGiaRepository {
  async luuDanhGia({ bookingCode, token, rating, comment }) {
    if (!supabase) throw new Error('Chưa kết nối CSDL Supabase')
    if (!token) throw Object.assign(new Error('Thiếu lời mời đánh giá'), { code: 'INVALID_INVITATION' })
    const { data, error } = await supabase.rpc('review_submit', {
      p_booking_code: bookingCode, p_token: token, p_rating: rating, p_comment: comment,
    })
    if (error) throw Object.assign(new Error(error.message), { code: error.message })
    if (!data?.review) throw new Error('Supabase không trả về đánh giá đã lưu')
    return data.review
  }

  async docDanhGiaTheoPhong(roomId, { page = 1, pageSize = 3, rating = null, sort = 'newest' } = {}) {
    if (!supabase) throw new Error('Chưa kết nối CSDL Supabase')
    const { data, error } = await supabase.rpc('review_list', {
      p_room_id: roomId, p_rating: rating, p_sort: sort, p_page: page, p_page_size: pageSize,
    })
    if (error) throw new Error(`Không đọc được đánh giá phòng ${roomId}: ${error.message}`)
    return { items: data.items, count: data.summary.count, average: data.summary.average,
      distribution: data.summary.distribution, total: data.total }
  }
}

module.exports = { DanhGiaRepository }
