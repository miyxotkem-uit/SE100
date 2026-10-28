import { Injectable } from '@nestjs/common';
import type { HieuLucDon } from './luat-dat-phong.service';

export type TrangThaiDonHuy =
  | 'cho_thanh_toan'
  | 'da_dat'
  | 'da_nhan_phong'
  | 'da_tra_phong'
  | 'da_huy';

export type TiLeHoanCoc = 100 | 50 | 0;
export type TrangThaiTaiKhoanHoan = 'chuaNhan' | 'daNhan';

export interface YeuCauHuyPhong {
  readonly maDon: string;
  readonly trangThaiHienTai: TrangThaiDonHuy;
  readonly ngayNhan: string;
  readonly ngayTra: string;
  readonly tienCocDaTra: number;
  readonly thoiDiemHuy: Date;
}

export interface KetQuaHuyPhong {
  readonly maDon: string;
  readonly trangThai: 'da_huy';
  readonly hieuLuc: HieuLucDon;
  readonly tiLeHoan: TiLeHoanCoc;
  readonly tienHoan: number;
  readonly tienKhauTru: number;
  readonly canTaiKhoanHoan: boolean;
}

export interface ThongTinTaiKhoanHoan {
  readonly nganHang: string;
  readonly soTaiKhoan: string;
  readonly chuTaiKhoan: string;
}

export interface TaiKhoanHoanDaNhan {
  readonly trangThai: 'daNhan';
  readonly taiKhoan: ThongTinTaiKhoanHoan;
}

function laNgayISO(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const giaTri = new Date(`${ngay}T00:00:00.000Z`);
  return !Number.isNaN(giaTri.getTime()) && giaTri.toISOString().slice(0, 10) === ngay;
}

function laThoiDiemHopLe(thoiDiem: Date): boolean {
  return thoiDiem instanceof Date && Number.isFinite(thoiDiem.getTime());
}

// Giờ chính sách là giờ Việt Nam (UTC+07:00), không phải giờ UTC.
function gioVietNam(ngay: string, gio: string): number {
  return Date.parse(`${ngay}T${gio}:00+07:00`);
}

@Injectable()
export class LuatHuyPhongService {
  // Khách chỉ được hủy khi đơn còn ở trước giờ trả phòng tiêu chuẩn 12:00.
  kiemTraDuocPhepHuy(
    trangThai: TrangThaiDonHuy,
    thoiDiemHuy: Date,
    ngayTra: string,
  ): boolean {
    return (trangThai === 'cho_thanh_toan' || trangThai === 'da_dat')
      && laNgayISO(ngayTra)
      && laThoiDiemHopLe(thoiDiemHuy)
      && thoiDiemHuy.getTime() < gioVietNam(ngayTra, '12:00');
  }

  // BR-01: tính đến 14:00 ngày nhận phòng theo giờ Việt Nam.
  tinhTiLeHoanCoc(ngayNhan: string, thoiDiemHuy: Date): TiLeHoanCoc {
    if (!laNgayISO(ngayNhan) || !laThoiDiemHopLe(thoiDiemHuy)) {
      throw new RangeError('Ngày nhận phòng hoặc thời điểm hủy không hợp lệ');
    }

    const soGioConLai = (gioVietNam(ngayNhan, '14:00') - thoiDiemHuy.getTime()) / 3_600_000;
    if (soGioConLai >= 72) return 100;
    if (soGioConLai >= 24) return 50;
    return 0;
  }

  // Mức hoàn áp dụng trên toàn bộ số tiền cọc đã trả, kể cả lựa chọn trả 100%.
  tinhTienHoan(
    tienCocDaTra: number,
    tiLeHoan: TiLeHoanCoc,
  ): { readonly tienHoan: number; readonly tienKhauTru: number } {
    if (!Number.isSafeInteger(tienCocDaTra) || tienCocDaTra < 0
      || (tiLeHoan !== 0 && tiLeHoan !== 50 && tiLeHoan !== 100)) {
      throw new RangeError('Tiền cọc hoặc tỷ lệ hoàn không hợp lệ');
    }

    const tienHoan = Math.round(tienCocDaTra * (tiLeHoan / 100));
    const tienKhauTru = tienCocDaTra - tienHoan;
    if (!Number.isSafeInteger(tienHoan) || !Number.isSafeInteger(tienKhauTru)) {
      throw new RangeError('Số tiền hoàn vượt giới hạn tính toán');
    }
    return { tienHoan, tienKhauTru };
  }

  // Kết quả này cần được lưu cùng việc bỏ hiệu lực chiếm phòng trong một giao dịch.
  huyDon(yeuCau: YeuCauHuyPhong): KetQuaHuyPhong {
    if (!yeuCau.maDon.trim() || !laNgayISO(yeuCau.ngayNhan)
      || !laNgayISO(yeuCau.ngayTra) || yeuCau.ngayTra <= yeuCau.ngayNhan) {
      throw new RangeError('Thông tin đơn đặt phòng không hợp lệ');
    }
    if (!this.kiemTraDuocPhepHuy(
      yeuCau.trangThaiHienTai, yeuCau.thoiDiemHuy, yeuCau.ngayTra,
    )) {
      throw new RangeError('Đơn không còn đủ điều kiện hủy');
    }
    if (yeuCau.trangThaiHienTai === 'cho_thanh_toan' && yeuCau.tienCocDaTra !== 0) {
      throw new RangeError('Đơn chờ thanh toán không được có tiền cọc đã trả');
    }
    if (yeuCau.trangThaiHienTai === 'da_dat' && yeuCau.tienCocDaTra <= 0) {
      throw new RangeError('Đơn đã đặt phải có tiền cọc đã trả');
    }

    const tiLeHoan: TiLeHoanCoc = yeuCau.trangThaiHienTai === 'cho_thanh_toan'
      ? 0
      : this.tinhTiLeHoanCoc(yeuCau.ngayNhan, yeuCau.thoiDiemHuy);
    const { tienHoan, tienKhauTru } = this.tinhTienHoan(yeuCau.tienCocDaTra, tiLeHoan);
    return {
      maDon: yeuCau.maDon,
      trangThai: 'da_huy',
      hieuLuc: { loai: 'khac' },
      tiLeHoan,
      tienHoan,
      tienKhauTru,
      canTaiKhoanHoan: tienHoan > 0,
    };
  }

  kiemTraTaiKhoanHoan(taiKhoan: ThongTinTaiKhoanHoan): boolean {
    return taiKhoan.nganHang.trim().length > 0
      && /^[0-9]{6,20}$/.test(taiKhoan.soTaiKhoan)
      && taiKhoan.chuTaiKhoan.trim().length > 0;
  }

  // Tài khoản chỉ được tiếp nhận lần đầu khi thực sự có tiền phải hoàn.
  tiepNhanTaiKhoanHoan(
    trangThaiTaiKhoan: TrangThaiTaiKhoanHoan,
    taiKhoan: ThongTinTaiKhoanHoan,
    tienHoan: number,
  ): TaiKhoanHoanDaNhan {
    if (trangThaiTaiKhoan !== 'chuaNhan'
      || !Number.isSafeInteger(tienHoan) || tienHoan <= 0
      || !this.kiemTraTaiKhoanHoan(taiKhoan)) {
      throw new RangeError('Không thể tiếp nhận tài khoản hoàn tiền');
    }
    return {
      trangThai: 'daNhan',
      taiKhoan: {
        nganHang: taiKhoan.nganHang.trim(),
        soTaiKhoan: taiKhoan.soTaiKhoan,
        chuTaiKhoan: taiKhoan.chuTaiKhoan.trim().toLocaleUpperCase('vi-VN'),
      },
    };
  }
}
