const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');

// Giả lập mock repository cho tầng App
function taoMockRepos() {
  const danhSachPhong = [
    { id: 'p1', name: 'Phòng Đơn', capacity: 1, price: 500000 },
    { id: 'p2', name: 'Phòng Đôi', capacity: 2, price: 900000 },
    { id: 'p3', name: 'Phòng Gia Đình', capacity: 4, price: 1500000 },
  ];

  const danhSachDon = [
    {
      id: 'd1',
      room_id: 'p2',
      check_in: '2026-10-20',
      check_out: '2026-10-23',
      status: 'da_dat',
    },
  ];

  const phongRepo = {
    async docDanhSachPhong() {
      return [...danhSachPhong];
    },
    async docPhongTheoId(id) {
      return danhSachPhong.find((p) => p.id === String(id)) || null;
    },
  };

  const datPhongRepo = {
    async docDatPhongTheoPhong(roomId) {
      return danhSachDon.filter((d) => d.room_id === String(roomId));
    },
    async luuDonDatPhong(don) {
      const banGhi = { id: `don-${Date.now()}`, ...don };
      danhSachDon.push(banGhi);
      return banGhi;
    },
  };

  return { phongRepo, datPhongRepo, danhSachDon };
}

test('UC-01: Tìm phòng trống loại bỏ phòng không đủ sức chứa và phòng đã trùng lịch', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos();
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  // Tìm cho 2 khách từ ngày 2026-10-21 đến 2026-10-24
  // p1 bị loại do capacity = 1 < 2
  // p2 bị loại do trùng lịch (20-23)
  // p3 thỏa mãn (capacity 4 >= 2 và chưa có đơn)
  const ketQua = await app.timKiemPhongTrong({
    ngayNhan: '2026-10-21',
    ngayTra: '2026-10-24',
    soKhach: 2,
    homNay: '2026-10-16',
  });

  assert.equal(ketQua.length, 1);
  assert.equal(ketQua[0].id, 'p3');
});

test('UC-02: Đặt phòng thành công khi thông tin hợp lệ và phòng còn trống', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos();
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  const don = await app.datPhong({
    roomId: 'p3',
    checkIn: '2026-10-21',
    checkOut: '2026-10-23',
    guestsCount: 3,
    guestName: 'Nguyen Van A',
    guestPhone: '0901234567',
    guestEmail: 'a@example.com',
    homNay: '2026-10-16',
  });

  assert.equal(don.roomId, 'p3');
  assert.equal(don.nights, 2);
  assert.equal(don.totalPrice, 3000000);
});

test('UC-02: Đặt phòng bị từ chối nếu trùng lịch với đơn đã có', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos();
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  await assert.rejects(
    async () => {
      await app.datPhong({
        roomId: 'p2',
        checkIn: '2026-10-21',
        checkOut: '2026-10-22',
        guestsCount: 2,
        guestName: 'Tran Van B',
        guestPhone: '0912345678',
        guestEmail: 'b@example.com',
        homNay: '2026-10-16',
      });
    },
    {
      name: 'Error',
      message: 'Phòng đã được đặt hoặc đang được giữ chỗ trong khoảng thời gian này',
    },
  );
});
