import { gioTraPhong, kiemTraQuyenLoi, mocGio } from './chinh-sach-dat-phong';
import type { QuyenLoiTraDu } from './chinh-sach-dat-phong';
import type { HieuLucDon } from './luat-dat-phong.service';

export type TrangThaiLuuTru =
  | 'cho_thanh_toan'
  | 'da_dat'
  | 'da_nhan_phong'
  | 'da_tra_phong'
  | 'da_huy';

export type TiLePhuThu = 30 | 50;
export type VaiTroNhanVien = 'staff' | 'manager';

export interface TepCCCD {
  readonly tenTep?: string;
  readonly duongDan?: string;
  readonly dinhDang: string;
  readonly kichThuocBytes: number;
}

export interface SuKienTrangThai {
  readonly tu: TrangThaiLuuTru;
  readonly sang: TrangThaiLuuTru;
  readonly thoiDiem: Date;
}

export interface ThongTinCheckIn {
  readonly maDon: string;
  readonly trangThaiHienTai: TrangThaiLuuTru;
  readonly ngayNhan: string;
  readonly thoiDiemCheckIn: Date;
  readonly tepCCCD: TepCCCD;
  readonly giaMoiDem: number;
  readonly tyLeThanhToan?: 30 | 100 | null;
  readonly quyenLoi?: QuyenLoiTraDu;
  readonly tiLePhuThuSom?: TiLePhuThu;
}

export interface KetQuaCheckIn {
  readonly trangThaiMoi: 'da_nhan_phong';
  readonly phuThuCheckInSom: number;
  readonly duocPhepNhan: true;
  readonly suKien: SuKienTrangThai;
}

export interface ThongTinCheckOut {
  readonly maDon: string;
  readonly trangThaiHienTai: TrangThaiLuuTru;
  readonly ngayTra: string;
  readonly thoiDiemCheckOut: Date;
  readonly giaMoiDem: number;
  readonly tyLeThanhToan?: 30 | 100 | null;
  readonly quyenLoi?: QuyenLoiTraDu;
  readonly tongTienDon: number;
  readonly tienCocDaTra: number;
  readonly phuThuCheckInSom?: number;
  readonly phuThuPhatSinh?: number;
  readonly tiLePhuThuTre?: TiLePhuThu;
  readonly soTienThuThem: number;
}

export interface KetQuaCheckOut {
  readonly trangThaiMoi: 'da_tra_phong';
  readonly phuThuCheckOutTre: number;
  readonly tongTienCuoiCung: number;
  readonly tienConPhaiThu: number;
  readonly canDonDep: true;
  readonly suKien: SuKienTrangThai;
}

export interface KetQuaDuyetChuyenKhoan {
  readonly trangThaiMoi: 'da_dat' | 'da_huy';
  readonly hieuLuc: HieuLucDon;
  readonly suKien: SuKienTrangThai;
}

export interface DonTheoCa {
  readonly maPhong: string;
  readonly ngayNhan: string;
  readonly ngayTra: string;
  readonly trangThai: TrangThaiLuuTru;
  readonly batDauGiu?: Date;
  readonly phuongThucThanhToan?: 'vnpay' | 'chuyen_khoan';
  readonly receiptUrl?: string;
}

const HAN_GIU_MS = 15 * 60 * 1000;
const GIOI_HAN_TEP_BYTES = 10 * 1024 * 1024;
const DINH_DANG_CCCD = new Set(['image/jpeg', 'image/png', 'image/webp']);

function laNgayISO(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const giaTri = new Date(`${ngay}T00:00:00.000Z`);
  return Number.isFinite(giaTri.getTime()) && giaTri.toISOString().slice(0, 10) === ngay;
}

function laThoiDiemHopLe(thoiDiem: Date): boolean {
  return thoiDiem instanceof Date && Number.isFinite(thoiDiem.getTime());
}

function laTienHopLe(soTien: number): boolean {
  return Number.isSafeInteger(soTien) && soTien >= 0;
}

function tienPhuThu(giaMoiDem: number, tiLe?: TiLePhuThu): number {
  if (tiLe !== 30 && tiLe !== 50) {
    throw new RangeError('Cần chọn tỷ lệ phụ thu 30% hoặc 50%');
  }
  const ketQua = Math.round(giaMoiDem * tiLe / 100);
  if (!laTienHopLe(ketQua)) throw new RangeError('Tiền phụ thu vượt giới hạn tính toán');
  return ketQua;
}

export class LuatNhanVienService {
  kiemTraChuyenTrangThai(hienTai: TrangThaiLuuTru, mucTieu: TrangThaiLuuTru): boolean {
    switch (hienTai) {
      case 'cho_thanh_toan': return mucTieu === 'da_dat' || mucTieu === 'da_huy';
      case 'da_dat': return mucTieu === 'da_nhan_phong' || mucTieu === 'da_huy';
      case 'da_nhan_phong': return mucTieu === 'da_tra_phong';
      default: return false;
    }
  }

  // Chỉ kiểm định dạng; tầng xác thực vẫn phải kiểm mật khẩu và danh tính.
  kiemTraTaiKhoanNhanVien(email: string, vaiTro: VaiTroNhanVien, tenMienCongViec: string): boolean {
    const emailChuan = email.trim().toLowerCase();
    const mienChuan = tenMienCongViec.trim().toLowerCase().replace(/^@/, '');
    return (vaiTro === 'staff' || vaiTro === 'manager')
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailChuan)
      && mienChuan.length > 0
      && emailChuan.endsWith(`@${mienChuan}`);
  }

  kiemTraTepCCCD(tep: TepCCCD): boolean {
    return Boolean(tep && ((tep.tenTep?.trim().length ?? 0) > 0
      || (tep.duongDan?.trim().length ?? 0) > 0)
      && DINH_DANG_CCCD.has(tep.dinhDang)
      && Number.isSafeInteger(tep.kichThuocBytes)
      && tep.kichThuocBytes > 0
      && tep.kichThuocBytes <= GIOI_HAN_TEP_BYTES);
  }

  tinhPhuThuCheckInSom(
    giaMoiDem: number, thoiDiemCheckIn: Date, ngayNhan: string, tiLe?: TiLePhuThu,
    tyLeThanhToan?: 30 | 100 | null, quyenLoi: QuyenLoiTraDu = null,
  ): number {
    if (!laTienHopLe(giaMoiDem) || !laNgayISO(ngayNhan)) {
      throw new RangeError('Giá phòng hoặc ngày nhận không hợp lệ');
    }
    if (!laThoiDiemHopLe(thoiDiemCheckIn)) throw new RangeError('Thời điểm không hợp lệ');
    if (tyLeThanhToan != null) kiemTraQuyenLoi(tyLeThanhToan, quyenLoi);
    const thucTe = thoiDiemCheckIn.getTime();
    if (thucTe < mocGio(ngayNhan, '00:00')) throw new RangeError('Chưa đến ngày nhận phòng');
    const gioMienPhuThu = tyLeThanhToan === 100 && quyenLoi === 'nhan_som' ? '13:00' : '14:00';
    return thucTe < mocGio(ngayNhan, gioMienPhuThu) ? tienPhuThu(giaMoiDem, tiLe) : 0;
  }

  tinhPhuThuCheckOutTre(
    giaMoiDem: number, thoiDiemCheckOut: Date, ngayTra: string, tiLe?: TiLePhuThu,
    tyLeThanhToan?: 30 | 100 | null, quyenLoi: QuyenLoiTraDu = null,
  ): number {
    if (!laTienHopLe(giaMoiDem) || !laNgayISO(ngayTra)) {
      throw new RangeError('Giá phòng hoặc ngày trả không hợp lệ');
    }
    if (!laThoiDiemHopLe(thoiDiemCheckOut)) throw new RangeError('Thời điểm không hợp lệ');
    const gioMienPhuThu = tyLeThanhToan == null ? '12:00' : gioTraPhong(tyLeThanhToan, quyenLoi);
    return thoiDiemCheckOut.getTime() > mocGio(ngayTra, gioMienPhuThu)
      ? tienPhuThu(giaMoiDem, tiLe) : 0;
  }

  xacNhanCheckIn(thongTin: ThongTinCheckIn): KetQuaCheckIn {
    if (!thongTin.maDon.trim() || !this.kiemTraChuyenTrangThai(thongTin.trangThaiHienTai, 'da_nhan_phong')) {
      throw new RangeError('Chỉ đơn đã đặt mới được check-in');
    }
    if (!this.kiemTraTepCCCD(thongTin.tepCCCD)) {
      throw new RangeError('Cần ảnh CCCD/Hộ chiếu hợp lệ để check-in');
    }
    const phuThuCheckInSom = this.tinhPhuThuCheckInSom(
      thongTin.giaMoiDem, thongTin.thoiDiemCheckIn, thongTin.ngayNhan, thongTin.tiLePhuThuSom,
      thongTin.tyLeThanhToan, thongTin.quyenLoi,
    );
    return {
      trangThaiMoi: 'da_nhan_phong',
      phuThuCheckInSom,
      duocPhepNhan: true,
      suKien: {
        tu: thongTin.trangThaiHienTai,
        sang: 'da_nhan_phong',
        thoiDiem: new Date(thongTin.thoiDiemCheckIn.getTime()),
      },
    };
  }

  tinhCongNoConLai(
    tongTienDon: number, tienCocDaTra: number,
    phuThuCheckInSom = 0, phuThuCheckOutTre = 0, phuThuPhatSinh = 0,
  ): { readonly tongTienCuoiCung: number; readonly tienConPhaiThu: number } {
    if (![tongTienDon, tienCocDaTra, phuThuCheckInSom, phuThuCheckOutTre, phuThuPhatSinh]
      .every(laTienHopLe) || tienCocDaTra > tongTienDon) {
      throw new RangeError('Các khoản thanh toán không hợp lệ');
    }
    const tongTienCuoiCung = tongTienDon + phuThuCheckInSom + phuThuCheckOutTre + phuThuPhatSinh;
    const tienConPhaiThu = tongTienCuoiCung - tienCocDaTra;
    if (!laTienHopLe(tongTienCuoiCung) || !laTienHopLe(tienConPhaiThu)) {
      throw new RangeError('Công nợ vượt giới hạn tính toán');
    }
    return { tongTienCuoiCung, tienConPhaiThu };
  }

  xacNhanCheckOut(thongTin: ThongTinCheckOut): KetQuaCheckOut {
    if (!thongTin.maDon.trim() || !this.kiemTraChuyenTrangThai(thongTin.trangThaiHienTai, 'da_tra_phong')) {
      throw new RangeError('Chỉ đơn đang lưu trú mới được check-out');
    }
    const phuThuCheckOutTre = this.tinhPhuThuCheckOutTre(
      thongTin.giaMoiDem, thongTin.thoiDiemCheckOut, thongTin.ngayTra, thongTin.tiLePhuThuTre,
      thongTin.tyLeThanhToan, thongTin.quyenLoi,
    );
    const { tongTienCuoiCung, tienConPhaiThu } = this.tinhCongNoConLai(
      thongTin.tongTienDon, thongTin.tienCocDaTra,
      thongTin.phuThuCheckInSom, phuThuCheckOutTre, thongTin.phuThuPhatSinh,
    );
    if (!laTienHopLe(thongTin.soTienThuThem) || thongTin.soTienThuThem < tienConPhaiThu) {
      throw new RangeError('Chưa thu đủ công nợ để check-out');
    }
    return {
      trangThaiMoi: 'da_tra_phong',
      phuThuCheckOutTre,
      tongTienCuoiCung,
      tienConPhaiThu,
      canDonDep: true,
      suKien: {
        tu: thongTin.trangThaiHienTai,
        sang: 'da_tra_phong',
        thoiDiem: new Date(thongTin.thoiDiemCheckOut.getTime()),
      },
    };
  }

  duyetThanhToanChuyenKhoan(
    trangThai: TrangThaiLuuTru, receiptUrl: string, chapThuan: boolean, thoiDiemDuyet: Date,
  ): KetQuaDuyetChuyenKhoan {
    if (trangThai !== 'cho_thanh_toan' || typeof receiptUrl !== 'string' || !receiptUrl.trim()
      || !laThoiDiemHopLe(thoiDiemDuyet)) {
      throw new RangeError('Đơn, biên nhận hoặc thời điểm duyệt không hợp lệ');
    }
    const trangThaiMoi = chapThuan ? 'da_dat' : 'da_huy';
    return {
      trangThaiMoi,
      hieuLuc: chapThuan ? { loai: 'daDat' } : { loai: 'khac' },
      suKien: { tu: trangThai, sang: trangThaiMoi, thoiDiem: new Date(thoiDiemDuyet.getTime()) },
    };
  }

  laDonNhanHomNay(
    don: Pick<DonTheoCa, 'trangThai' | 'ngayNhan' | 'ngayTra'>, homNay: string,
  ): boolean {
    return laNgayISO(homNay) && laNgayISO(don.ngayNhan) && laNgayISO(don.ngayTra)
      && don.trangThai === 'da_dat' && don.ngayNhan <= homNay && homNay < don.ngayTra;
  }

  laDonTraHomNay(
    don: Pick<DonTheoCa, 'trangThai' | 'ngayTra'>, homNay: string,
  ): boolean {
    return laNgayISO(homNay) && laNgayISO(don.ngayTra)
      && don.trangThai === 'da_nhan_phong' && don.ngayTra <= homNay;
  }

  donChiemPhongTrongNgay(don: DonTheoCa, ngay: string, hienTai: Date): boolean {
    if (!laNgayISO(ngay) || !laNgayISO(don.ngayNhan) || !laNgayISO(don.ngayTra)
      || don.ngayTra <= don.ngayNhan || !laThoiDiemHopLe(hienTai)) {
      throw new RangeError('Ngày hoặc thời điểm khảo sát không hợp lệ');
    }
    if (ngay < don.ngayNhan || ngay >= don.ngayTra) return false;
    if (don.trangThai === 'da_dat' || don.trangThai === 'da_nhan_phong') return true;
    if (don.trangThai !== 'cho_thanh_toan' || !don.batDauGiu
      || !laThoiDiemHopLe(don.batDauGiu)) return false;
    const thoiGianGiu = hienTai.getTime() - don.batDauGiu.getTime();
    return thoiGianGiu >= 0 && thoiGianGiu < HAN_GIU_MS;
  }

  laPhongTrongNgay(
    maPhong: string, ngay: string, cacDon: readonly DonTheoCa[], hienTai: Date,
  ): boolean {
    if (!maPhong.trim() || !laNgayISO(ngay) || !laThoiDiemHopLe(hienTai)) {
      throw new RangeError('Phòng hoặc ngày khảo sát không hợp lệ');
    }
    return !cacDon.some((don) => don.maPhong === maPhong
      && this.donChiemPhongTrongNgay(don, ngay, hienTai));
  }

  locDonTheoTrangThai<T extends { readonly trangThai: TrangThaiLuuTru }>(
    cacDon: readonly T[], trangThai: TrangThaiLuuTru,
  ): T[] {
    return cacDon.filter((don) => don.trangThai === trangThai);
  }

  tongQuanCaTruc(
    cacDon: readonly DonTheoCa[], cacMaPhong: readonly string[], homNay: string, hienTai: Date,
  ): { readonly donNhan: number; readonly donTra: number; readonly phongTrong: number; readonly donChoDuyet: number } {
    if (!laNgayISO(homNay)) throw new RangeError('Ngày khảo sát không hợp lệ');
    return {
      donNhan: cacDon.filter((don) => this.laDonNhanHomNay(don, homNay)).length,
      donTra: cacDon.filter((don) => this.laDonTraHomNay(don, homNay)).length,
      phongTrong: [...new Set(cacMaPhong)].filter((maPhong) =>
        this.laPhongTrongNgay(maPhong, homNay, cacDon, hienTai)).length,
      donChoDuyet: cacDon.filter((don) => don.trangThai === 'cho_thanh_toan'
        && don.phuongThucThanhToan === 'chuyen_khoan'
        && Boolean(don.receiptUrl?.trim())).length,
    };
  }
}
