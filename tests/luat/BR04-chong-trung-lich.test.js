const test = require('node:test');
const assert = require('node:assert/strict');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { taoBoKiemThu, yeuCauDat, BAT_DAU } = require('../support/luat-fixture.cjs');
const luat = new LuatDatPhongService();
// Căn cứ: BR-04, UC-01, ánh xạ trạng thái trong chính sách vòng đời.
const don = {
  maPhong: 'P01', ngayNhan: '2026-11-10', ngayTra: '2026-11-12',
  hieuLuc: { loai: 'daDat' },
};

for (const [ten, nhan, tra, trung] of [
  ['trung_toan_bo', '2026-11-10', '2026-11-12', true],
  ['nam_trong', '2026-11-10', '2026-11-11', true],
  ['bao_trum', '2026-11-09', '2026-11-13', true],
  ['giao_dau', '2026-11-09', '2026-11-11', true],
  ['giao_cuoi', '2026-11-11', '2026-11-13', true],
  ['cham_ngay_nhan', '2026-11-08', '2026-11-10', false],
  ['cham_ngay_tra', '2026-11-12', '2026-11-14', false],
  ['tach_truoc', '2026-11-07', '2026-11-09', false],
  ['tach_sau', '2026-11-13', '2026-11-15', false],
]) {
  test(`test_BR04_khoang_ngay_${ten}`, () => {
    assert.equal(luat.coTrungLich('P01', nhan, tra, [don], new Date(BAT_DAU)), trung);
  });
}

test('test_BR04_cung_ngay_khac_phong_khong_trung', () => {
  assert.equal(luat.coTrungLich('P02', don.ngayNhan, don.ngayTra, [don], new Date(BAT_DAU)), false);
});

for (const [status, chiemLich] of [
  ['cho_thanh_toan', true], ['cho_duyet_coc', true], ['da_dat', true],
  ['da_nhan_phong', true], ['da_huy', false], ['no_show', false], ['da_tra_phong', false],
]) {
  test(`test_BR04_${status}_${chiemLich ? 'chiem' : 'khong_chiem'}_lich`, async () => {
    const f = await taoBoKiemThu();
    await f.gieoDon({ status });
    const before = await f.datRepo.docDanhSachDatPhong();
    assert.deepEqual((await f.phongTrong()).map(p => p.id), chiemLich ? ['nook2'] : ['nook1', 'nook2']);
    if (chiemLich) {
      await assert.rejects(() => f.app.datPhong(yeuCauDat()), /đã được đặt|giữ chỗ/);
      assert.deepEqual(await f.datRepo.docDanhSachDatPhong(), before);
    } else {
      const kq = await f.app.datPhong(yeuCauDat());
      assert.equal(kq.status, 'cho_thanh_toan');
    }
  });
}

test('test_BR04_cho_duyet_chiem_lich_ke_ca_da_qua_15_phut', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ status: 'cho_duyet_coc', receipt_url: 'bien-nhan.png' });
  const hienTai = new Date('2026-11-01T11:00:00+07:00');
  assert.deepEqual((await f.phongTrong(hienTai)).map(p => p.id), ['nook2']);
  await assert.rejects(() => f.app.datPhong(yeuCauDat({ hienTai })), /đã được đặt|giữ chỗ/);
});

test('test_BR04_combo_chiem_lich_tat_ca_phong_ke_ca_phong_khong_phai_chinh', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ room_ids: ['nook1', 'nook2'] });
  assert.deepEqual(await f.phongTrong(), []);
  await assert.rejects(() => f.app.datPhong(yeuCauDat({ roomId: 'nook2' })), /đã được đặt|giữ chỗ/);
});

test('test_BR04_mot_phong_trong_combo_bi_trung_thi_khong_tao_ca_don', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ room_id: 'nook2', room_ids: ['nook2'] });
  const before = await f.datRepo.docDanhSachDatPhong();
  await assert.rejects(() => f.app.datPhong(yeuCauDat({ roomIds: ['nook1', 'nook2'], guestsCount: 5 })), /đã được đặt|giữ chỗ/);
  assert.deepEqual(await f.datRepo.docDanhSachDatPhong(), before);
});

test('test_BR04_kiem_tra_lai_lich_khi_bam_dat_sau_khi_tim_phong', async () => {
  const f = await taoBoKiemThu();
  assert.equal((await f.phongTrong()).length, 2);
  await f.gieoDon(); // Khách khác đã đặt sau lần tìm kiếm.
  await assert.rejects(() => f.app.datPhong(yeuCauDat()), /đã được đặt|giữ chỗ/);
  assert.equal((await f.datRepo.docDanhSachDatPhong()).length, 1);
});

test('test_BR04_dat_noi_tiep_ngay_tra_duoc_phep', async () => {
  const f = await taoBoKiemThu();
  await f.gieoDon({ check_in: '2026-11-08', check_out: '2026-11-10' });
  const kq = await f.app.datPhong(yeuCauDat());
  assert.equal(kq.status, 'cho_thanh_toan');
  assert.equal((await f.datRepo.docDanhSachDatPhong()).length, 2);
});
