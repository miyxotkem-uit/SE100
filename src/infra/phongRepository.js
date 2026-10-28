const { supabase } = require('./supabaseClient')

/**
 * Tầng Infra - Quản lý Lưu và Đọc dữ liệu Phòng trên CSDL Supabase.
 * Thuần túy thao tác cơ sở dữ liệu, không chứa quy tắc nghiệp vụ.
 */
class PhongRepository {
  /**
   * ĐỌC: Lấy toàn bộ danh sách phòng từ bảng rooms.
   */
  async docDanhSachPhong() {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }

    const { data, error } = await supabase.from('rooms').select('*').order('id')
    if (error) {
      throw new Error(`Lỗi khi đọc danh sách phòng: ${error.message}`)
    }

    return data || []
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

module.exports = { PhongRepository }
