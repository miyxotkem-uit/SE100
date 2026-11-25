const test = require('node:test');
const assert = require('node:assert/strict');
const { trangThaiQuaHan, kiemTraQuyenLoi } = require('../../dist/domain/chinh-sach-dat-phong');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { taoBoKiemThu } = require('../support/luat-fixture.cjs');

const don = {
  status: 'da_dat', checkIn: '2026-11-10', checkOut: '2026-11-12',
  createdAt: '2026-11-01T00:00:00Z', depositPercent: 30, benefit: null,
};
test('No-show chỉ sau 18h, chỉ cọc 30%, không áp dụng cho khách đã check-in', () => {
  assert.equal(trangThaiQuaHan(don, new Date('2026-11-10T11:00:00Z')), 'da_dat');
  assert.equal(trangThaiQuaHan(don, new Date('2026-11-10T11:00:00.001Z')), 'no_show');
  assert.equal(trangThaiQuaHan({ ...don, depositPercent: 100 }, new Date('2026-11-10T12:00:00Z')), 'da_dat');
  assert.equal(trangThaiQuaHan({ ...don, status: 'da_nhan_phong' }, new Date('2026-11-10T12:00:00Z')), 'da_nhan_phong');
  assert.equal(trangThaiQuaHan({ ...don, status: 'cho_duyet_coc' }, new Date('2026-11-10T11:01:00Z')), 'no_show');
});
test('Trả đủ chưa đến vẫn giữ đến checkout, quyền lợi trả muộn giữ đến 13h', () => {
  const full = { ...don, depositPercent: 100 };
  assert.equal(trangThaiQuaHan(full, new Date('2026-11-12T04:59:59Z')), 'da_dat');
  assert.equal(trangThaiQuaHan(full, new Date('2026-11-12T05:00:00Z')), 'da_tra_phong');
  assert.equal(trangThaiQuaHan({ ...full, benefit: 'tra_muon' }, new Date('2026-11-12T05:00:00Z')), 'da_dat');
  assert.equal(trangThaiQuaHan({ ...full, benefit: 'tra_muon' }, new Date('2026-11-12T06:00:00Z')), 'da_tra_phong');
  assert.throws(() => kiemTraQuyenLoi(30, 'nhan_som'));
  assert.throws(() => kiemTraQuyenLoi(100, ['nhan_som', 'tra_muon']));
});
test('Chờ duyệt không hết hạn sau 15 phút, chờ thanh toán hết hạn đúng 15 phút', () => {
  const now = new Date('2026-11-01T00:15:00Z');
  assert.equal(trangThaiQuaHan({ ...don, status: 'cho_duyet_coc' }, now), 'cho_duyet_coc');
  assert.equal(trangThaiQuaHan({ ...don, status: 'cho_thanh_toan' }, now), 'da_huy');
});

function fixture(status = 'cho_thanh_toan') {
  let record = { ...don, status, bookingCode: 'BK-1', totalPrice: 1000000, paymentMethod: 'bank', depositPaid: 0 };
  const repo = {
    async docDatPhongTheoMa() { return { ...record }; },
    async docDanhSachDatPhong() { return [{ ...record }]; },
    async capNhatTrangThai(code, next, extra, expected) {
      assert.equal(expected, record.status);
      record = { ...record, status: next, ...extra };
      return { ...record };
    },
  };
  return { app: new DatPhongUseCase(new LuatDatPhongService(), {}, repo), record: () => record };
}
test('Gửi biên nhận trong hạn → chờ duyệt → duyệt hợp lệ hoặc hủy ngay khi sai', async () => {
  const { app, record } = fixture();
  const pending = await app.ghiNhanThanhToan('BK-1', 'receipt.png', new Date('2026-11-01T00:14:59Z'),
    { depositPercent: 100, benefit: 'tra_muon' });
  assert.equal(pending.status, 'cho_duyet_coc');
  assert.equal(pending.deposit_paid, 0);
  assert.deepEqual(await app.xuLyDonQuaHan(new Date('2026-11-01T01:00:00Z')), []);
  await assert.rejects(() => app.duyetCoc('BK-1', true), /Tiền đã đối chiếu/);
  await assert.rejects(() => app.duyetCoc('BK-1', true, undefined, 400_000), /Tiền đã đối chiếu/);
  assert.equal(record().status, 'cho_duyet_coc');
  await app.duyetCoc('BK-1', true, undefined, 300_000);
  assert.equal(record().status, 'da_dat');
  assert.equal(record().deposit_paid, 300000);
  assert.equal(record().deposit_percent, 30);
  assert.equal(record().benefit, null);
  const invalid = fixture('cho_duyet_coc');
  const cancelled = await invalid.app.duyetCoc('BK-1', false);
  assert.equal(cancelled.status, 'da_huy');
  assert.match(cancelled.cancellation_reason, /Biên nhận/);
});
test('Gửi biên nhận mới ghi cả đường dẫn và mã lượt tải vào repository', async () => {
  const { app, record } = fixture();
  const receiptUploadId = '12345678-1234-1234-1234-123456789abc';
  await app.ghiNhanThanhToan('BK-1', 'BK-1/receipt', new Date('2026-11-01T00:01:00Z'), { receiptUploadId });
  assert.equal(record().status, 'cho_duyet_coc');
  assert.equal(record().receipt_url, 'BK-1/receipt');
  assert.equal(record().receipt_upload_id, receiptUploadId);
});
test('Duyệt số tiền bằng tổng đơn giữ quyền lợi trả đủ đã chọn', async () => {
  const { app } = fixture();
  await app.ghiNhanThanhToan('BK-1', 'receipt.png', new Date('2026-11-01T00:14:59Z'),
    { depositPercent: 100, benefit: 'tra_muon' });
  const approved = await app.duyetCoc('BK-1', true, undefined, 1_000_000);
  assert.equal(approved.deposit_paid, 1_000_000);
  assert.equal(approved.deposit_percent, 100);
  assert.equal(approved.benefit, 'tra_muon');
});
test('Không nhận thanh toán muộn hoặc không có biên nhận', async () => {
  const { app } = fixture();
  await assert.rejects(app.ghiNhanThanhToan('BK-1', 'r.png', new Date('2026-11-01T00:15:00Z')), /thời hạn/);
  await assert.rejects(app.ghiNhanThanhToan('BK-1', undefined, new Date('2026-11-01T00:01:00Z')), /biên nhận/);
});
test('Tác vụ nền ghi no_show riêng với lý do, tiền hoàn 0', async () => {
  const { app } = fixture('da_dat');
  const [result] = await app.xuLyDonQuaHan(new Date('2026-11-10T11:01:00Z'));
  assert.equal(result.status, 'no_show');
  assert.equal(result.refund_amount, 0);
  assert.match(result.cancellation_reason, /18:00/);
});

test('Đơn đã duyệt ghi 100% nhưng trả thiếu dùng mốc checkout chuẩn 12:00', async () => {
  const { app, gieoDon } = await taoBoKiemThu();
  await gieoDon({ deposit_percent: 100, deposit_paid: 720_000, benefit: 'tra_muon' });
  assert.deepEqual(await app.xuLyDonQuaHan(new Date('2026-11-12T11:59:59.999+07:00')), []);
  const [result] = await app.xuLyDonQuaHan(new Date('2026-11-12T12:00:00+07:00'));
  assert.equal(result.status, 'da_tra_phong');
  assert.equal(result.actual_check_out ?? null, null);
});

test('Đơn chờ duyệt ghi 100% và trả muộn giữ đến 13:00 theo tỷ lệ đã khai', async () => {
  const { app, gieoDon } = await taoBoKiemThu();
  await gieoDon({ status: 'cho_duyet_coc', deposit_percent: 100, deposit_paid: 0, benefit: 'tra_muon' });
  assert.deepEqual(await app.xuLyDonQuaHan(new Date('2026-11-12T12:59:59.999+07:00')), []);
  const [result] = await app.xuLyDonQuaHan(new Date('2026-11-12T13:00:00+07:00'));
  assert.equal(result.status, 'da_tra_phong');
  assert.equal(result.deposit_paid, 0);
});

test('Tác vụ báo đơn có quyền lợi sai và vẫn kết thúc giữ lịch cho đơn hợp lệ', async () => {
  const { app, gieoDon, datRepo } = await taoBoKiemThu();
  const invalid = await gieoDon({
    booking_code: 'BK-QUYEN-LOI-SAI', created_at: '2026-11-02T00:00:00Z',
    deposit_percent: 100, deposit_paid: 2_400_000, benefit: '',
  });
  await gieoDon({
    booking_code: 'BK-HOP-LE', deposit_percent: 100, deposit_paid: 2_400_000, benefit: null,
  });
  const results = await app.xuLyDonQuaHan(new Date('2026-11-12T12:00:00+07:00'));
  assert.equal(results.length, 2);
  assert.equal(results[0].bookingCode, invalid.booking_code);
  assert.match(results[0].warning, /Dữ liệu đơn không hợp lệ/);
  assert.equal(results[1].booking_code, 'BK-HOP-LE');
  assert.equal(results[1].status, 'da_tra_phong');
  assert.deepEqual(await datRepo.docDatPhongTheoMa(invalid.booking_code), invalid);
});
