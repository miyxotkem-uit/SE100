import {
  LuatDatPhongService,
  DonHienCo,
  HieuLucDon,
  PhongDat,
  PhongTinhGia,
  BangGiaDatPhong,
  LuotGiuPhong,
} from '../domain/luat-dat-phong.service';
import { randomUUID } from 'node:crypto';
import { QuyenLoiTraDu, kiemTraQuyenLoi, trangThaiQuaHan, THOI_GIAN_GIU_MS } from '../domain/chinh-sach-dat-phong';
import { chuanHoaSoDienThoai, kiemTraTaoDonTheoHanMuc } from '../domain/luat-han-muc-don';
import { danhGiaTuoiDuLieuPhong, LOI_DU_LIEU_PHONG_CU } from '../domain/luat-tuoi-du-lieu-phong';
import { tinhPhuThuNguoiLonTheoPhong } from '../domain/gia-phong.core';

// TD-07 (ADR-0003 T1): rooms là bản sao chỉ đọc; mỗi phòng mang fetched_at của lần đồng bộ thành công.
export interface PhongBanSao {
  id: string | number;
  fetched_at: Date | string | null;
  [truong: string]: any;
}

// Bản sao trống phải báo lỗi "Không tải được dữ liệu phòng" chứ không trả mảng rỗng.
export interface IPhongRepository {
  docDanhSachPhong(): Promise<PhongBanSao[]>;
  docPhongTheoId(id: string | number): Promise<PhongBanSao | null>;
  docDanhSachPhongTheoIds?(ids: (string | number)[]): Promise<PhongBanSao[]>;
}

export interface TinhTrangDuLieuPhong {
  thoiDiemTai: string;
  tuoiMs: number;
  conDungDuoc: boolean;
}

export const LOI_KHONG_TAI_DUOC_PHONG = 'Không tải được dữ liệu phòng. Vui lòng thử lại sau.';
export { LOI_DU_LIEU_PHONG_CU };

export function tinhTrangDuLieuPhong(thoiDiemTai: Date | string | null | undefined, hienTai: Date): TinhTrangDuLieuPhong {
  if (thoiDiemTai === null || thoiDiemTai === undefined || thoiDiemTai === '') throw new Error(LOI_KHONG_TAI_DUOC_PHONG);
  const thoiDiem = new Date(thoiDiemTai);
  const { tuoiMs, conDungDuoc } = danhGiaTuoiDuLieuPhong(thoiDiem, hienTai);
  return { thoiDiemTai: thoiDiem.toISOString(), tuoiMs, conDungDuoc };
}

export interface IDatPhongRepository {
  demDonMoTheoSoDienThoai(phone: string): Promise<number>;
  docDatPhongTheoPhong(roomId: string | number): Promise<any[]>;
  luuDonDatPhong(don: any): Promise<any>;
  docDanhSachDatPhong?(): Promise<any[]>;
  docDatPhongTheoMa?(bookingCode: string): Promise<any>;
  capNhatTrangThai?(idOrCode: string, status: string, extra?: any, expectedStatus?: string): Promise<any>;
}

export interface TimKiemYeuCau {
  ngayNhan: string;
  ngayTra: string;
  soKhach: number;
  soPhong?: number;
  homNay?: string;
  hienTai?: Date;
}

export interface PhanBoKhachPhong {
  roomId: string | number;
  soNguoiLon: number;
  soTreEm?: number;
}

export interface DatPhongYeuCau {
  roomId?: string | number;
  roomIds?: (string | number)[];
  rooms?: readonly PhanBoKhachPhong[];
  checkIn: string;
  checkOut: string;
  guestsCount?: number;
  adultsCount?: number;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  guestNote?: string;
  adminOverrideCode?: string;
  paymentMethod?: string;
  depositPercent?: 30 | 100;
  receiptUrl?: string;
  benefit?: QuyenLoiTraDu;
  homNay?: string;
  hienTai?: Date;
}

export class DatPhongUseCase {
  constructor(
    private readonly luatService: LuatDatPhongService,
    private readonly phongRepo: IPhongRepository,
    private readonly datPhongRepo: IDatPhongRepository,
  ) { }

  /**
   * Ánh xạ danh sách bản ghi đặt phòng thô từ infra sang cấu trúc DonHienCo của domain
   */
  private anhXaDonHienCo(records: any[]): DonHienCo[] {
    return records.flatMap((r) => {
      let hieuLuc: HieuLucDon;
      const status = r.status || 'da_dat';

      if (['da_dat', 'daDat', 'confirmed', 'da_nhan_phong', 'cho_duyet_coc'].includes(status)) {
        hieuLuc = { loai: 'daDat' };
      } else if (status === 'cho_thanh_toan' || status === 'choThanhToan' || status === 'pending') {
        const batDauGiu = r.created_at ? new Date(r.created_at) : new Date();
        hieuLuc = { loai: 'choThanhToan', batDauGiu };
      } else {
        hieuLuc = { loai: 'khac' };
      }

      const roomIds = r.room_ids || r.roomIds || [r.room_id || r.roomId];
      return roomIds.map((roomId: string | number) => ({
        maPhong: String(roomId),
        ngayNhan: r.check_in || r.checkIn,
        ngayTra: r.check_out || r.checkOut,
        hieuLuc,
      }));
    });
  }

  /**
   * UC-01: Tìm kiếm danh sách phòng còn trống theo ngày và số khách
   */
  async timKiemPhongTrong(req: TimKiemYeuCau): Promise<any[]> {
    const homNay = req.homNay || new Date().toISOString().slice(0, 10);
    const hienTai = req.hienTai || new Date();

    // 1. Kiểm tra ngày hợp lệ theo luật nghiệp vụ
    if (!this.luatService.kiemTraNgay(req.ngayNhan, req.ngayTra, homNay)) {
      throw new Error('Khoảng ngày nhận - trả phòng không hợp lệ');
    }

    // 2. Lấy toàn bộ danh sách phòng từ infra
    // Bản sao trống là lỗi tải dữ liệu, không phải "không có phòng trống". Dữ liệu cũ vẫn cho xem (ADR-0003 T3).
    const danhSachPhong = await this.phongRepo.docDanhSachPhong();
    if (!danhSachPhong?.length) throw new Error(LOI_KHONG_TAI_DUOC_PHONG);

    // 3. Lọc phòng thỏa sức chứa và không bị trùng lịch
    const ketQua = [];
    for (const phong of danhSachPhong) {
      // Như LuatDatPhongService.timPhongTrong: phòng is_active = false (TD-07: bị hệ thống ngoài xóa/khóa) không bán.
      if (phong.is_active === false) continue;
      const sucChua = Number(phong.max_guests || phong.capacity || phong.sucChua || 2);
      if (!this.luatService.kiemTraSucChua(req.soKhach, sucChua)) {
        continue;
      }

      // Đọc các đơn đã đặt của phòng này
      const cacDon = await this.datPhongRepo.docDatPhongTheoPhong(phong.id);
      const cacDonHienCo = this.anhXaDonHienCo(cacDon);

      const biTrung = this.luatService.coTrungLich(
        String(phong.id),
        req.ngayNhan,
        req.ngayTra,
        cacDonHienCo,
        hienTai,
      );

      if (!biTrung) {
        ketQua.push(phong);
      }
    }

    return ketQua;
  }

  /**
   * Giữ phòng 15 phút: Kiểm tra lịch và trả về hạn giữ phòng
   */
  async giuPhong(
    roomIds: (string | number)[],
    soKhach: number,
    ngayNhan: string,
    ngayTra: string,
    homNay?: string,
    hienTai?: Date,
  ): Promise<LuotGiuPhong> {
    const ngayHienTai = homNay || new Date().toISOString().slice(0, 10);
    const thoiDiem = hienTai || new Date();

    const { loadedRooms } = await this.docPhongDeXacNhan(roomIds, thoiDiem);

    const cacPhongDat: PhongDat[] = loadedRooms.map((p) => ({
      maPhong: String(p.id),
      sucChuaToiDa: Number(p.max_guests || p.capacity || p.sucChua || 2),
    }));

    // Thu thập tất cả các đơn hiện có của các phòng
    const tatCaDon: DonHienCo[] = [];
    for (const rid of roomIds) {
      const cacDon = await this.datPhongRepo.docDatPhongTheoPhong(rid);
      tatCaDon.push(...this.anhXaDonHienCo(cacDon));
    }

    return this.luatService.xacNhanGiuPhong(
      cacPhongDat,
      soKhach,
      roomIds.length,
      ngayNhan,
      ngayTra,
      ngayHienTai,
      tatCaDon,
      thoiDiem,
    );
  }

  /**
   * Tính toán giá chi tiết và thanh toán cọc theo luật nghiệp vụ BR-03
   */
  tinhGiaDatPhong(
    cacPhong: readonly PhongTinhGia[],
    ngayNhan: string,
    ngayTra: string,
    tyLeThanhToan: 30 | 100 = 100,
  ): BangGiaDatPhong {
    return this.luatService.tinhGiaDatPhong(cacPhong, ngayNhan, ngayTra, tyLeThanhToan);
  }

  /**
   * UC-02 & UC-03: Thực hiện đặt phòng (đơn phòng hoặc combo nhiều phòng)
   */
  async datPhong(req: DatPhongYeuCau): Promise<any> {
    const homNay = req.homNay || new Date().toISOString().slice(0, 10);
    const hienTai = req.hienTai || new Date();
    const benefit = req.benefit ?? null;
    kiemTraQuyenLoi(req.depositPercent ?? 100, benefit);
    if (!req.guestName?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.guestEmail || '')) {
      throw new Error('Vui lòng nhập đầy đủ họ tên và email hợp lệ');
    }

    // 1. Kiểm tra ngày
    if (!this.luatService.kiemTraNgay(req.checkIn, req.checkOut, homNay)) {
      throw new Error('Khoảng ngày nhận - trả phòng không hợp lệ');
    }

    // 1b. Kiểm tra số điện thoại (10-11 số, bắt đầu từ số 0)
    const phoneClean = (req.guestPhone || '').trim().replace(/\s+/g, '');
    if (!/^0\d{9,10}$/.test(phoneClean)) {
      throw new Error('Số điện thoại không hợp lệ (phải có 10-11 chữ số và bắt đầu bằng số 0)');
    }

    // 2. Xác định danh sách phòng và tổng khách (suy ra từ rooms nếu có)
    const { targetRoomIds, guestsCount } = this.chuanBiYeuCauPhong(req);

    // 3. Đọc dữ liệu các phòng, kiểm tra tồn tại và tuổi dữ liệu (TD-07)
    const { loadedRooms } = await this.docPhongDeXacNhan(targetRoomIds, hienTai);

    // 4. Kiểm tra sức chứa (đơn phòng hoặc tổ hợp nhiều phòng)
    if (targetRoomIds.length > 1) {
      const danhSachPhongDat: PhongDat[] = loadedRooms.map((p) => ({
        maPhong: String(p.id),
        sucChuaToiDa: Number(p.max_guests || p.capacity || p.sucChua || 2),
      }));
      if (!this.luatService.kiemTraToHopPhong(danhSachPhongDat, guestsCount, targetRoomIds.length)) {
        throw new Error('Tổ hợp phòng không đủ sức chứa cho tổng số khách');
      }
    } else {
      const sucChua = Number(loadedRooms[0].max_guests || loadedRooms[0].capacity || loadedRooms[0].sucChua || 2);
      if (!this.luatService.kiemTraSucChua(guestsCount, sucChua)) {
        throw new Error('Số khách vượt quá sức chứa tối đa của phòng');
      }
    }

    // 5. Kiểm tra trùng lịch cho tất cả các phòng
    for (const rid of targetRoomIds) {
      const cacDon = await this.datPhongRepo.docDatPhongTheoPhong(rid);
      const cacDonHienCo = this.anhXaDonHienCo(cacDon);

      const biTrung = this.luatService.coTrungLich(
        rid,
        req.checkIn,
        req.checkOut,
        cacDonHienCo,
        hienTai,
      );

      if (biTrung) {
        throw new Error('Phòng đã được đặt hoặc đang được giữ chỗ trong khoảng thời gian này');
      }
    }

    // 6. Tính toán số đêm, tiền phòng và phụ thu (BR-03)
    const checkInDate = new Date(`${req.checkIn}T00:00:00.000Z`);
    const checkOutDate = new Date(`${req.checkOut}T00:00:00.000Z`);
    const nights = Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (24 * 3600 * 1000)));

    const primaryRoom = loadedRooms[0];
    const roomPrice = Number(primaryRoom.price || primaryRoom.gia || 0);
    const totalRoomPrice = loadedRooms.reduce((sum, p) => sum + Number(p.price || p.gia || 0), 0) * nights;
    const surchargeTotal = this.tinhPhuThuTheoPhong(loadedRooms, req, guestsCount) * nights;

    const totalPrice = totalRoomPrice + surchargeTotal;
    const depositPercent = req.depositPercent || 100;
    const depositPaid = depositPercent === 100 ? totalPrice : Math.round(totalPrice * depositPercent / 100);

    // 7. Kiểm sớm hạn mức TD-02; CSDL khóa, đếm lại và xác minh mã khi ghi.
    const guestPhone = chuanHoaSoDienThoai(phoneClean);
    const soDonMo = await this.datPhongRepo.demDonMoTheoSoDienThoai(guestPhone);
    const hanMuc = kiemTraTaoDonTheoHanMuc(guestPhone, soDonMo, req.adminOverrideCode);

    // 8. Lưu đơn đặt phòng qua tầng infra
    const donMoi = {
      bookingCode: `BK-${randomUUID()}`,
      roomId: String(primaryRoom.id),
      roomIds: targetRoomIds,
      guestName: req.guestName,
      guestPhone,
      ...(hanMuc.adminOverrideCode ? { adminOverrideCode: hanMuc.adminOverrideCode } : {}),
      guestEmail: req.guestEmail,
      guestNote: req.guestNote || '',
      checkIn: req.checkIn,
      checkOut: req.checkOut,
      guestsCount,
      roomPrice,
      nights,
      totalPrice,
      depositPaid: 0,
      paymentAmount: depositPaid,
      depositPercent,
      paymentMethod: req.paymentMethod || 'vnpay',
      receiptUrl: null,
      benefit,
      createdAt: hienTai.toISOString(),
      status: 'cho_thanh_toan',
    };

    return await this.datPhongRepo.luuDonDatPhong(donMoi);
  }

  /**
   * TD-07: tình trạng dữ liệu phòng cho UI (thoiDiemTai, tuổi, còn dùng được) theo phòng cũ nhất.
   * Không có dữ liệu thì báo lỗi; dữ liệu cũ vẫn trả tình trạng để UI cảnh báo.
   */
  async kiemTraDuLieuPhong(roomIds: (string | number)[], hienTai: Date = new Date()): Promise<TinhTrangDuLieuPhong> {
    return (await this.docPhongKemTinhTrang(roomIds, hienTai)).tinhTrang;
  }

  // Dùng chung cho kiemTraDuLieuPhong, giuPhong và datPhong để UI và lệnh xác nhận cùng một luật.
  private async docPhongKemTinhTrang(roomIds: (string | number)[], hienTai: Date) {
    const loadedRooms: any[] = [];
    let cuNhat: TinhTrangDuLieuPhong | null = null;
    for (const rid of roomIds) {
      const phong = await this.phongRepo.docPhongTheoId(rid);
      if (!phong) {
        // Phân biệt bản sao trống (không tải được) với mã phòng sai.
        const tatCa = await this.phongRepo.docDanhSachPhong();
        if (!tatCa?.length) throw new Error(LOI_KHONG_TAI_DUOC_PHONG);
        throw new Error(`Không tìm thấy phòng với mã ${rid}`);
      }
      const tinhTrang = tinhTrangDuLieuPhong(phong.fetched_at, hienTai);
      if (!cuNhat || tinhTrang.tuoiMs > cuNhat.tuoiMs) cuNhat = tinhTrang;
      loadedRooms.push(phong);
    }
    if (!cuNhat) throw new Error('Chưa chọn phòng đặt');
    return { loadedRooms, tinhTrang: cuNhat };
  }

  // Chặn xác nhận khi dữ liệu quá 1 giờ, trước mọi lệnh ghi (ADR-0003 T3).
  private async docPhongDeXacNhan(roomIds: (string | number)[], hienTai: Date) {
    const ketQua = await this.docPhongKemTinhTrang(roomIds, hienTai);
    if (!ketQua.tinhTrang.conDungDuoc) throw new Error(LOI_DU_LIEU_PHONG_CU);
    return ketQua;
  }

  private chuanBiYeuCauPhong(req: DatPhongYeuCau): { targetRoomIds: string[]; guestsCount: number } {
    const rawIds = (req.roomIds && req.roomIds.length > 0)
      ? req.roomIds
      : (req.roomId !== undefined && req.roomId !== null ? [req.roomId] : []);

    if (req.rooms !== undefined) {
      if (!Array.isArray(req.rooms) || req.rooms.length === 0) {
        throw new Error(rawIds.length > 0
          ? 'Phân bổ khách theo từng phòng không khớp danh sách phòng đã chọn'
          : 'Chưa chọn phòng đặt');
      }

      const targetRoomIds: string[] = [];
      const seenIds = new Set<string>();
      let tongKhach = 0;
      let tongNguoiLon = 0;

      for (const muc of req.rooms) {
        const ma = muc?.roomId !== undefined && muc?.roomId !== null ? String(muc.roomId).trim() : '';
        if (!ma) throw new Error('Chưa chọn phòng đặt');
        if (seenIds.has(ma)) {
          throw new Error('Phân bổ khách theo từng phòng không được trùng mã phòng');
        }
        seenIds.add(ma);
        targetRoomIds.push(ma);

        const soNguoiLon = muc.soNguoiLon;
        const soTreEm = muc.soTreEm ?? 0;
        if (!Number.isSafeInteger(soNguoiLon) || soNguoiLon < 0
          || !Number.isSafeInteger(soTreEm) || soTreEm < 0
          || soNguoiLon + soTreEm < 1) {
          throw new Error(`Phân bổ khách của phòng ${ma} không hợp lệ hoặc vượt sức chứa`);
        }
        tongKhach += soNguoiLon + soTreEm;
        tongNguoiLon += soNguoiLon;
      }

      if (rawIds.length > 0) {
        const explicitIds = rawIds.map(String);
        const explicitSet = new Set(explicitIds);
        if (explicitSet.size !== explicitIds.length
          || explicitSet.size !== seenIds.size
          || explicitIds.some((id) => !seenIds.has(id))) {
          throw new Error('Phân bổ khách theo từng phòng không khớp danh sách phòng đã chọn');
        }
      }

      if ((req.guestsCount !== undefined && (!Number.isSafeInteger(req.guestsCount) || tongKhach !== req.guestsCount))
        || (req.adultsCount !== undefined && (!Number.isSafeInteger(req.adultsCount) || tongNguoiLon !== req.adultsCount))) {
        throw new Error('Tổng số khách phân bổ theo phòng không khớp yêu cầu');
      }

      return { targetRoomIds, guestsCount: tongKhach };
    }

    const targetRoomIds = rawIds.map(String);
    if (targetRoomIds.length === 0) {
      throw new Error('Chưa chọn phòng đặt');
    }
    if (req.guestsCount === undefined) {
      throw new Error('Số khách vượt quá sức chứa tối đa của phòng');
    }
    return { targetRoomIds, guestsCount: req.guestsCount };
  }

  private tinhPhuThuTheoPhong(loadedRooms: any[], req: DatPhongYeuCau, guestsCount: number): number {
    const sucChuaTieuChuan = (p: any): number => {
      const typeStandard = Number(String(p.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1]);
      return Number(p.standard_guests || typeStandard || 2);
    };
    const sucChuaToiDa = (p: any): number => Number(p.max_guests || p.capacity || p.sucChua || 2);

    if (req.rooms !== undefined) {
      const phanBoTheoPhong = new Map(req.rooms.map((muc) => [String(muc.roomId).trim(), muc]));
      const danhSachTinh = loadedRooms.map((p) => {
        const phanBo = phanBoTheoPhong.get(String(p.id))!;
        const soNguoiLon = phanBo.soNguoiLon;
        const soTreEm = phanBo.soTreEm ?? 0;
        if (soNguoiLon + soTreEm > sucChuaToiDa(p)) {
          throw new Error(`Phân bổ khách của phòng ${p.name || p.id} không hợp lệ hoặc vượt sức chứa`);
        }
        return { soNguoiLon, sucChuaTieuChuan: sucChuaTieuChuan(p) };
      });
      return tinhPhuThuNguoiLonTheoPhong(danhSachTinh);
    }

    if (loadedRooms.length > 1) {
      throw new Error('Cần phân bổ số người lớn theo từng phòng cho tổ hợp nhiều phòng');
    }
    if (req.adultsCount === undefined) return 0;
    if (!Number.isSafeInteger(req.adultsCount) || req.adultsCount < 0 || req.adultsCount > guestsCount) {
      throw new Error('Số người lớn không hợp lệ');
    }
    return tinhPhuThuNguoiLonTheoPhong([
      { soNguoiLon: req.adultsCount, sucChuaTieuChuan: sucChuaTieuChuan(loadedRooms[0]) },
    ]);
  }

  private async docDon(bookingCode: string): Promise<any> {
    if (!this.datPhongRepo.docDatPhongTheoMa) throw new Error('Repository chưa hỗ trợ đọc mã đơn');
    const don = await this.datPhongRepo.docDatPhongTheoMa(bookingCode);
    if (!don) throw new Error('Không tìm thấy đơn đặt phòng');
    return don;
  }

  private async chuyenTrangThai(don: any, status: string, extra: any): Promise<any> {
    if (!this.datPhongRepo.capNhatTrangThai) throw new Error('Repository chưa hỗ trợ cập nhật trạng thái');
    const result = await this.datPhongRepo.capNhatTrangThai(don.booking_code || don.bookingCode, status, extra, don.status);
    if (!result) throw new Error('Trạng thái đơn đã thay đổi, vui lòng tải lại');
    return result;
  }

  // Chỉ gọi sau tín hiệu thanh toán đã được xác thực hoặc tiếp nhận biên nhận.
  async ghiNhanThanhToan(
    bookingCode: string, receiptUrl?: string, hienTai = new Date(),
    luaChon: {
      paymentMethod?: 'bank' | 'vnpay'; depositPercent?: 30 | 100; benefit?: QuyenLoiTraDu; receiptUploadId?: string;
    } = {},
  ): Promise<any> {
    const don = await this.docDon(bookingCode);
    const created = Date.parse(don.created_at || don.createdAt);
    if (don.status !== 'cho_thanh_toan' || !Number.isFinite(created)
      || hienTai.getTime() < created || !Number.isFinite(hienTai.getTime())
      || hienTai.getTime() >= created + THOI_GIAN_GIU_MS) {
      throw new Error('Đơn không còn trong thời hạn thanh toán');
    }
    const method = luaChon.paymentMethod ?? don.payment_method ?? don.paymentMethod;
    if (method === 'bank' && !receiptUrl?.trim()) throw new Error('Vui lòng tải biên nhận chuyển khoản');
    const percent = Number(luaChon.depositPercent ?? don.deposit_percent ?? don.depositPercent);
    const benefit = luaChon.benefit === undefined ? (don.benefit ?? null) : luaChon.benefit;
    kiemTraQuyenLoi(percent, benefit);
    const total = Number(don.total_price ?? don.totalPrice);
    return this.chuyenTrangThai(don, method === 'bank' ? 'cho_duyet_coc' : 'da_dat', {
      receipt_url: method === 'bank' ? receiptUrl : null,
      ...(method === 'bank' && luaChon.receiptUploadId !== undefined
        ? { receipt_upload_id: luaChon.receiptUploadId }
        : {}),
      deposit_paid: method === 'bank' ? 0 : Math.round(total * percent / 100),
      payment_method: method, deposit_percent: percent, benefit,
    });
  }

  async duyetCoc(
    bookingCode: string, hopLe: boolean, hienTai = new Date(), soTienDaDoiChieu?: number,
  ): Promise<any> {
    const don = await this.docDon(bookingCode);
    if (don.status !== 'cho_duyet_coc') throw new Error('Đơn không ở trạng thái chờ duyệt cọc');
    if (!hopLe) {
      return this.chuyenTrangThai(don, 'da_huy', {
        cancelled_at: hienTai.toISOString(), cancellation_reason: 'Biên nhận không hợp lệ',
        deposit_paid: 0, refund_amount: 0, refund_deduction: 0, refund_status: 'khong_hoan',
      });
    }
    const total = Number(don.total_price ?? don.totalPrice);
    if (!Number.isSafeInteger(total) || total <= 0) throw new RangeError('Tổng tiền không hợp lệ');
    if (soTienDaDoiChieu === undefined || !Number.isSafeInteger(soTienDaDoiChieu) || soTienDaDoiChieu <= 0
      || (soTienDaDoiChieu !== Math.round(total * 0.3) && soTienDaDoiChieu !== total)) {
      throw new RangeError('Tiền đã đối chiếu phải bằng 30% hoặc 100% tổng đơn');
    }
    const percent = soTienDaDoiChieu === total ? 100 : 30;
    const benefit = percent === 100 ? don.benefit ?? null : null;
    kiemTraQuyenLoi(percent, benefit);
    return this.chuyenTrangThai(don, 'da_dat', {
      deposit_paid: soTienDaDoiChieu,
      deposit_percent: percent,
      benefit,
    });
  }

  // Điểm vào cho scheduler; không chạy hoặc ghi vào CSDL thật trong phiên agent.
  async xuLyDonQuaHan(hienTai = new Date()): Promise<any[]> {
    if (!this.datPhongRepo.docDanhSachDatPhong) throw new Error('Repository chưa hỗ trợ danh sách đơn');
    if (!Number.isFinite(hienTai.getTime())) throw new RangeError('Thời điểm không hợp lệ');
    const results = [];
    for (const don of await this.datPhongRepo.docDanhSachDatPhong()) {
      if (!['cho_thanh_toan', 'cho_duyet_coc', 'da_dat'].includes(don.status)) continue;
      if (don.status !== 'cho_thanh_toan' && ![30, 100].includes(Number(don.deposit_percent ?? don.depositPercent))) {
        results.push({ bookingCode: don.booking_code || don.bookingCode, warning: 'Thiếu tỷ lệ thanh toán, cần quản lý xác minh' });
        continue;
      }
      let next;
      try {
        next = trangThaiQuaHan({
          status: don.status, checkIn: don.check_in || don.checkIn, checkOut: don.check_out || don.checkOut,
          createdAt: don.created_at || don.createdAt,
          depositPercent: Number(don.deposit_percent ?? don.depositPercent) as 30 | 100,
          benefit: don.benefit ?? null,
          tienTraTruoc: {
            tongTienDon: Number(don.total_price ?? don.totalPrice),
            tienCocDaTra: Number(don.deposit_paid ?? don.depositPaid),
          },
        }, hienTai);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        results.push({
          bookingCode: don.booking_code || don.bookingCode,
          warning: `Dữ liệu đơn không hợp lệ, cần quản lý xác minh: ${error.message}`,
        });
        continue;
      }
      if (next === don.status) continue;
      const extra = next === 'da_tra_phong' ? { completed_at: hienTai.toISOString() } : {
        cancelled_at: hienTai.toISOString(),
        cancellation_reason: next === 'no_show' ? 'Không đến sau 18:00, đơn cọc 30%' : 'Hết hạn giữ phòng 15 phút',
        refund_amount: 0, refund_status: 'khong_hoan',
      };
      results.push(await this.chuyenTrangThai(don, next, extra));
    }
    return results;
  }
}
