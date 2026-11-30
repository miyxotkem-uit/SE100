type LoiHoanTac =
  | 'INVALID_WINDOW'
  | 'FORBIDDEN'
  | 'REASON_REQUIRED'
  | 'INVALID_STATUS'
  | 'MISSING_COMPLETED_AT'
  | 'WINDOW_EXPIRED';

interface YeuCauHoanTac {
  completedAt: Date | null;
  actualCheckOut: Date | null;
  hienTai: Date;
  soNgay: number;
  trangThai: string;
  vaiTro: string | null;
  lyDo: string | null | undefined;
}

const MILI_GIAY_MOI_NGAY = 24 * 60 * 60 * 1000;

export function kiemTraHoanTac({
  completedAt, actualCheckOut, hienTai, soNgay, trangThai, vaiTro, lyDo,
}: YeuCauHoanTac): { ok: true } | { ok: false; code: LoiHoanTac } {
  if (vaiTro !== 'manager') return { ok: false, code: 'FORBIDDEN' };
  if (!lyDo?.trim()) return { ok: false, code: 'REASON_REQUIRED' };
  if (trangThai !== 'da_tra_phong') return { ok: false, code: 'INVALID_STATUS' };
  if (!Number.isInteger(soNgay) || soNgay < 1 || soNgay > 30) {
    return { ok: false, code: 'INVALID_WINDOW' };
  }

  const mocHoanTat = completedAt ?? actualCheckOut;
  if (!mocHoanTat || !Number.isFinite(mocHoanTat.getTime())) {
    return { ok: false, code: 'MISSING_COMPLETED_AT' };
  }

  const han = mocHoanTat.getTime() + soNgay * MILI_GIAY_MOI_NGAY;
  if (!(hienTai.getTime() < han)) return { ok: false, code: 'WINDOW_EXPIRED' };
  return { ok: true };
}
