const test = require('node:test');
const assert = require('node:assert/strict');
const { taoBoKiemThu } = require('../support/luat-fixture.cjs');
// Căn cứ: docs/dac-ta-UC-02.md; chính sách Hủy và hoàn cọc.
const code = 'BK-LUAT-01';
const truoc72h = new Date('2026-11-06T14:00:00+07:00');
const taiKhoan = {
  bookingCode: code, bank: 'NGAN-HANG-THU',
  accountNumber: '0000000001', accountHolder: 'KH-01',
};

test('test_UC02_xem_du_kien_hoan_hoac_doi_y_khong_thay_doi_don', async () => {
  const f = await taoBoKiemThu();
  const don = await f.gieoDon();
  const kq = await f.huy.layThongTinHuy(code, truoc72h);
  assert.equal(kq.eligibleForCancellation, true);
  assert.equal(kq.refundAmount, 720_000);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), don);
  assert.equal((await f.phongTrong()).length, 1);
});

test('test_UC02_tinh_lai_tien_hoan_tai_luc_xac_nhan_khong_dung_du_kien_cu', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon();
  const duKien = await f.huy.layThongTinHuy(code, truoc72h);
  assert.equal(duKien.refundAmount, 720_000);
  const kq = await f.huy.xacNhanHuyPhong({
    bookingCode: code, reason: 'Đổi kế hoạch',
    thoiDiemHuy: new Date('2026-11-09T14:00:00+07:00'),
  });
  assert.equal(kq.status, 'da_huy');
  assert.equal(kq.refund_amount, 360_000);
  assert.equal(kq.refund_deduction, 360_000);
  assert.equal(kq.cancellation_reason, 'Đổi kế hoạch');
  assert.equal(kq.refund_status, 'cho_cap_nhat_tai_khoan');
  assert.equal((await f.phongTrong()).length, 2);
});

test('test_UC02_tinh_lai_dieu_kien_huy_khi_da_den_14h', async () => {
  const f = await taoBoKiemThu();
  const don = await f.gieoDon();
  assert.equal((await f.huy.layThongTinHuy(code, truoc72h)).eligibleForCancellation, true);
  await assert.rejects(() => f.huy.xacNhanHuyPhong({
    bookingCode: code, thoiDiemHuy: new Date('2026-11-10T14:00:00+07:00'),
  }), /không còn đủ điều kiện hủy/);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), don);
});

for (const status of ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat']) {
  test(`test_UC02_huy_${status}_nha_lich_ngay_chua_can_tai_khoan`, async () => {
    const f = await taoBoKiemThu();
    const paid = status === 'cho_thanh_toan' ? 0 : 720_000;
    await f.gieoDon({ status, deposit_paid: paid,
      receipt_url: status === 'cho_duyet_coc' ? 'bien-nhan.png' : null });
    const kq = await f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h });
    assert.equal(kq.status, 'da_huy');
    const expectedRefund = status === 'da_dat' ? paid : 0;
    assert.equal(kq.refund_amount, expectedRefund);
    assert.equal(kq.refund_status, expectedRefund > 0 ? 'cho_cap_nhat_tai_khoan' : 'khong_hoan');
    assert.equal(kq.refund_account_number ?? null, null);
    assert.equal((await f.phongTrong()).length, 2);
    await assert.rejects(() => f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h }), /không còn đủ điều kiện/);
  });
}

for (const benefit of ['nhan_som', 'tra_muon']) {
  test(`test_UC02_${benefit}_khong_doi_moc_huy_14h`, async () => {
    const f = await taoBoKiemThu();
    await f.gieoDon({ deposit_percent: 100, deposit_paid: 2_400_000, benefit });
    const preview = await f.huy.layThongTinHuy(code, new Date('2026-11-10T13:30:00+07:00'));
    assert.equal(preview.eligibleForCancellation, true);
    assert.equal(preview.refundAmount, 720_000);
    await assert.rejects(() => f.huy.xacNhanHuyPhong({
      bookingCode: code, thoiDiemHuy: new Date('2026-11-10T14:00:00+07:00'),
    }), /không còn đủ điều kiện/);
  });
}

test('test_UC02_da_nhan_phong_som_khong_duoc_huy_du_chua_toi_14h', async () => {
  const f = await taoBoKiemThu();
  const don = await f.gieoDon({ status: 'da_nhan_phong', benefit: 'nhan_som',
    deposit_percent: 100, deposit_paid: 2_400_000, actual_check_in: '2026-11-10T13:00:00+07:00' });
  await assert.rejects(() => f.huy.xacNhanHuyPhong({
    bookingCode: code, thoiDiemHuy: new Date('2026-11-10T13:01:00+07:00'),
  }), /không còn đủ điều kiện/);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), don);
});

for (const [ten, thayDoi] of [
  ['thieu_ngan_hang', { bank: '' }], ['thieu_so_tai_khoan', { accountNumber: '' }],
  ['so_tai_khoan_co_chu', { accountNumber: 'sai-tai-khoan' }],
  ['thieu_chu_tai_khoan', { accountHolder: ' ' }],
]) {
  test(`test_UC02_${ten}_don_van_da_huy_va_duoc_nhap_lai`, async () => {
    const f = await taoBoKiemThu();
    await f.gieoDon();
    const daHuy = await f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h });
    await assert.rejects(() => f.huy.capNhatTaiKhoanHoan({ ...taiKhoan, ...thayDoi }), /không hợp lệ/);
    assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), daHuy);
    const kq = await f.huy.capNhatTaiKhoanHoan(taiKhoan);
    assert.equal(kq.status, 'da_huy');
    assert.equal(kq.refund_status, 'da_tiep_nhan_tai_khoan');
  });
}

test('test_UC02_khong_co_tien_hoan_thi_khong_tiep_nhan_tai_khoan', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ status: 'cho_thanh_toan', deposit_paid: 0 });
  const daHuy = await f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h });
  await assert.rejects(() => f.huy.capNhatTaiKhoanHoan(taiKhoan), /Không thể tiếp nhận/);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), daHuy);
});

test('test_UC02_bo_sung_tai_khoan_sau_do_hoan_tien_khong_doi_trang_thai_don', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon();
  await f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h });
  const daNhan = await f.huy.capNhatTaiKhoanHoan(taiKhoan);
  assert.equal(daNhan.refund_status, 'da_tiep_nhan_tai_khoan');
  assert.equal(daNhan.refund_account_number, taiKhoan.accountNumber);
  assert.equal(daNhan.status, 'da_huy');
  const daHoan = await f.huy.xacNhanHoanTienXong(code, { transactionCode: 'RF-LUAT-01' });
  assert.equal(daHoan.refund_status, 'da_hoan_tien');
  assert.equal(daHoan.refund_transaction_code, 'RF-LUAT-01');
  assert.ok(Number.isFinite(Date.parse(daHoan.refund_completed_at)));
  assert.equal(daHoan.status, 'da_huy');
  assert.equal(daHoan.refund_amount, 720_000);
  assert.equal((await f.phongTrong()).length, 2);
});

// Tách ca âm khỏi luồng thành công: thất bại của ca này không che mất bước
// xác nhận chuyển tiền ở ca phía trên. Hợp đồng nhận lần đầu đã có tại
// LuatHuyPhongService.tiepNhanTaiKhoanHoan và tests/khac/luat-huy-phong.test.js.
test('test_UC02_tu_choi_tiep_nhan_tai_khoan_lan_hai_theo_hop_dong_domain', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon();
  await f.huy.xacNhanHuyPhong({ bookingCode: code, thoiDiemHuy: truoc72h });
  await f.huy.capNhatTaiKhoanHoan(taiKhoan);
  const before = await f.datRepo.docDatPhongTheoMa(code);
  await assert.rejects(() => f.huy.capNhatTaiKhoanHoan(taiKhoan), /Không thể tiếp nhận/);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(code), before);
});

test('test_UC02_ma_don_khong_ton_tai_bao_loi_khong_tao_du_lieu', async () => {
  const f = await taoBoKiemThu();
  await assert.rejects(() => f.huy.layThongTinHuy('KHONG-TON-TAI', truoc72h), /Không tìm thấy/);
  await assert.rejects(() => f.huy.xacNhanHuyPhong({ bookingCode: 'KHONG-TON-TAI', thoiDiemHuy: truoc72h }), /Không tìm thấy/);
  assert.deepEqual(await f.datRepo.docDanhSachDatPhong(), []);
});
