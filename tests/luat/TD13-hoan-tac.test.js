const test = require('node:test');
const assert = require('node:assert/strict');
const { kiemTraHoanTac } = require('../../dist/domain/luat-hoan-tac');
// Căn cứ: TD-13 (#147), ADR-0004 và quy định kiểm thử offline ngày 26/11/2026.

const mocHoanTat = new Date('2026-11-20T10:00:00.000+07:00');

function yeuCau(thayDoi = {}) {
  return {
    completedAt: mocHoanTat,
    actualCheckOut: mocHoanTat,
    hienTai: new Date('2026-11-20T12:00:00.000+07:00'),
    soNgay: 7,
    trangThai: 'da_tra_phong',
    vaiTro: 'manager',
    lyDo: 'Sai thông tin quyết toán lúc trả phòng',
    ...thayDoi,
  };
}

function mongThatBai(thayDoi, maLoi) {
  const kq = kiemTraHoanTac(yeuCau(thayDoi));
  assert.equal(kq.ok, false);
  assert.equal(kq.code, maLoi);
}

test('test_TD13_don_hop_le_truoc_han_7_ngay_1ms', () => {
  const kq = kiemTraHoanTac(yeuCau({
    hienTai: new Date('2026-11-27T09:59:59.999+07:00'),
  }));
  assert.deepEqual(kq, { ok: true });
});

test('test_TD13_hai_cach_bieu_dien_UTC_va_gio_Viet_Nam_cung_ket_qua', () => {
  assert.deepEqual(
    kiemTraHoanTac(yeuCau({ hienTai: new Date('2026-11-27T02:59:59.999Z') })),
    { ok: true },
  );
  mongThatBai({ hienTai: new Date('2026-11-27T03:00:00.000Z') }, 'WINDOW_EXPIRED');
});

for (const [ten, hienTai] of [
  ['dung_han', '2026-11-27T10:00:00.000+07:00'],
  ['sau_han_1ms', '2026-11-27T10:00:00.001+07:00'],
]) {
  test(`test_TD13_khung_7_ngay_${ten}_tu_choi_WINDOW_EXPIRED`, () => {
    mongThatBai({ hienTai: new Date(hienTai) }, 'WINDOW_EXPIRED');
  });
}

for (const [soNgay, truocHan, dungHan] of [
  [1, '2026-11-21T09:59:59.999+07:00', '2026-11-21T10:00:00.000+07:00'],
  [30, '2026-12-20T09:59:59.999+07:00', '2026-12-20T10:00:00.000+07:00'],
]) {
  test(`test_TD13_khung_bien_${soNgay}_ngay_truoc_han_1ms_hop_le`, () => {
    assert.deepEqual(
      kiemTraHoanTac(yeuCau({ soNgay, hienTai: new Date(truocHan) })),
      { ok: true },
    );
  });

  test(`test_TD13_khung_bien_${soNgay}_ngay_dung_han_tu_choi_WINDOW_EXPIRED`, () => {
    mongThatBai({ soNgay, hienTai: new Date(dungHan) }, 'WINDOW_EXPIRED');
  });
}

for (const [ten, soNgay] of [
  ['0', 0],
  ['am_1', -1],
  ['31', 31],
  ['1_phay_5', 1.5],
  ['7_phay_5', 7.5],
]) {
  test(`test_TD13_khung_khong_hop_le_${ten}_tra_INVALID_WINDOW`, () => {
    mongThatBai({ soNgay }, 'INVALID_WINDOW');
  });
}

test('test_TD13_hoan_tat_hon_1_ngay_chua_du_7_ngay_doi_khung_7_sang_1', () => {
  const hienTai = new Date('2026-11-22T10:00:00.000+07:00');
  assert.deepEqual(kiemTraHoanTac(yeuCau({ hienTai, soNgay: 7 })), { ok: true });
  mongThatBai({ hienTai, soNgay: 1 }, 'WINDOW_EXPIRED');
});

for (const [ten, vaiTro] of [
  ['nhan_vien', 'staff'],
  ['khach', 'guest'],
  ['chua_xac_thuc', null],
  ['rong', ''],
]) {
  test(`test_TD13_vai_tro_${ten}_bi_tu_choi_FORBIDDEN`, () => {
    mongThatBai({ vaiTro }, 'FORBIDDEN');
  });
}

for (const [ten, lyDo] of [
  ['null', null],
  ['undefined', undefined],
  ['rong', ''],
  ['khoang_trang', '   '],
  ['tab_xuong_dong', '\t\n '],
]) {
  test(`test_TD13_ly_do_${ten}_bi_tu_choi_REASON_REQUIRED`, () => {
    mongThatBai({ lyDo }, 'REASON_REQUIRED');
  });
}

test('test_TD13_ly_do_co_noi_dung_kem_khoang_trang_hai_dau_hop_le', () => {
  assert.deepEqual(
    kiemTraHoanTac(yeuCau({ lyDo: '  Khách báo sai phụ thu checkout  ' })),
    { ok: true },
  );
});

for (const trangThai of [
  'cho_thanh_toan',
  'cho_duyet_coc',
  'da_dat',
  'da_nhan_phong',
  'da_huy',
  'no_show',
  'da_hoan_tac',
]) {
  test(`test_TD13_trang_thai_${trangThai}_bi_tu_choi_INVALID_STATUS`, () => {
    mongThatBai({ trangThai }, 'INVALID_STATUS');
  });
}

test('test_TD13_co_ca_hai_moc_chi_completedAt_con_han_thi_hop_le', () => {
  const kq = kiemTraHoanTac(yeuCau({
    completedAt: new Date('2026-11-20T10:00:00.000+07:00'),
    actualCheckOut: new Date('2026-11-10T10:00:00.000+07:00'),
    hienTai: new Date('2026-11-27T09:59:59.999+07:00'),
  }));
  assert.deepEqual(kq, { ok: true });
});

test('test_TD13_co_ca_hai_moc_completedAt_het_han_du_actualCheckOut_con_han_van_tu_choi', () => {
  mongThatBai({
    completedAt: new Date('2026-11-10T10:00:00.000+07:00'),
    actualCheckOut: new Date('2026-11-19T10:00:00.000+07:00'),
    hienTai: new Date('2026-11-20T10:00:00.000+07:00'),
  }, 'WINDOW_EXPIRED');
});

test('test_TD13_completedAt_null_dung_actualCheckOut_con_han_truoc_1ms', () => {
  const kq = kiemTraHoanTac(yeuCau({
    completedAt: null,
    actualCheckOut: new Date('2026-11-20T10:00:00.000+07:00'),
    hienTai: new Date('2026-11-27T09:59:59.999+07:00'),
  }));
  assert.deepEqual(kq, { ok: true });
});

test('test_TD13_completedAt_null_dung_actualCheckOut_dung_han_tu_choi_WINDOW_EXPIRED', () => {
  mongThatBai({
    completedAt: null,
    actualCheckOut: new Date('2026-11-20T10:00:00.000+07:00'),
    hienTai: new Date('2026-11-27T10:00:00.000+07:00'),
  }, 'WINDOW_EXPIRED');
});

test('test_TD13_thieu_ca_hai_moc_tra_MISSING_COMPLETED_AT', () => {
  mongThatBai({ completedAt: null, actualCheckOut: null }, 'MISSING_COMPLETED_AT');
});
