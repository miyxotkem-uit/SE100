const test = require('node:test');
const assert = require('node:assert/strict');
const { taoBoKiemThu, yeuCauDat, BAT_DAU } = require('../support/luat-fixture.cjs');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
// Căn cứ: BR-02, FR-02/03/08/15, đặc tả UC-01 và chính sách vòng đời.
const batDau = Date.parse(BAT_DAU);
const sau = ms => new Date(batDau + ms);
const phut = 60_000;

for (const [ms, conHan] of [[0, true], [15 * phut - 1, true], [15 * phut, false], [15 * phut + 1, false]]) {
  test(`test_BR02_han_giu_tai_${ms}ms`, () => {
    assert.equal(new LuatDatPhongService().conTrongHanGiuPhong(new Date(BAT_DAU), sau(ms)), conHan);
  });
}

test('test_BR02_tim_phong_chua_tao_don_va_chua_giu_lich', async () => {
  const f = await taoBoKiemThu();
  assert.equal((await f.phongTrong()).length, 2);
  assert.equal((await f.phongTrong()).length, 2);
  assert.deepEqual(await f.datRepo.docDanhSachDatPhong(), []);
});

test('test_BR02_tao_don_thanh_cong_moi_bat_dau_giu_15_phut_chua_ghi_tien_da_tra', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat());
  assert.equal(don.status, 'cho_thanh_toan');
  assert.equal(don.created_at, new Date(BAT_DAU).toISOString());
  assert.equal(don.deposit_paid, 0);
  assert.deepEqual((await f.phongTrong(sau(15 * phut - 1))).map(p => p.id), ['nook2']);
  assert.deepEqual((await f.phongTrong(sau(15 * phut))).map(p => p.id), ['nook1', 'nook2']);
});

for (const method of ['vnpay', 'bank']) {
  for (const [ms, conHan] of [[15 * phut - 1, true], [15 * phut, false], [15 * phut + 1, false]]) {
    test(`test_BR02_${method}_tiep_nhan_tai_${ms}ms`, async () => {
      const f = await taoBoKiemThu();
      const don = await f.app.datPhong(yeuCauDat({ paymentMethod: method }));
      const nhan = () => f.app.ghiNhanThanhToan(don.booking_code,
        method === 'bank' ? 'bien-nhan.png' : undefined, sau(ms));
      if (conHan) {
        const kq = await nhan();
        assert.equal(kq.status, method === 'bank' ? 'cho_duyet_coc' : 'da_dat');
        assert.equal(kq.deposit_paid, method === 'bank' ? 0 : 720_000);
        assert.equal(kq.created_at, don.created_at);
      } else {
        await assert.rejects(nhan, /thời hạn thanh toán/);
        assert.deepEqual(await f.datRepo.docDatPhongTheoMa(don.booking_code), don);
      }
    });
  }
}

test('test_BR02_thieu_bien_nhan_thu_lai_khong_gia_han', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat({ paymentMethod: 'bank' }));
  for (const ms of [5 * phut, 14 * phut]) {
    await assert.rejects(() => f.app.ghiNhanThanhToan(don.booking_code, ' ', sau(ms)), /biên nhận/);
    assert.deepEqual(await f.datRepo.docDatPhongTheoMa(don.booking_code), don);
  }
  await assert.rejects(() => f.app.ghiNhanThanhToan(don.booking_code, 'bien-nhan.png', sau(15 * phut)), /thời hạn/);
});

test('test_BR02_dung_15_phut_tu_dong_huy_ghi_ly_do_nha_lich_va_khong_hoan', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat());
  assert.deepEqual(await f.app.xuLyDonQuaHan(sau(15 * phut - 1)), []);
  const [kq] = await f.app.xuLyDonQuaHan(sau(15 * phut));
  assert.equal(kq.booking_code, don.booking_code);
  assert.equal(kq.status, 'da_huy');
  assert.equal(kq.cancelled_at, sau(15 * phut).toISOString());
  assert.match(kq.cancellation_reason, /15 phút/);
  assert.equal(kq.refund_amount, 0);
  assert.equal(kq.refund_status, 'khong_hoan');
  assert.equal((await f.phongTrong(sau(15 * phut))).length, 2);
  assert.deepEqual(await f.app.xuLyDonQuaHan(sau(16 * phut)), []);
});

for (const hopLe of [true, false]) {
  test(`test_BR02_bien_nhan_cho_duyet_khong_het_han_15_phut_duyet_${hopLe}`, async () => {
    const f = await taoBoKiemThu();
    const don = await f.app.datPhong(yeuCauDat({
    paymentMethod: 'bank',
    depositPercent: 100,
    }));
    await f.app.ghiNhanThanhToan(don.booking_code, 'bien-nhan.png', sau(14 * phut));
    assert.deepEqual(await f.app.xuLyDonQuaHan(sau(60 * phut)), []);
    assert.deepEqual((await f.phongTrong(sau(60 * phut))).map(p => p.id), ['nook2']);
    const soTienDaDoiChieu = hopLe ? 720_000 : undefined;
    const kq = await f.app.duyetCoc(
    don.booking_code, hopLe, sau(61 * phut), soTienDaDoiChieu,
    );
    assert.equal(kq.status, hopLe ? 'da_dat' : 'da_huy');
    assert.equal(kq.receipt_url, 'bien-nhan.png');
    assert.equal(kq.deposit_paid, hopLe ? 720_000 : 0);
    if (!hopLe) {
      assert.equal(kq.cancelled_at, sau(61 * phut).toISOString());
      assert.match(kq.cancellation_reason, /Biên nhận không hợp lệ/);
      assert.equal(kq.deposit_paid, 0);
      assert.equal(kq.refund_amount, 0);
      assert.equal(kq.refund_status, 'khong_hoan');
    }
    assert.equal((await f.phongTrong(sau(61 * phut))).length, hopLe ? 1 : 2);
    await assert.rejects(() => f.app.duyetCoc(don.booking_code, true), /chờ duyệt cọc/);
  });
}

for (const status of ['cho_duyet_coc', 'da_dat', 'da_nhan_phong', 'da_huy', 'no_show', 'da_tra_phong']) {
  test(`test_BR02_khong_nhan_thanh_toan_lai_cho_${status}`, async () => {
    const f = await taoBoKiemThu();
    const don = await f.gieoDon({ status });
    await assert.rejects(() => f.app.ghiNhanThanhToan(don.booking_code, undefined, sau(phut)), /thời hạn/);
    assert.deepEqual(await f.datRepo.docDatPhongTheoMa(don.booking_code), don);
  });
}
