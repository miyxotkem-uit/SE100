// TD-07 (ADR-0003): giới hạn N02 không tự gửi quá 60 lệnh/phút tới API phòng ngoài.
// shortcut: boGioiHanChung giữ bộ đếm cho mọi client và mọi lượt đồng bộ trong cùng một tiến trình, không giữ qua tiến trình khác.
// Đủ khi #131 chạy dongBoPhong.js mỗi lượt một lệnh /rooms và không dày hơn 60 lượt/phút; nếu chạy nhiều tiến trình hoặc thêm nơi gọi khác thì chuyển bộ đếm vào CSDL.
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

const boGioiHanChung = taoBoGioiHan()

module.exports = { taoBoGioiHan, boGioiHanChung }
