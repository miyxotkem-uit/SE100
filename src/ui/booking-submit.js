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
  const createdAt = kiemDonVuaLuu(saved)
  pendingRef.current = null
  return { saved, createdAt }
}

// Trả về thời điểm tạo đơn (ms); phản hồi thiếu mã hoặc created_at thì không cho sang thanh toán.
// Không bắt mã trùng mã đã gửi: #98 AC1 hiển thị mã CSDL trả về.
export function kiemDonVuaLuu(saved) {
  const createdAt = Date.parse(saved?.created_at)
  if (typeof saved?.booking_code !== 'string' || !saved.booking_code.trim() || Number.isNaN(createdAt)) {
    throw new Error('Phản hồi đơn đặt phòng chưa đầy đủ. Vui lòng tải lại thông tin đơn trước khi tiếp tục.')
  }
  return createdAt
}

// Khi PATCH có thể đã thành công, đối chiếu lượt cũ trước khi xét giờ hoặc chọn tệp mới.
export async function guiBienNhanMotLan(ref, { code, file, hetHan, taoDuongDan, taiLen, luu, docLai }) {
  let attempt = ref.current?.code === code ? ref.current : null
  if (attempt?.patchStarted) {
    const saved = await docLai(code, attempt.path, attempt.uploadId)
    if (saved) return saved
    attempt.uploaded = false
  }
  if (hetHan()) return null
  if (!attempt || attempt.file !== file) {
    attempt = { code, file, path: taoDuongDan(code, file), uploadId: crypto.randomUUID(), uploaded: false, patchStarted: false }
    ref.current = attempt
  }
  if (!attempt.uploaded) {
    await taiLen(code, file, attempt.path, attempt.uploadId)
    attempt.uploaded = true
  }
  attempt.patchStarted = true
  return luu(attempt.path, attempt.uploadId)
}
