const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../support/supabase-memory.cjs');
const { supabase } = require('../../src/infra/supabaseClient');
const { PhongRepository } = require('../../src/infra/phongRepository');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');

// #133 / ADR-0003 T3: tuổi dữ liệu phòng đi qua hợp đồng IPhongRepository, chặn trước khi lưu.
const HIEN_TAI = new Date('2026-11-01T10:00:00+07:00');
const phutTruoc = (phut) => new Date(HIEN_TAI.getTime() - phut * 60_000).toISOString();
const yeuCau = (thayDoi = {}) => ({
  roomId: 'p1', checkIn: '2026-11-10', checkOut: '2026-11-12', guestsCount: 2,
  guestName: 'KH-TD07', guestPhone: '0900000000', guestEmail: 'td07@example.invalid',
  homNay: '2026-11-01', hienTai: HIEN_TAI, ...thayDoi,
});

function taoApp(phongs) {
  const daLuu = [];
  const phongRepo = {
    async docDanhSachPhong() {
      return { duLieu: phongs, thoiDiemTai: phongs.length ? phongs[0].fetched_at : null };
    },
    async docPhongTheoId(id) {
      const phong = phongs.find((p) => p.id === String(id)) || null;
      return { duLieu: phong, thoiDiemTai: phong?.fetched_at ?? null };
    },
  };
  const app = new DatPhongUseCase(new LuatDatPhongService(), phongRepo, {
    async demDonMoTheoSoDienThoai() { return 0; },
    async docDatPhongTheoPhong() { return []; },
    async luuDonDatPhong(don) { daLuu.push(don); return { ...don, id: 'td07' }; },
  });
  return { app, daLuu };
}
const phong = (id, fetched_at) => ({ id, capacity: 4, price: 500_000, fetched_at });

test('TD07_hop_dong_app_khong_import_supabase_fetch_hay_bo_chuyen', () => {
  const dir = path.join(__dirname, '../../src/app');
  for (const file of fs.readdirSync(dir)) {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.doesNotMatch(src, /(import|require)[^\n]*(supabase|\.\.\/(infra|ui)\/)|\bfetch\s*\(/i, file);
  }
});

test('TD07_repository_tra_du_lieu_kem_thoi_diem_tai_cho_ca_ba_cach_doc', async () => {
  const repo = new PhongRepository();
  const ds = await repo.docDanhSachPhong();
  assert.equal(ds.duLieu.length, 2);
  assert.equal(ds.thoiDiemTai, '2026-11-01T03:00:00.000Z');
  const mot = await repo.docPhongTheoId('nook1');
  assert.equal(mot.duLieu.id, 'nook1');
  assert.equal(mot.thoiDiemTai, '2026-11-01T03:00:00.000Z');
  const nhieu = await repo.docDanhSachPhongTheoIds(['nook1', 'nook2']);
  assert.equal(nhieu.duLieu.length, 2);
  assert.equal(nhieu.thoiDiemTai, '2026-11-01T03:00:00.000Z');
  assert.deepEqual(await repo.docPhongTheoId('KHONG-CO'), { duLieu: null, thoiDiemTai: null });
});

test('TD07_repository_lay_moc_cu_nhat_va_null_khi_co_phong_chua_tai', async () => {
  const goc = supabase.from;
  const voiPhong = (rows) => { supabase.from = () => ({ select: () => ({ order: async () => ({ data: rows, error: null }) }) }); };
  try {
    voiPhong([{ id: 'a', fetched_at: '2026-11-01T03:30:00Z' }, { id: 'b', fetched_at: '2026-11-01T03:00:00Z' }]);
    assert.equal((await new PhongRepository().docDanhSachPhong()).thoiDiemTai, '2026-11-01T03:00:00Z');
    voiPhong([{ id: 'a', fetched_at: '2026-11-01T03:30:00Z' }, { id: 'b', fetched_at: null }]);
    assert.equal((await new PhongRepository().docDanhSachPhong()).thoiDiemTai, null);
    voiPhong([]);
    assert.deepEqual(await new PhongRepository().docDanhSachPhong(), { duLieu: [], thoiDiemTai: null });
  } finally {
    supabase.from = goc;
  }
});

for (const phut of [0, 59, 60]) {
  test(`TD07_use_case_du_lieu_${phut}_phut_cho_xac_nhan_va_tra_tinh_trang`, async () => {
    const { app, daLuu } = taoApp([phong('p1', phutTruoc(phut))]);
    assert.deepEqual(await app.kiemTraDuLieuPhong(['p1'], HIEN_TAI), { thoiDiemTai: phutTruoc(phut), tuoiMs: phut * 60_000, conDungDuoc: true });
    const kq = await app.datPhong(yeuCau());
    assert.equal(daLuu.length, 1);
    assert.equal(kq.id, 'td07');
  });
}

test('TD07_use_case_combo_tra_tuoi_cua_phong_cu_nhat', async () => {
  const { app } = taoApp([phong('p1', phutTruoc(5)), phong('p2', phutTruoc(40))]);
  assert.equal((await app.kiemTraDuLieuPhong(['p1', 'p2'], HIEN_TAI)).tuoiMs, 40 * 60_000);
  await app.datPhong(yeuCau({ roomId: undefined, roomIds: ['p1', 'p2'], guestsCount: 3 }));
});

for (const [ten, phongs, roomIds] of [
  ['mot_phong_qua_1_gio', [phong('p1', phutTruoc(61))], ['p1']],
  ['mot_phong_trong_combo_qua_1_gio', [phong('p1', phutTruoc(5)), phong('p2', phutTruoc(60.001))], ['p1', 'p2']],
]) {
  test(`TD07_use_case_${ten}_tu_choi_va_khong_goi_luu`, async () => {
    const { app, daLuu } = taoApp(phongs);
    assert.equal((await app.kiemTraDuLieuPhong(roomIds, HIEN_TAI)).conDungDuoc, false);
    await assert.rejects(app.datPhong(yeuCau({ roomId: undefined, roomIds, guestsCount: 2 })), /đã cũ hơn 1 giờ/);
    assert.equal(daLuu.length, 0);
  });
}

test('TD07_use_case_ban_sao_trong_tim_phong_bao_loi_khong_tra_mang_rong', async () => {
  const { app } = taoApp([]);
  await assert.rejects(app.timKiemPhongTrong({ ngayNhan: '2026-11-10', ngayTra: '2026-11-12', soKhach: 2, homNay: '2026-11-01' }),
    /Không tải được dữ liệu phòng/);
});

test('TD07_use_case_ban_sao_cu_van_cho_tim_phong_xem', async () => {
  const { app } = taoApp([phong('p1', phutTruoc(180))]);
  const kq = await app.timKiemPhongTrong({ ngayNhan: '2026-11-10', ngayTra: '2026-11-12', soKhach: 2, homNay: '2026-11-01', hienTai: HIEN_TAI });
  assert.deepEqual(kq.map((p) => p.id), ['p1']);
});

for (const [ten, phongs] of [
  ['ban_sao_trong', []],
  ['phong_chua_co_fetched_at', [phong('p1', null)]],
]) {
  test(`TD07_use_case_dat_phong_${ten}_bao_khong_tai_duoc_va_khong_goi_luu`, async () => {
    const { app, daLuu } = taoApp(phongs);
    await assert.rejects(app.kiemTraDuLieuPhong(['p1'], HIEN_TAI), /Không tải được dữ liệu phòng/);
    await assert.rejects(app.datPhong(yeuCau()), /Không tải được dữ liệu phòng/);
    assert.equal(daLuu.length, 0);
  });
}

test('TD07_use_case_ma_phong_sai_khi_ban_sao_co_du_lieu_van_bao_khong_tim_thay', async () => {
  const { app, daLuu } = taoApp([phong('p1', phutTruoc(1))]);
  await assert.rejects(app.datPhong(yeuCau({ roomId: 'KHONG-CO' })), /Không tìm thấy phòng/);
  assert.equal(daLuu.length, 0);
});
