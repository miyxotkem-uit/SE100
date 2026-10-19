import { Injectable } from '@nestjs/common';

// Bên gọi ánh xạ trạng thái đơn sang loại kiểm tra này.
// "khac" gom các đơn không còn chiếm phòng.
export type HieuLucDon =
  | { readonly loai: 'daDat' }
  | { readonly loai: 'choThanhToan'; readonly batDauGiu: Date }
  | { readonly loai: 'khac' };

export interface DonHienCo {
  readonly maPhong: string;
  readonly ngayNhan: string;
  readonly ngayTra: string;
  readonly hieuLuc: HieuLucDon;
}

const MUOI_LAM_PHUT = 15 * 60 * 1000;

function laNgayISO(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;

  const giaTri = new Date(`${ngay}T00:00:00.000Z`);
  return !Number.isNaN(giaTri.getTime()) && giaTri.toISOString().slice(0, 10) === ngay;
}

function laKhoangNgayHopLe(ngayNhan: string, ngayTra: string): boolean {
  return laNgayISO(ngayNhan) && laNgayISO(ngayTra) && ngayTra > ngayNhan;
}

@Injectable()
export class LuatDatPhongService {
  // UC-01, FR-01: hôm nay được phép nhận phòng; ngày trả phải sau ngày nhận.
  kiemTraNgay(ngayNhan: string, ngayTra: string, homNay: string): boolean {
    return laNgayISO(homNay) && laKhoangNgayHopLe(ngayNhan, ngayTra) && ngayNhan >= homNay;
  }

  // UC-01, BR-03: không nhận số khách vượt sức chứa phòng.
  kiemTraSucChua(soKhach: number, sucChuaToiDa: number): boolean {
    return Number.isInteger(soKhach)
      && Number.isInteger(sucChuaToiDa)
      && soKhach > 0
      && sucChuaToiDa > 0
      && soKhach <= sucChuaToiDa;
  }

  // UC-02, UC-03, BR-02: tại đúng mốc 15 phút, lượt giữ đã hết hạn.
  conTrongHanGiuPhong(batDauGiu: Date, hienTai: Date): boolean {
    const batDau = batDauGiu.getTime();
    const bayGio = hienTai.getTime();

    return Number.isFinite(batDau)
      && Number.isFinite(bayGio)
      && bayGio >= batDau
      && bayGio < batDau + MUOI_LAM_PHUT;
  }

  // UC-02, BR-04: ngày trả là mốc kết thúc nên hai khoảng chạm nhau không trùng.
  coTrungLich(
    maPhong: string,
    ngayNhan: string,
    ngayTra: string,
    cacDon: readonly DonHienCo[],
    hienTai: Date,
  ): boolean {
    if (!laKhoangNgayHopLe(ngayNhan, ngayTra)) {
      throw new RangeError('Khoảng ngày đặt phòng không hợp lệ');
    }

    for (const don of cacDon) {
      if (don.maPhong !== maPhong) continue;
      if (!laKhoangNgayHopLe(don.ngayNhan, don.ngayTra)) {
        throw new RangeError('Khoảng ngày của đơn hiện có không hợp lệ');
      }

      const conHieuLuc = don.hieuLuc.loai === 'daDat'
        || (don.hieuLuc.loai === 'choThanhToan'
          && this.conTrongHanGiuPhong(don.hieuLuc.batDauGiu, hienTai));

      if (conHieuLuc && ngayNhan < don.ngayTra && don.ngayNhan < ngayTra) {
        return true;
      }
    }

    return false;
  }
}
