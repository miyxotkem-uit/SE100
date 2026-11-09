import type { TrangThaiDatPhong } from './chinh-sach-dat-phong';

export type MaLoiDanhGia =
  | 'BOOKING_NOT_COMPLETED'
  | 'REVIEW_ALREADY_SUBMITTED'
  | 'VALIDATION_ERROR';

export class LoiDanhGia extends RangeError {
  readonly code: MaLoiDanhGia;

  constructor(code: MaLoiDanhGia, message: string) {
    super(message);
    this.name = 'LoiDanhGia';
    this.code = code;
  }
}

export interface YeuCauDanhGia {
  readonly rating: number;
  readonly comment: string;
}

export interface DanhGiaHopLe {
  readonly rating: number;
  readonly comment: string;
}

export interface ThongKeDanhGia {
  readonly count: number;
  readonly average: number | null;
  readonly distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export class LuatDanhGiaService {
  kiemTraDuocPhepDanhGia(trangThai: TrangThaiDatPhong, daCoDanhGia: boolean): true {
    if (trangThai !== 'da_tra_phong') {
      throw new LoiDanhGia('BOOKING_NOT_COMPLETED', 'Chỉ được đánh giá sau khi đơn hoàn thành');
    }
    if (daCoDanhGia !== false) {
      throw new LoiDanhGia('REVIEW_ALREADY_SUBMITTED', 'Đơn đã có đánh giá');
    }
    return true;
  }

  kiemTraHopLeYeuCau(yeuCau: YeuCauDanhGia): DanhGiaHopLe {
    if (!yeuCau || !Number.isInteger(yeuCau.rating) || yeuCau.rating < 1 || yeuCau.rating > 5) {
      throw new LoiDanhGia('VALIDATION_ERROR', 'Số sao phải là số nguyên từ 1 đến 5');
    }
    if (typeof yeuCau.comment !== 'string' || !yeuCau.comment.trim()) {
      throw new LoiDanhGia('VALIDATION_ERROR', 'Cần nhập nội dung nhận xét');
    }
    return { rating: yeuCau.rating, comment: yeuCau.comment.trim() };
  }

  tinhThongKeDanhGia(danhSachDanhGia: readonly { readonly rating: number }[]): ThongKeDanhGia {
    const distribution: ThongKeDanhGia['distribution'] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let tongDiem = 0;
    for (const danhGia of danhSachDanhGia) {
      const rating = danhGia?.rating;
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new LoiDanhGia('VALIDATION_ERROR', 'Số sao phải là số nguyên từ 1 đến 5');
      }
      distribution[rating as 1 | 2 | 3 | 4 | 5] += 1;
      tongDiem += rating;
    }
    const count = danhSachDanhGia.length;
    return { count, average: count ? Math.round((tongDiem / count) * 10) / 10 : null, distribution };
  }
}
