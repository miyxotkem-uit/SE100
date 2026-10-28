const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatHuyPhongService } = require('../../dist/domain/luat-huy-phong.service');
const { HuyPhongUseCase } = require('../../dist/app/huy-phong.service');

function taoMockHuyPhongRepo(donKhoiTao = {}) {
  const store = new Map();
  const donMacDinh = {
    bookingCode: 'BK-TEST-001',
    status: 'da_dat',
    checkIn: '2026-11-10',
    checkOut: '2026-11-12',
    depositPaid: 1000000,
    refundAmount: 0,
    deduction: 0,
    refundStatus: 'chua_yeu_cau',
    currentUIStatus: 'confirm-cancel',
    ...donKhoiTao,
  };
  store.set(donMacDinh.bookingCode, { ...donMacDinh });

  return {
    async docThongTinHuyPhong(bookingCode) {
      const b = store.get(bookingCode);
      return b ? { ...b } : null;
    },
    async xacNhanHuyPhong(bookingCode, { reason = '', refundAmount = 0, deduction = 0 } = {}) {
      const b = store.get(bookingCode);
      if (!b) throw new Error('Không tìm thấy đơn');
      b.status = 'da_huy';
      b.cancellationReason = reason;
      b.refundAmount = refundAmount;
      b.deduction = deduction;
      b.refundStatus = 'cho_cap_nhat_tai_khoan';
      b.currentUIStatus = 'update-account';
      store.set(bookingCode, b);
      return { ...b };
    },
    async capNhatTaiKhoanHoanTien(bookingCode, { bank, accountNumber, accountHolder }) {
      const b = store.get(bookingCode);
      if (!b) throw new Error('Không tìm thấy đơn');
      b.bank = bank;
      b.accountNumber = accountNumber;
      b.accountHolder = accountHolder;
      b.refundStatus = 'da_tiep_nhan_tai_khoan';
      b.currentUIStatus = 'account-received';
      store.set(bookingCode, b);
      return { ...b };
    },
    async hoanTatHoanTien(bookingCode, { transactionCode = 'RF-123', completedAt = new Date().toISOString() } = {}) {
      const b = store.get(bookingCode);
      if (!b) throw new Error('Không tìm thấy đơn');
      b.refundStatus = 'da_hoan_tien';
      b.transactionCode = transactionCode;
      b.completedAt = completedAt;
      b.currentUIStatus = 'refunded';
      store.set(bookingCode, b);
      return { ...b };
    },
  };
}

test('UC-HUY-01: Lấy thông tin đơn và tính tỷ lệ hoàn 100% khi hủy trước 72h', async () => {
  const repo = taoMockHuyPhongRepo();
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  // CheckIn: 2026-11-10 14:00. Thời điểm hủy: 2026-11-05 (trước 5 ngày > 72h)
  const thoiDiemHuy = new Date('2026-11-05T07:00:00.000Z');
  const info = await useCase.layThongTinHuy('BK-TEST-001', thoiDiemHuy);

  assert.equal(info.eligibleForCancellation, true);
  assert.equal(info.refundRate, 100);
  assert.equal(info.refundAmount, 1000000);
  assert.equal(info.deduction, 0);
});

test('UC-HUY-02: Lấy thông tin đơn và tính tỷ lệ hoàn 50% khi hủy trong khoảng 24h–72h', async () => {
  const repo = taoMockHuyPhongRepo();
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  // CheckIn: 2026-11-10 14:00 (VN = 07:00 UTC). Hủy lúc 2026-11-08 17:00 VN (còn ~45h -> 50%)
  const thoiDiemHuy = new Date('2026-11-08T10:00:00.000Z');
  const info = await useCase.layThongTinHuy('BK-TEST-001', thoiDiemHuy);

  assert.equal(info.refundRate, 50);
  assert.equal(info.refundAmount, 500000);
  assert.equal(info.deduction, 500000);
});

test('UC-HUY-03: Xác nhận hủy phòng thành công và lưu số tiền hoàn vào CSDL', async () => {
  const repo = taoMockHuyPhongRepo();
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  const thoiDiemHuy = new Date('2026-11-05T07:00:00.000Z');
  const ketQua = await useCase.xacNhanHuyPhong({
    bookingCode: 'BK-TEST-001',
    reason: 'Thay đổi kế hoạch công tác',
    thoiDiemHuy,
  });

  assert.equal(ketQua.status, 'da_huy');
  assert.equal(ketQua.refundAmount, 1000000);
  assert.equal(ketQua.deduction, 0);
  assert.equal(ketQua.cancellationReason, 'Thay đổi kế hoạch công tác');
  assert.equal(ketQua.refundStatus, 'cho_cap_nhat_tai_khoan');
});

test('UC-HUY-04: Từ chối hủy đơn khi trạng thái là da_nhan_phong theo BR-01', async () => {
  const repo = taoMockHuyPhongRepo({ status: 'da_nhan_phong' });
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  await assert.rejects(
    async () => {
      await useCase.xacNhanHuyPhong({
        bookingCode: 'BK-TEST-001',
        thoiDiemHuy: new Date('2026-11-05T07:00:00.000Z'),
      });
    },
    {
      name: 'RangeError',
      message: 'Đơn không còn đủ điều kiện hủy',
    },
  );
});

test('UC-HUY-05: Tiếp nhận tài khoản ngân hàng thụ hưởng thành công', async () => {
  const repo = taoMockHuyPhongRepo({
    status: 'da_huy',
    refundAmount: 1000000,
    refundStatus: 'cho_cap_nhat_tai_khoan',
  });
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  const ketQua = await useCase.capNhatTaiKhoanHoan({
    bookingCode: 'BK-TEST-001',
    bank: 'Vietcombank',
    accountNumber: '0123456789',
    accountHolder: 'nguyen van a',
  });

  assert.equal(ketQua.bank, 'Vietcombank');
  assert.equal(ketQua.accountNumber, '0123456789');
  assert.equal(ketQua.accountHolder, 'NGUYEN VAN A');
  assert.equal(ketQua.refundStatus, 'da_tiep_nhan_tai_khoan');
});

test('UC-HUY-06: Từ chối tiếp nhận tài khoản có số tài khoản không hợp lệ', async () => {
  const repo = taoMockHuyPhongRepo({
    status: 'da_huy',
    refundAmount: 1000000,
  });
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  await assert.rejects(
    async () => {
      await useCase.capNhatTaiKhoanHoan({
        bookingCode: 'BK-TEST-001',
        bank: 'MB Bank',
        accountNumber: '123', // < 6 ký tự
        accountHolder: 'TRAN VAN B',
      });
    },
    {
      name: 'Error',
      message: /Thông tin tài khoản không hợp lệ/,
    },
  );
});

test('UC-HUY-07: Xác nhận hoàn tất hoàn tiền ghi nhận trạng thái da_hoan_tien', async () => {
  const repo = taoMockHuyPhongRepo({
    status: 'da_huy',
    refundAmount: 1000000,
    refundStatus: 'da_tiep_nhan_tai_khoan',
  });
  const luatService = new LuatHuyPhongService();
  const useCase = new HuyPhongUseCase(luatService, repo);

  const ketQua = await useCase.xacNhanHoanTienXong('BK-TEST-001', {
    transactionCode: 'FT2610239988',
  });

  assert.equal(ketQua.refundStatus, 'da_hoan_tien');
  assert.equal(ketQua.transactionCode, 'FT2610239988');
  assert.equal(ketQua.currentUIStatus, 'refunded');
});
