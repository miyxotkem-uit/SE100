// Chặn gửi lần hai khi lần đầu chưa xong. Dùng ref vì state `saving` chưa kịp đổi giữa hai submit cùng lượt.
export async function chayMotLuot(ref, fn) {
  if (ref.current) return undefined
  ref.current = true
  try {
    return await fn()
  } finally {
    ref.current = false
  }
}

// Trả về thời điểm tạo đơn (ms); phản hồi thiếu hoặc lệch mã thì không cho sang thanh toán.
export function kiemDonVuaLuu(saved, code) {
  const createdAt = Date.parse(saved?.created_at)
  if (saved?.booking_code !== code || Number.isNaN(createdAt)) {
    throw new Error('Phản hồi lưu đơn không hợp lệ. Vui lòng thử lại.')
  }
  return createdAt
}
