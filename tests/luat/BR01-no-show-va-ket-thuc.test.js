const test = require('node:test');
const assert = require('node:assert/strict');
const { trangThaiQuaHan } = require('../../dist/domain/chinh-sach-dat-phong');
const { taoBoKiemThu } = require('../support/luat-fixture.cjs');
// Căn cứ: BR-01; chinh-sach-dat-phong.md mục Nhận, trả và vắng mặt;
// diagrams/state.mmd. Mọi mốc dưới đây đều có UTC+07:00 tường minh.
const don = {
  status: 'da_dat', checkIn: '2026-11-10', checkOut: '2026-11-12',
  createdAt: '2026-11-01T10:00:00+07:00', depositPercent: 30, benefit: null,
};

for (const status of ['da_dat', 'cho_duyet_coc']) {
  for (const [gio, mongDoi] of [
    ['17:59:59.999', status], ['18:00:00.000', status], ['18:00:00.001', 'no_show'],
  ]) {
    test(`test_BR01_no_show_${status}_tai_${gio}`, () => {
      assert.equal(trangThaiQuaHan({ ...don, status }, new Date(`2026-11-10T${gio}+07:00`)), mongDoi);
    });
  }
  for (const benefit of [null, 'nhan_som', 'tra_muon']) {
    test(`test_BR01_tra_du_${status}_${benefit}_khong_no_show`, () => {
      assert.equal(trangThaiQuaHan({ ...don, status, depositPercent: 100, benefit },
        new Date('2026-11-10T23:59:00+07:00')), status);
    });
    const gioTra = benefit === 'tra_muon' ? '13:00' : '12:00';
    const mocTra = Date.parse(`2026-11-12T${gioTra}:00+07:00`);
    for (const [chenhLech, mongDoi] of [[-1, status], [0, 'da_tra_phong'], [1, 'da_tra_phong']]) {
      test(`test_BR01_checkout_${status}_${benefit}_lech_${chenhLech}ms`, () => {
        assert.equal(trangThaiQuaHan({ ...don, status, depositPercent: 100, benefit },
          new Date(mocTra + chenhLech)), mongDoi);
      });
    }
  }
}

for (const status of ['da_nhan_phong', 'da_huy', 'no_show', 'da_tra_phong']) {
  test(`test_BR01_tac_vu_nen_khong_doi_trang_thai_${status}`, () => {
    assert.equal(trangThaiQuaHan({ ...don, status }, new Date('2026-11-20T20:00:00+07:00')), status);
  });
}

for (const status of ['da_dat', 'cho_duyet_coc']) {
  test(`test_BR01_no_show_${status}_luu_ly_do_thoi_diem_khong_hoan_va_nha_lich`, async () => {
    const f = await taoBoKiemThu();
    const seeded = await f.gieoDon({ status, receipt_url: status === 'cho_duyet_coc' ? 'bien-nhan.png' : null });
    const now = new Date('2026-11-10T18:00:00.001+07:00');
    const [kq] = await f.app.xuLyDonQuaHan(now);
    assert.equal(kq.status, 'no_show');
    assert.equal(kq.cancelled_at, now.toISOString());
    assert.match(kq.cancellation_reason, /18:00/);
    assert.equal(kq.deposit_paid, seeded.deposit_paid);
    assert.equal(kq.refund_amount, 0);
    assert.equal(kq.refund_status, 'khong_hoan');
    assert.equal((await f.phongTrong(now)).length, 2);
    assert.deepEqual(await f.app.xuLyDonQuaHan(now), []);
  });
}

test('test_BR01_tra_du_khong_den_hoan_thanh_khong_tao_check_in_gia', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ deposit_percent: 100, deposit_paid: 2_400_000, benefit: 'tra_muon' });
  const truoc = new Date('2026-11-12T12:59:59.999+07:00');
  assert.deepEqual(await f.app.xuLyDonQuaHan(truoc), []);
  assert.equal((await f.phongTrong(truoc)).length, 1);
  const now = new Date('2026-11-12T13:00:00+07:00');
  const [kq] = await f.app.xuLyDonQuaHan(now);
  assert.equal(kq.status, 'da_tra_phong');
  assert.equal(kq.completed_at, now.toISOString());
  assert.equal(kq.actual_check_in ?? null, null);
  assert.equal(kq.actual_check_out ?? null, null);
  assert.equal((await f.phongTrong(now)).length, 2);
});

test('test_BR01_du_lieu_cu_thieu_ty_le_thanh_toan_canh_bao_khong_tu_huy', async () => {
  const f = await taoBoKiemThu();
  const seeded = await f.gieoDon({ deposit_percent: null });
  const [kq] = await f.app.xuLyDonQuaHan(new Date('2026-11-13T18:00:00+07:00'));
  assert.equal(kq.bookingCode, seeded.booking_code);
  assert.match(kq.warning, /Thiếu tỷ lệ thanh toán/);
  assert.deepEqual(await f.datRepo.docDatPhongTheoMa(seeded.booking_code), seeded);
});
