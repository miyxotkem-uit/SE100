// Luật dùng chung cho domain, app và giao diện; mọi mốc đều theo UTC+07:00.
export type TrangThaiDatPhong = 'cho_thanh_toan' | 'cho_duyet_coc' | 'da_dat'
  | 'da_nhan_phong' | 'da_tra_phong' | 'da_hoan_tac' | 'da_huy' | 'no_show';
export type QuyenLoiTraDu = 'nhan_som' | 'tra_muon' | null;
export type TiLeHoan = 100 | 50 | 30 | 0;
export const THOI_GIAN_GIU_MS = 15 * 60 * 1000;
export const TRANG_THAI_DON_MO: readonly TrangThaiDatPhong[] = [
  'cho_thanh_toan', 'cho_duyet_coc', 'da_dat', 'da_nhan_phong',
];

// Chỉ xét trạng thái; hạn giữ 15 phút của cho_thanh_toan phải được xét riêng khi đếm.
export function laDonDangMo(trangThai: TrangThaiDatPhong): boolean {
  return TRANG_THAI_DON_MO.includes(trangThai);
}

export function donConChiemLich(trangThai: TrangThaiDatPhong, createdAt: string | undefined, now: number): boolean {
  return laDonDangMo(trangThai)
    && (trangThai !== 'cho_thanh_toan'
      || (createdAt !== undefined && now < Date.parse(createdAt) + THOI_GIAN_GIU_MS));
}

export const MO_TA_HOAN_COC = 'Tính theo 14:00 ngày nhận phòng (giờ Việt Nam): trên 72 giờ hoàn 100%; từ 24 đến 72 giờ hoàn 50%; dưới 24 giờ và trước 14:00 hoàn 30%. Từ 14:00 hoặc đã nhận phòng: không được hủy, không hoàn cọc.';

export function tienCocDaXacMinh(trangThai: string, tienCocDaLuu: number): number {
  return trangThai === 'cho_duyet_coc' ? 0 : tienCocDaLuu;
}

export function mocGio(ngay: string, gio: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)
    || !Number.isFinite(Date.parse(`${ngay}T00:00:00Z`))
    || new Date(`${ngay}T00:00:00Z`).toISOString().slice(0, 10) !== ngay) {
    throw new RangeError('Ngày không hợp lệ');
  }
  return Date.parse(`${ngay}T${gio}:00+07:00`);
}

export function tiLeHoanCoc(ngayNhan: string, hienTai: Date): TiLeHoan {
  if (!Number.isFinite(hienTai.getTime())) throw new RangeError('Thời điểm không hợp lệ');
  const soGio = (mocGio(ngayNhan, '14:00') - hienTai.getTime()) / 3_600_000;
  if (soGio > 72) return 100;
  if (soGio >= 24) return 50;
  return soGio > 0 ? 30 : 0;
}

export function duocPhepHuy(trangThai: string, ngayNhan: string, hienTai: Date): boolean {
  return ['cho_thanh_toan', 'cho_duyet_coc', 'da_dat'].includes(trangThai)
    && Number.isFinite(hienTai.getTime())
    && hienTai.getTime() < mocGio(ngayNhan, '14:00');
}

export function kiemTraQuyenLoi(tyLeThanhToan: number, quyenLoi: QuyenLoiTraDu): void {
  if (![30, 100].includes(tyLeThanhToan)
    || ![null, 'nhan_som', 'tra_muon'].includes(quyenLoi)
    || (tyLeThanhToan === 30 && quyenLoi !== null)) {
    throw new RangeError('Chỉ khách trả đủ 100% được chọn một quyền lợi');
  }
}

export interface TienTraTruoc {
  readonly tongTienDon: number;
  readonly tienCocDaTra: number;
}

function daTraDu(tyLeThanhToan: unknown, tien: TienTraTruoc): boolean {
  return tyLeThanhToan === 100
    && Number.isSafeInteger(tien.tongTienDon)
    && tien.tongTienDon > 0
    && tien.tienCocDaTra === tien.tongTienDon;
}

export function gioNhanPhong(tyLeThanhToan: unknown, quyenLoi: unknown, tien: TienTraTruoc): string {
  return quyenLoi === 'nhan_som' && daTraDu(tyLeThanhToan, tien) ? '13:00' : '14:00';
}

export function gioTraPhong(tyLeThanhToan: unknown, quyenLoi: unknown, tien?: TienTraTruoc): string {
  // Khi chưa duyệt biên nhận, mốc giữ lịch theo tỷ lệ đã khai.
  const traDu = tien ? daTraDu(tyLeThanhToan, tien) : tyLeThanhToan === 100;
  return quyenLoi === 'tra_muon' && traDu ? '13:00' : '12:00';
}

export interface DonTheoDoi {
  status: TrangThaiDatPhong;
  checkIn: string;
  checkOut: string;
  createdAt: string;
  depositPercent: 30 | 100;
  benefit: QuyenLoiTraDu;
  tienTraTruoc?: TienTraTruoc;
}

// Trả về trạng thái kế tiếp cho tác vụ nền; không giả tạo check-in thực tế.
export function trangThaiQuaHan(don: DonTheoDoi, hienTai: Date): TrangThaiDatPhong {
  const bayGio = hienTai.getTime();
  if (!Number.isFinite(bayGio)) throw new RangeError('Thời điểm không hợp lệ');
  if (don.status === 'cho_thanh_toan') {
    const batDau = Date.parse(don.createdAt);
    if (!Number.isFinite(batDau)) throw new RangeError('Thời điểm giữ phòng không hợp lệ');
    if (bayGio >= batDau + THOI_GIAN_GIU_MS) return 'da_huy';
    return don.status;
  }
  if (!['da_dat', 'cho_duyet_coc'].includes(don.status)) return don.status;
  kiemTraQuyenLoi(don.depositPercent, don.benefit);
  if (don.depositPercent === 30
    && bayGio > mocGio(don.checkIn, '18:00')) return 'no_show';
  if (don.depositPercent === 100
    && bayGio >= mocGio(don.checkOut, gioTraPhong(don.depositPercent, don.benefit,
      don.status === 'da_dat' ? don.tienTraTruoc : undefined))) {
    return 'da_tra_phong';
  }
  return don.status;
}
