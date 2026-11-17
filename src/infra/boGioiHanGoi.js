// TD-07 (ADR-0003): giới hạn N02 không tự gửi quá 60 lệnh/phút tới API phòng ngoài.
// shortcut: bộ đếm nằm trong tiến trình dongBoPhong.js; đúng khi đó là nơi duy nhất gọi API và chỉ một job chạy một lúc (khóa chạy của #131). Nếu thêm nơi gọi khác thì chuyển bộ đếm vào CSDL.
function taoBoGioiHan({ toiDa = 60, cuaSoMs = 60_000, now = () => Date.now() } = {}) {
  const cacMoc = []
  return {
    xinLuot() {
      const t = now()
      while (cacMoc.length && cacMoc[0] <= t - cuaSoMs) cacMoc.shift()
      if (cacMoc.length >= toiDa) return false
      cacMoc.push(t)
      return true
    },
  }
}

module.exports = { taoBoGioiHan }
