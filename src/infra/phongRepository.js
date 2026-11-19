const { supabase } = require('./supabaseClient')

// Hợp đồng IPhongRepository (TD-07): trả kèm fetched_at cũ nhất; null nếu không có hàng hoặc có hàng chưa tải.
function kemThoiDiemTai(duLieu, rows) {
  const cuNhat = rows.length && rows.every((r) => r.fetched_at)
    ? rows.map((r) => r.fetched_at).sort((a, b) => Date.parse(a) - Date.parse(b))[0]
    : null
  return { duLieu, thoiDiemTai: cuNhat }
}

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

    return kemThoiDiemTai(data || [], data || [])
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

    return kemThoiDiemTai(data ?? null, data ? [data] : [])
  }

  /**
   * ĐỌC: Lấy danh sách nhiều phòng theo danh sách id.
   */
  async docDanhSachPhongTheoIds(ids) {
    if (!supabase) {
      throw new Error('Chưa kết nối CSDL Supabase')
    }
    if (!ids || !ids.length) return kemThoiDiemTai([], [])

    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .in('id', ids.map(String))

    if (error) {
      throw new Error(`Lỗi khi đọc danh sách phòng theo ids: ${error.message}`)
    }

    return kemThoiDiemTai(data || [], data || [])
  }
}

module.exports = { PhongRepository }
