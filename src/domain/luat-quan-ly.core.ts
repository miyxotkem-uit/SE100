import type { TrangThaiDatPhong } from './chinh-sach-dat-phong';

export type VaiTroQuanLy = 'manager' | 'staff';
export type ThaoTacQuanLy =
  | 'khoa_phong' | 'xem_doanh_thu' | 'quan_ly_nhan_vien' | 'cau_hinh_gia'
  | 'check_in' | 'check_out' | 'xem_lich_phong' | 'duyet_chuyen_khoan';
export type TrangThaiDonQuanLy = TrangThaiDatPhong;

export interface PhongQuanLy {
  readonly id: string;
  readonly name: string;
  readonly type?: string | null;
  readonly price: number;
  readonly standard_guests: number;
  readonly max_guests: number;
  readonly is_active: boolean;
}

export interface DonQuanLy {
  readonly maPhong: string;
  readonly ngayNhan: string;
  readonly ngayTra: string;
  readonly trangThai: TrangThaiDonQuanLy;
  readonly total_price?: number;
  readonly tienCocDaTra?: number;
  readonly soTienDaThuThem?: number;
  readonly batDauGiu?: Date;
}

export interface HangPhongThongKe {
  readonly type: string;
  readonly count: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly minCapacity: number;
  readonly maxCapacity: number;
  readonly roomIds: string[];
}

export interface BaoCaoDoanhThu {
  readonly tongDoanhThuHieuLuc: number;
  readonly soDonHieuLuc: number;
  readonly choThanhToan: number;
  readonly soDonChoThanhToan: number;
  readonly soDonDaHuy: number;
  readonly tongCocDaThu: number;
  readonly tongDaThu: number;
  readonly congNoConLai: number;
}

export interface TyLeLapDay {
  readonly tongPhongDemKhaDung: number;
  readonly soDemCoKhach: number;
  readonly tyLePhanTram: number;
}

const MOT_NGAY_MS = 86_400_000;
const GIO_VIET_NAM_MS = 7 * 60 * 60 * 1000;
const GIO_CAP_MA_TRONG_NGAY_MS = 12 * 60 * 60 * 1000;
const HAN_GIU_PHONG_MS = 15 * 60 * 1000;
const THAO_TAC_CHI_QUAN_LY = new Set<ThaoTacQuanLy>([
  'khoa_phong', 'xem_doanh_thu', 'quan_ly_nhan_vien', 'cau_hinh_gia', 'duyet_chuyen_khoan',
]);
const THAO_TAC_VAN_HANH = new Set<ThaoTacQuanLy>([
  'check_in', 'check_out', 'xem_lich_phong',
]);
const DON_HIEU_LUC = new Set<TrangThaiDonQuanLy>([
  'da_dat', 'da_nhan_phong', 'da_tra_phong',
]);

function laNgayISO(ngay: string): boolean {
  if (typeof ngay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const giaTri = new Date(`${ngay}T00:00:00.000Z`);
  return Number.isFinite(giaTri.getTime()) && giaTri.toISOString().slice(0, 10) === ngay;
}

function laKhoangNgayHopLe(ngayNhan: string, ngayTra: string): boolean {
  return laNgayISO(ngayNhan) && laNgayISO(ngayTra) && ngayNhan < ngayTra;
}

function laThoiDiemHopLe(thoiDiem: Date): boolean {
  return thoiDiem instanceof Date && Number.isFinite(thoiDiem.getTime());
}

function laTienHopLe(soTien: number): boolean {
  return Number.isSafeInteger(soTien) && soTien >= 0;
}

function ngayVietNam(thoiDiem: Date): string {
  return new Date(thoiDiem.getTime() + GIO_VIET_NAM_MS).toISOString().slice(0, 10);
}

function congTien(tong: number, soTien: number): number {
  const ketQua = tong + soTien;
  if (!Number.isSafeInteger(ketQua)) throw new RangeError('Số tiền vượt giới hạn tính toán');
  return ketQua;
}

export class LuatQuanLyCore {
  kiemTraQuyenQuanLy(vaiTro: VaiTroQuanLy, thaoTac: ThaoTacQuanLy): boolean {
    if (vaiTro === 'manager') {
      return THAO_TAC_CHI_QUAN_LY.has(thaoTac) || THAO_TAC_VAN_HANH.has(thaoTac);
    }
    return vaiTro === 'staff' && THAO_TAC_VAN_HANH.has(thaoTac);
  }

  xuLyChuyenKhoan(
    vaiTro: VaiTroQuanLy, trangThai: TrangThaiDonQuanLy,
    phuongThuc: string, bienNhan: string | null | undefined,
    tienCoc: number, tongTien: number, chapThuan: boolean,
  ): 'da_dat' | 'da_huy' {
    if (!this.kiemTraQuyenQuanLy(vaiTro, 'duyet_chuyen_khoan')) {
      throw new RangeError('Chỉ quản lý được duyệt chuyển khoản');
    }
    if (trangThai !== 'cho_duyet_coc' || !['bank', 'chuyen_khoan'].includes(phuongThuc)
      || typeof bienNhan !== 'string' || !bienNhan.trim()) {
      throw new RangeError('Đơn chờ chuyển khoản hoặc biên nhận không hợp lệ');
    }
    if (!laTienHopLe(tongTien) || tongTien === 0 || !laTienHopLe(tienCoc)) {
      throw new RangeError('Số tiền đơn hoặc tiền cọc không hợp lệ');
    }
    if (chapThuan && tienCoc !== Math.round(tongTien * 0.3) && tienCoc !== tongTien) {
      throw new RangeError('Tiền cọc đã nhận phải bằng 30% hoặc 100% tổng đơn');
    }
    if (!chapThuan && tienCoc !== 0) {
      throw new RangeError('Đơn đã nhận tiền cọc không thể từ chối theo luồng này');
    }
    return chapThuan ? 'da_dat' : 'da_huy';
  }

  // Danh mục hạng được truyền vào, không đóng cứng tên hạng trong domain.
  kiemTraThongTinPhong(phong: PhongQuanLy, cacHangHopLe: readonly string[]): boolean {
    return Boolean(phong
      && typeof phong.id === 'string' && /^[^\s]+$/u.test(phong.id)
      && typeof phong.name === 'string' && phong.name.trim().length > 0
      && typeof phong.type === 'string' && phong.type.trim().length > 0
      && cacHangHopLe.includes(phong.type)
      && Number.isSafeInteger(phong.price) && phong.price > 0
      && Number.isSafeInteger(phong.standard_guests) && phong.standard_guests >= 1
      && Number.isSafeInteger(phong.max_guests)
      && phong.max_guests >= phong.standard_guests
      && typeof phong.is_active === 'boolean');
  }

  // Ngừng hoạt động không có ngày kết thúc nên mọi đơn còn hiệu lực từ ngày khóa đều xung đột.
  kiemTraDieuKienKhoaPhong(
    maPhong: string, ngayKhoa: string, cacDon: readonly DonQuanLy[], hienTai: Date,
  ): boolean {
    if (typeof maPhong !== 'string' || !maPhong.trim()
      || !laNgayISO(ngayKhoa) || !laThoiDiemHopLe(hienTai)) {
      throw new RangeError('Phòng, ngày khóa hoặc thời điểm không hợp lệ');
    }
    return !cacDon.some((don) => {
      if (don.maPhong !== maPhong) return false;
      if (!laKhoangNgayHopLe(don.ngayNhan, don.ngayTra)) {
        throw new RangeError('Khoảng ngày của đơn không hợp lệ');
      }
      if (don.ngayTra <= ngayKhoa) return false;
      if (don.trangThai === 'da_dat' || don.trangThai === 'da_nhan_phong') return true;
      if (don.trangThai !== 'cho_thanh_toan' || !don.batDauGiu
        || !laThoiDiemHopLe(don.batDauGiu)) return false;
      const thoiGianGiu = hienTai.getTime() - don.batDauGiu.getTime();
      return thoiGianGiu >= 0 && thoiGianGiu < HAN_GIU_PHONG_MS;
    });
  }

  chuyenTrangThaiHoatDongPhong(
    phong: PhongQuanLy, isActiveMoi: boolean, cacDon: readonly DonQuanLy[],
    hienTai: Date, vaiTro: VaiTroQuanLy,
  ): PhongQuanLy {
    if (!this.kiemTraQuyenQuanLy(vaiTro, 'khoa_phong')) {
      throw new RangeError('Chỉ quản lý được đổi trạng thái hoạt động của phòng');
    }
    if (!phong || typeof phong.id !== 'string' || !phong.id.trim()
      || typeof phong.is_active !== 'boolean' || typeof isActiveMoi !== 'boolean'
      || !laThoiDiemHopLe(hienTai)) {
      throw new RangeError('Thông tin phòng hoặc thời điểm không hợp lệ');
    }
    if (!isActiveMoi && phong.is_active
      && !this.kiemTraDieuKienKhoaPhong(
        phong.id, ngayVietNam(hienTai), cacDon, hienTai,
      )) {
      throw new RangeError('Phòng có đơn hiệu lực giao với thời gian khóa');
    }
    return { ...phong, is_active: isActiveMoi };
  }

  thongKeHangPhong(cacPhong: readonly PhongQuanLy[]): HangPhongThongKe[] {
    const theoHang = new Map<string, HangPhongThongKe>();
    const maDaGap = new Set<string>();
    for (const phong of cacPhong) {
      if (!phong || typeof phong.id !== 'string' || !phong.id.trim()
        || maDaGap.has(phong.id) || typeof phong.name !== 'string' || !phong.name.trim()
        || !Number.isSafeInteger(phong.price) || phong.price <= 0
        || !Number.isSafeInteger(phong.max_guests) || phong.max_guests < 1) {
        throw new RangeError('Dữ liệu phòng để thống kê không hợp lệ');
      }
      maDaGap.add(phong.id);
      const type = phong.type?.trim() || 'Chưa phân hạng';
      const nhom = theoHang.get(type);
      if (nhom) {
        theoHang.set(type, {
          type, count: nhom.count + 1,
          minPrice: Math.min(nhom.minPrice, phong.price),
          maxPrice: Math.max(nhom.maxPrice, phong.price),
          minCapacity: Math.min(nhom.minCapacity, phong.max_guests),
          maxCapacity: Math.max(nhom.maxCapacity, phong.max_guests),
          roomIds: [...nhom.roomIds, phong.id],
        });
      } else {
        theoHang.set(type, {
          type, count: 1, minPrice: phong.price, maxPrice: phong.price,
          minCapacity: phong.max_guests, maxCapacity: phong.max_guests,
          roomIds: [phong.id],
        });
      }
    }
    return [...theoHang.values()];
  }

  tinhBaoCaoDoanhThu(cacDon: readonly DonQuanLy[]): BaoCaoDoanhThu {
    const ketQua: BaoCaoDoanhThu = {
      tongDoanhThuHieuLuc: 0, soDonHieuLuc: 0, choThanhToan: 0,
      soDonChoThanhToan: 0, soDonDaHuy: 0, tongCocDaThu: 0,
      tongDaThu: 0, congNoConLai: 0,
    };
    // Kết quả mới được tích lũy; không sửa danh sách đầu vào.
    const tong = { ...ketQua };
    for (const don of cacDon) {
      const gia = don.total_price;
      const coc = don.tienCocDaTra ?? 0;
      const thuThem = don.soTienDaThuThem ?? 0;
      if (!laTienHopLe(gia as number) || !laTienHopLe(coc) || !laTienHopLe(thuThem)
        || congTien(coc, thuThem) > gia!) {
        throw new RangeError('Số tiền của đơn không hợp lệ');
      }
      if (DON_HIEU_LUC.has(don.trangThai) || don.trangThai === 'da_hoan_tac') {
        tong.tongDoanhThuHieuLuc = congTien(tong.tongDoanhThuHieuLuc, gia!);
        tong.soDonHieuLuc++;
        tong.tongCocDaThu = congTien(tong.tongCocDaThu, coc);
        tong.tongDaThu = congTien(tong.tongDaThu, coc + thuThem);
        tong.congNoConLai = congTien(tong.congNoConLai, gia! - coc - thuThem);
      } else if (don.trangThai === 'no_show') {
        // Không hoàn cọc: chỉ ghi tiền thực nhận, phần còn lại không thành công nợ (#160).
        tong.tongDoanhThuHieuLuc = congTien(tong.tongDoanhThuHieuLuc, coc + thuThem);
        tong.tongCocDaThu = congTien(tong.tongCocDaThu, coc);
        tong.tongDaThu = congTien(tong.tongDaThu, coc + thuThem);
      } else if (don.trangThai === 'cho_thanh_toan' || don.trangThai === 'cho_duyet_coc') {
        tong.choThanhToan = congTien(tong.choThanhToan, gia!);
        tong.soDonChoThanhToan++;
      } else if (don.trangThai === 'da_huy') {
        tong.soDonDaHuy++;
      } else {
        throw new RangeError('Trạng thái đơn không hợp lệ');
      }
    }
    return tong;
  }

  // Khoảng báo cáo [tuNgay, denNgay), tương tự khoảng lưu trú [ngayNhan, ngayTra).
  tinhTyLeLapDay(
    cacDon: readonly DonQuanLy[], soPhongHoatDong: number,
    tuNgay: string, denNgay: string,
  ): TyLeLapDay {
    if (!laKhoangNgayHopLe(tuNgay, denNgay)
      || !Number.isSafeInteger(soPhongHoatDong) || soPhongHoatDong < 0) {
      throw new RangeError('Kỳ báo cáo hoặc số phòng hoạt động không hợp lệ');
    }
    const batDau = Date.parse(`${tuNgay}T00:00:00.000Z`);
    const ketThuc = Date.parse(`${denNgay}T00:00:00.000Z`);
    const soNgay = (ketThuc - batDau) / MOT_NGAY_MS;
    const tongPhongDemKhaDung = soPhongHoatDong * soNgay;
    if (!Number.isSafeInteger(tongPhongDemKhaDung)) {
      throw new RangeError('Số phòng-đêm vượt giới hạn tính toán');
    }
    if (soPhongHoatDong === 0) {
      return { tongPhongDemKhaDung: 0, soDemCoKhach: 0, tyLePhanTram: 0 };
    }
    const phongDemDaTinh = new Set<string>();
    for (const don of cacDon) {
      if (!DON_HIEU_LUC.has(don.trangThai)) continue;
      if (typeof don.maPhong !== 'string' || !don.maPhong.trim()
        || !laKhoangNgayHopLe(don.ngayNhan, don.ngayTra)) {
        throw new RangeError('Đơn dùng tính tỷ lệ lấp đầy không hợp lệ');
      }
      const dau = Math.max(batDau, Date.parse(`${don.ngayNhan}T00:00:00.000Z`));
      const cuoi = Math.min(ketThuc, Date.parse(`${don.ngayTra}T00:00:00.000Z`));
      for (let ngay = dau; ngay < cuoi; ngay += MOT_NGAY_MS) {
        phongDemDaTinh.add(`${don.maPhong}|${ngay}`);
      }
    }
    const soDemCoKhach = phongDemDaTinh.size;
    if (soDemCoKhach > tongPhongDemKhaDung) {
      throw new RangeError('Số đêm có khách vượt số phòng-đêm khả dụng');
    }
    return {
      tongPhongDemKhaDung, soDemCoKhach,
      tyLePhanTram: soDemCoKhach / tongPhongDemKhaDung * 100,
    };
  }

  kiemTraDieuKienCapSmartLock(
    trangThaiDon: TrangThaiDonQuanLy, ngayNhan: string, thoiDiemHienTai: Date,
  ): boolean {
    if (!laNgayISO(ngayNhan) || !laThoiDiemHopLe(thoiDiemHienTai)) {
      throw new RangeError('Ngày nhận hoặc thời điểm hiện tại không hợp lệ');
    }
    const mocCapMa = Date.parse(`${ngayNhan}T00:00:00.000Z`)
      - GIO_VIET_NAM_MS + GIO_CAP_MA_TRONG_NGAY_MS;
    return (trangThaiDon === 'da_dat' || trangThaiDon === 'da_nhan_phong')
      && thoiDiemHienTai.getTime() >= mocCapMa;
  }

  kiemTraMaSmartLock(ma: string): boolean {
    return typeof ma === 'string' && /^\d{4,8}$/.test(ma);
  }
}
