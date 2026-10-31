import { Injectable } from '@nestjs/common';
import { THOI_GIAN_GIU_MS } from './chinh-sach-dat-phong';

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

export interface PhongDat {
  readonly maPhong: string;
  readonly sucChuaToiDa: number;
  readonly is_active?: boolean;
}

export interface PhongTinhGia extends PhongDat {
  readonly sucChuaTieuChuan: number;
  readonly giaMoiDem: number;
  readonly soKhach: number;
  readonly soNguoiLon: number;
}

export interface LuotGiuPhong {
  readonly maPhong: readonly string[];
  readonly ngayNhan: string;
  readonly ngayTra: string;
  readonly batDauGiu: Date;
  readonly hetHanLuc: Date;
}

export interface BangGiaDatPhong {
  readonly soDem: number;
  readonly tienPhong: number;
  readonly phuThuNguoiLon: number;
  readonly tongTien: number;
  readonly tyLeThanhToan: 30 | 100;
  readonly thanhToanNgay: number;
  readonly conLai: number;
}

const MUOI_LAM_PHUT = THOI_GIAN_GIU_MS;
const PHU_THU_NGUOI_LON_MOI_DEM = 100_000;

function laNgayISO(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;

  const giaTri = new Date(`${ngay}T00:00:00.000Z`);
  return !Number.isNaN(giaTri.getTime()) && giaTri.toISOString().slice(0, 10) === ngay;
}

function laKhoangNgayHopLe(ngayNhan: string, ngayTra: string): boolean {
  return laNgayISO(ngayNhan) && laNgayISO(ngayTra) && ngayTra > ngayNhan;
}

function laSoNguyenKhongAm(giaTri: number): boolean {
  return Number.isSafeInteger(giaTri) && giaTri >= 0;
}

function maPhongKhongLap(cacPhong: readonly PhongDat[]): boolean {
  return new Set(cacPhong.map((phong) => phong.maPhong)).size === cacPhong.length
    && cacPhong.every((phong) => phong.maPhong.trim().length > 0);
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

  // UC-01: mỗi phòng trong tổ hợp phải dùng được và không được chọn lặp.
  kiemTraToHopPhong(cacPhong: readonly PhongDat[], soKhach: number, soPhong: number): boolean {
    return Number.isSafeInteger(soKhach)
      && Number.isSafeInteger(soPhong)
      && soPhong > 0
      && soKhach >= soPhong
      && cacPhong.length === soPhong
      && maPhongKhongLap(cacPhong)
      && cacPhong.every((phong) => phong.is_active !== false
        && Number.isSafeInteger(phong.sucChuaToiDa) && phong.sucChuaToiDa > 0)
      && cacPhong.reduce((tong, phong) => tong + phong.sucChuaToiDa, 0) >= soKhach;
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

  // UC-01: trả các phòng trống để khách chọn riêng lẻ hoặc ghép thành tổ hợp.
  timPhongTrong(
    cacPhong: readonly PhongDat[],
    ngayNhan: string,
    ngayTra: string,
    homNay: string,
    cacDon: readonly DonHienCo[],
    hienTai: Date,
  ): PhongDat[] {
    if (!this.kiemTraNgay(ngayNhan, ngayTra, homNay) || !Number.isFinite(hienTai.getTime())) {
      throw new RangeError('Ngày tìm phòng không hợp lệ');
    }
    if (!maPhongKhongLap(cacPhong)) {
      throw new RangeError('Danh sách phòng có mã trùng hoặc rỗng');
    }

    return cacPhong.filter((phong) => phong.is_active !== false
      && Number.isSafeInteger(phong.sucChuaToiDa)
      && phong.sucChuaToiDa > 0
      && !this.coTrungLich(phong.maPhong, ngayNhan, ngayTra, cacDon, hienTai));
  }

  // UC-02: chỉ gọi khi khách bấm xác nhận; phải kiểm tra lại lịch ngay lúc đó.
  // Bên lưu trữ cần chạy bước kiểm tra và ghi đơn trong cùng transaction/khóa phòng.
  xacNhanGiuPhong(
    cacPhongChon: readonly PhongDat[],
    soKhach: number,
    soPhong: number,
    ngayNhan: string,
    ngayTra: string,
    homNay: string,
    cacDon: readonly DonHienCo[],
    hienTai: Date,
  ): LuotGiuPhong {
    if (!this.kiemTraNgay(ngayNhan, ngayTra, homNay)
      || !this.kiemTraToHopPhong(cacPhongChon, soKhach, soPhong)
      || !Number.isFinite(hienTai.getTime())) {
      throw new RangeError('Yêu cầu giữ phòng không hợp lệ');
    }
    if (cacPhongChon.some((phong) => this.coTrungLich(
      phong.maPhong, ngayNhan, ngayTra, cacDon, hienTai,
    ))) {
      throw new RangeError('Có phòng đã được giữ hoặc đặt trong khoảng ngày này');
    }

    return {
      maPhong: cacPhongChon.map((phong) => phong.maPhong),
      ngayNhan,
      ngayTra,
      batDauGiu: new Date(hienTai.getTime()),
      hetHanLuc: new Date(hienTai.getTime() + MUOI_LAM_PHUT),
    };
  }

  // BR-03: phụ thu 100.000đ cho mỗi người lớn vượt chuẩn, mỗi đêm.
  // Số khách được phân bổ theo phòng; trẻ em chỉ tính vào sức chứa tối đa.
  tinhGiaDatPhong(
    cacPhong: readonly PhongTinhGia[],
    ngayNhan: string,
    ngayTra: string,
    tyLeThanhToan: 30 | 100,
  ): BangGiaDatPhong {
    if (!laKhoangNgayHopLe(ngayNhan, ngayTra) || ![30, 100].includes(tyLeThanhToan)) {
      throw new RangeError('Ngày đặt phòng hoặc tỷ lệ thanh toán không hợp lệ');
    }
    if (cacPhong.length === 0 || !maPhongKhongLap(cacPhong) || !cacPhong.every((phong) =>
      laSoNguyenKhongAm(phong.giaMoiDem)
      && Number.isSafeInteger(phong.sucChuaTieuChuan)
      && phong.sucChuaTieuChuan > 0
      && Number.isSafeInteger(phong.sucChuaToiDa)
      && phong.sucChuaToiDa >= phong.sucChuaTieuChuan
      && this.kiemTraSucChua(phong.soKhach, phong.sucChuaToiDa)
      && laSoNguyenKhongAm(phong.soNguoiLon)
      && phong.soNguoiLon <= phong.soKhach)) {
      throw new RangeError('Thông tin phòng hoặc phân bổ khách không hợp lệ');
    }

    const soDem = (Date.parse(`${ngayTra}T00:00:00.000Z`)
      - Date.parse(`${ngayNhan}T00:00:00.000Z`)) / 86_400_000;
    const tienPhong = cacPhong.reduce((tong, phong) => tong + phong.giaMoiDem * soDem, 0);
    const phuThuNguoiLon = cacPhong.reduce((tong, phong) =>
      tong + Math.max(0, phong.soNguoiLon - phong.sucChuaTieuChuan)
        * PHU_THU_NGUOI_LON_MOI_DEM * soDem, 0);
    const tongTien = tienPhong + phuThuNguoiLon;
    const thanhToanNgay = Math.round(tongTien * tyLeThanhToan / 100);
    if (![tienPhong, phuThuNguoiLon, tongTien, thanhToanNgay].every(Number.isSafeInteger)) {
      throw new RangeError('Số tiền vượt giới hạn tính toán');
    }

    return {
      soDem,
      tienPhong,
      phuThuNguoiLon,
      tongTien,
      tyLeThanhToan,
      thanhToanNgay,
      conLai: tongTien - thanhToanNgay,
    };
  }
}
