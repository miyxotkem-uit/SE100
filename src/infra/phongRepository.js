const { supabase } = require('./supabaseClient')

// Dòng cũ có thể thiếu is_active; mặc định true như cột DEFAULT TRUE trong schema.
const chuanHoaTrangThai = (room) => ({ ...room, is_active: typeof room.is_active === 'boolean' ? room.is_active : true })

/**
 * Tầng Infra - Bộ chuyển đọc bản sao phòng (TD-07, ADR-0003).
 * Bảng rooms là bản sao chỉ đọc do dongBoPhong.js ghi; mỗi dòng mang fetched_at để tính tuổi dữ liệu.
 * Các repository khác đọc phòng qua lớp này, không gọi thẳng bảng rooms.
 */
class PhongRepository {
  /**
   * ĐỌC: Lấy toàn bộ danh sách phòng từ bản sao.
   */
  async docDanhSachPhong() {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase.from('rooms').select('*').order('id')
    if (error) {
      throw new Error(`Không tải được dữ liệu phòng: ${error.message}`)
    }
    // Bản sao trống nghĩa là chưa từng đồng bộ được; báo lỗi để không hiểu nhầm là hết phòng.
    if (!data?.length) {
      throw new Error('Không tải được dữ liệu phòng: bản sao phòng trống')
    }

    return data
  }

  /**
   * ĐỌC: Lấy chi tiết một phòng theo mã id.
   */
  async docPhongTheoId(id) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', String(id))
      .maybeSingle()

    if (error) {
      throw new Error(`Lỗi khi đọc phòng ${id}: ${error.message}`)
    }

    return data
  }

  /**
   * ĐỌC: Lấy danh sách nhiều phòng theo danh sách id.
   */
  async docDanhSachPhongTheoIds(ids) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }
    if (!ids || !ids.length) return []

    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .in('id', ids.map(String))

    if (error) {
      throw new Error(`Lỗi khi đọc danh sách phòng theo ids: ${error.message}`)
    }

    return data || []
  }
}

module.exports = { PhongRepository, chuanHoaTrangThai }
