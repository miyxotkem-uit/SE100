/** TD-02: mỗi số điện thoại có tối đa ba đơn đang mở nếu không có lượt duyệt. */
export const GIOI_HAN_DON_MO = 3;

export interface KetQuaKiemTraHanMuc {
  readonly soDonMo: number;
  readonly adminOverrideCode?: string;
}

export function chuanHoaSoDienThoai(soDienThoai: string): string {
  const phone = String(soDienThoai ?? '').replace(/\s+/g, '');
  if (!/^0\d{9,10}$/.test(phone)) {
    throw new RangeError('Số điện thoại phải có 10–11 chữ số và bắt đầu bằng số 0');
  }
  return phone;
}

/** Chỉ kiểm sớm; CSDL xác minh và tiêu mã trong cùng giao dịch tạo đơn. */
export function kiemTraTaoDonTheoHanMuc(
  soDienThoai: string,
  soDonMo: number,
  adminOverrideCode?: string,
): KetQuaKiemTraHanMuc {
  chuanHoaSoDienThoai(soDienThoai);
  if (!Number.isSafeInteger(soDonMo) || soDonMo < 0) {
    throw new RangeError('Số đơn đang mở không hợp lệ');
  }
  if (soDonMo < GIOI_HAN_DON_MO) return { soDonMo };

  const code = typeof adminOverrideCode === 'string' ? adminOverrideCode.trim() : '';
  if (!code) {
    throw new RangeError('Mỗi khách chỉ được có tối đa 3 đơn đang mở; cần lượt duyệt hợp lệ');
  }
  return { soDonMo, adminOverrideCode: code };
}
