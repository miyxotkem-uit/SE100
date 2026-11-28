const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');

// Giả lập mock repository cho tầng App
function taoMockRepos(thoiDiemTai = new Date().toISOString()) {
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
      return danhSachPhong.map((p) => ({ ...p, fetched_at: thoiDiemTai }));
    },
    async docPhongTheoId(id) {
      const phong = danhSachPhong.find((p) => p.id === String(id));
      return phong ? { ...phong, fetched_at: thoiDiemTai } : null;
    },
  };

  const datPhongRepo = {
    async demDonMoTheoSoDienThoai(phone) {
      return danhSachDon.filter(d => String(d.guestPhone || d.guest_phone || '').replace(/\s+/g, '') === phone
        && ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong'].includes(d.status)).length;
    },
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

test('UC-02: Đặt combo nhiều phòng thành công và lưu đúng danh sách mã phòng', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos();
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  // Đặt combo p1 (sức chứa 1) và p3 (sức chứa 4) -> tổng sức chứa 5 cho 4 khách
  const don = await app.datPhong({
    roomIds: ['p1', 'p3'],
    rooms: [
      { roomId: 'p1', soNguoiLon: 1, soTreEm: 0 },
      { roomId: 'p3', soNguoiLon: 2, soTreEm: 1 },
    ],
    checkIn: '2026-10-25',
    checkOut: '2026-10-27',
    guestsCount: 4,
    guestName: 'Le Thi C',
    guestPhone: '0987654321',
    guestEmail: 'c@example.com',
    homNay: '2026-10-16',
  });

  assert.deepEqual(don.roomIds, ['p1', 'p3']);
  assert.equal(don.nights, 2);
  // (500000 + 1500000) * 2 = 4000000
  assert.equal(don.totalPrice, 4000000);
  assert.equal(don.status, 'cho_thanh_toan');
  assert.equal(don.depositPaid, 0);
  assert.equal(don.paymentAmount, 4000000);
});

test('UC-02 & BR-03: Đặt phòng có phụ thu người lớn và thanh toán cọc 30%', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos();
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  // p3 có capacity 4, mặc định standard_guests = 2
  // Khách đi 4 người lớn (vượt chuẩn 2 người lớn) -> phụ thu 2 * 100.000 = 200.000/đêm
  // 1 đêm: tiền phòng 1.500.000 + phụ thu 200.000 = 1.700.000
  // Cọc 30%: Math.round(1.700.000 * 30 / 100) = 510.000
  const don = await app.datPhong({
    roomId: 'p3',
    checkIn: '2026-10-26',
    checkOut: '2026-10-27',
    guestsCount: 4,
    adultsCount: 4,
    depositPercent: 30,
    guestName: 'Pham Van D',
    guestPhone: '0933221100',
    guestEmail: 'd@example.com',
    homNay: '2026-10-16',
  });

  assert.equal(don.nights, 1);
  assert.equal(don.totalPrice, 1700000);
  assert.equal(don.depositPaid, 0);
  assert.equal(don.paymentAmount, 510000);
  assert.equal(don.depositPercent, 30);
});

test('BR-02: Giữ phòng phát hành thời hạn giữ đúng 15 phút', async () => {
  const { phongRepo, datPhongRepo } = taoMockRepos('2026-10-20T10:00:00.000Z');
  const luatService = new LuatDatPhongService();
  const app = new DatPhongUseCase(luatService, phongRepo, datPhongRepo);

  const thoiDiem = new Date('2026-10-20T10:00:00.000Z');
  const luotGiu = await app.giuPhong(
    ['p1', 'p3'],
    3,
    '2026-10-28',
    '2026-10-30',
    '2026-10-20',
    thoiDiem,
  );

  assert.deepEqual(luotGiu.maPhong, ['p1', 'p3']);
  assert.equal(luotGiu.hetHanLuc.getTime() - luotGiu.batDauGiu.getTime(), 15 * 60 * 1000);
});

