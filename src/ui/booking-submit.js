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

// Lần trước có thể đã lưu nhưng mất phản hồi: thử lại bằng mã cũ, đơn có rồi thì cập nhật chứ không tạo thêm.
// pendingRef giữ mã cho tới khi lưu và kiểm phản hồi xong.
export async function taoDonMotLan(pendingRef, taoMa, { coDon, luu }) {
  const thuLai = pendingRef.current != null
  const code = thuLai ? pendingRef.current : taoMa()
  pendingRef.current = code
  const create = !(thuLai && await coDon(code))
  const saved = await luu(code, create)
  const createdAt = kiemDonVuaLuu(saved, code)
  pendingRef.current = null
  return { saved, createdAt }
}

// Trả về thời điểm tạo đơn (ms); phản hồi thiếu hoặc lệch mã thì không cho sang thanh toán.
export function kiemDonVuaLuu(saved, code) {
  const createdAt = Date.parse(saved?.created_at)
  if (saved?.booking_code !== code || Number.isNaN(createdAt)) {
    throw new Error('Phản hồi lưu đơn không hợp lệ. Vui lòng thử lại.')
  }
  return createdAt
}
