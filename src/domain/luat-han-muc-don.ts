import { laDonDangMo, type TrangThaiDatPhong } from './chinh-sach-dat-phong';

/** TD-02: mỗi số điện thoại có tối đa ba đơn đang mở nếu không có lượt duyệt. */
export const GIOI_HAN_DON_MO = 3;

export interface DonTomTatHanMuc {
  readonly soDienThoai: string;
  readonly trangThai: TrangThaiDatPhong;
}

/** Chỉ tầng đọc/ghi được tạo giá trị này sau khi xác minh lượt duyệt chưa dùng. */
export interface LuotDuyetDaXacMinh {
  readonly soDienThoai: string;
  readonly lyDo: string;
  readonly maNguoiDuyet: string;
  readonly thoiDiemDuyet: Date;
}

export interface KetQuaKiemTraHanMuc {
  readonly soDonMo: number;
  readonly dauDuyet?: {
    readonly lyDo: string;
    readonly maNguoiDuyet: string;
    readonly thoiDiemDuyet: string;
  };
}

export function chuanHoaSoDienThoai(soDienThoai: string): string {
  const phone = String(soDienThoai ?? '').replace(/\s+/g, '');
  if (!/^0\d{9,10}$/.test(phone)) {
    throw new RangeError('Số điện thoại phải có 10–11 chữ số và bắt đầu bằng số 0');
  }
  return phone;
}

export function demDonMoTheoSoDienThoai(
  cacDon: readonly DonTomTatHanMuc[], soDienThoai: string,
): number {
  const phone = chuanHoaSoDienThoai(soDienThoai);
  return cacDon.filter((don) =>
    laDonDangMo(don.trangThai)
    && chuanHoaSoDienThoai(don.soDienThoai) === phone,
  ).length;
}

/** Lượt duyệt được tiêu trong cùng giao dịch tạo đơn ở CSDL, không tiêu tại domain. */
export function kiemTraTaoDonTheoHanMuc(
  soDienThoai: string,
  soDonMo: number,
  luotDuyet?: LuotDuyetDaXacMinh,
): KetQuaKiemTraHanMuc {
  const phone = chuanHoaSoDienThoai(soDienThoai);
  if (!Number.isSafeInteger(soDonMo) || soDonMo < 0) {
    throw new RangeError('Số đơn đang mở không hợp lệ');
  }
  if (soDonMo < GIOI_HAN_DON_MO) return { soDonMo };

  const lyDo = luotDuyet?.lyDo?.trim();
  const maNguoiDuyet = luotDuyet?.maNguoiDuyet?.trim();
  const thoiDiemDuyet = luotDuyet?.thoiDiemDuyet;
  let phoneDuocDuyet: string | null = null;
  try {
    if (luotDuyet) phoneDuocDuyet = chuanHoaSoDienThoai(luotDuyet.soDienThoai);
  } catch {
    // Lượt duyệt sai số điện thoại không cho phép vượt hạn mức.
  }
  if (phoneDuocDuyet !== phone || !lyDo || !maNguoiDuyet
    || !(thoiDiemDuyet instanceof Date) || !Number.isFinite(thoiDiemDuyet.getTime())) {
    throw new RangeError('Mỗi khách chỉ được có tối đa 3 đơn đang mở; cần lượt duyệt hợp lệ');
  }

  return {
    soDonMo,
    dauDuyet: {
      lyDo,
      maNguoiDuyet,
      thoiDiemDuyet: thoiDiemDuyet.toISOString(),
    },
  };
}
