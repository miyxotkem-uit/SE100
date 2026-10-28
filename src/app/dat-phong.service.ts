import {
  LuatDatPhongService,
  DonHienCo,
  HieuLucDon,
  PhongDat,
  PhongTinhGia,
  BangGiaDatPhong,
  LuotGiuPhong,
} from '../domain/luat-dat-phong.service';

export interface IPhongRepository {
  docDanhSachPhong(): Promise<any[]>;
  docPhongTheoId(id: string | number): Promise<any>;
  docDanhSachPhongTheoIds?(ids: (string | number)[]): Promise<any[]>;
}

export interface IDatPhongRepository {
  docDatPhongTheoPhong(roomId: string | number): Promise<any[]>;
  luuDonDatPhong(don: any): Promise<any>;
  docDanhSachDatPhong?(): Promise<any[]>;
  docDatPhongTheoMa?(bookingCode: string): Promise<any>;
  capNhatTrangThai?(idOrCode: string, status: string, extra?: any): Promise<any>;
}

export interface TimKiemYeuCau {
  ngayNhan: string;
  ngayTra: string;
  soKhach: number;
  soPhong?: number;
  homNay?: string;
  hienTai?: Date;
}

export interface DatPhongYeuCau {
  roomId?: string | number;
  roomIds?: (string | number)[];
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  adultsCount?: number;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  guestNote?: string;
  paymentMethod?: string;
  depositPercent?: 30 | 100;
  receiptUrl?: string;
  status?: string;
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
    return records.map((r) => {
      let hieuLuc: HieuLucDon;
      const status = r.status || 'da_dat';

      if (status === 'da_dat' || status === 'daDat' || status === 'confirmed' || status === 'da_nhan_phong') {
        hieuLuc = { loai: 'daDat' };
      } else if (status === 'cho_thanh_toan' || status === 'choThanhToan' || status === 'pending') {
        const batDauGiu = r.created_at ? new Date(r.created_at) : new Date();
        hieuLuc = { loai: 'choThanhToan', batDauGiu };
      } else {
        hieuLuc = { loai: 'khac' };
      }

      return {
        maPhong: String(r.room_id || r.roomId),
        ngayNhan: r.check_in || r.checkIn,
        ngayTra: r.check_out || r.checkOut,
        hieuLuc,
      };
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
    const danhSachPhong = await this.phongRepo.docDanhSachPhong();

    // 3. Lọc phòng thỏa sức chứa và không bị trùng lịch
    const ketQua = [];
    for (const phong of danhSachPhong) {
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

    const loadedRooms = [];
    for (const rid of roomIds) {
      const phong = await this.phongRepo.docPhongTheoId(rid);
      if (!phong) {
        throw new Error(`Không tìm thấy phòng với mã ${rid}`);
      }
      loadedRooms.push(phong);
    }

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

    // 1. Kiểm tra ngày
    if (!this.luatService.kiemTraNgay(req.checkIn, req.checkOut, homNay)) {
      throw new Error('Khoảng ngày nhận - trả phòng không hợp lệ');
    }

    // 1b. Kiểm tra số điện thoại (10-11 số, bắt đầu từ số 0)
    const phoneClean = (req.guestPhone || '').trim().replace(/\s+/g, '');
    if (!/^0\d{9,10}$/.test(phoneClean)) {
      throw new Error('Số điện thoại không hợp lệ (phải có 10-11 chữ số và bắt đầu bằng số 0)');
    }

    // 2. Xác định danh sách phòng được chọn
    const rawIds = (req.roomIds && req.roomIds.length > 0)
      ? req.roomIds
      : (req.roomId !== undefined && req.roomId !== null ? [req.roomId] : []);
    const targetRoomIds = rawIds.map(String);

    if (targetRoomIds.length === 0) {
      throw new Error('Chưa chọn phòng đặt');
    }

    // 3. Đọc dữ liệu các phòng và kiểm tra tồn tại
    const loadedRooms: any[] = [];
    for (const rid of targetRoomIds) {
      const phong = await this.phongRepo.docPhongTheoId(rid);
      if (!phong) {
        throw new Error(`Không tìm thấy phòng với mã ${rid}`);
      }
      loadedRooms.push(phong);
    }

    // 4. Kiểm tra sức chứa (đơn phòng hoặc tổ hợp nhiều phòng)
    if (targetRoomIds.length > 1) {
      const danhSachPhongDat: PhongDat[] = loadedRooms.map((p) => ({
        maPhong: String(p.id),
        sucChuaToiDa: Number(p.max_guests || p.capacity || p.sucChua || 2),
      }));
      if (!this.luatService.kiemTraToHopPhong(danhSachPhongDat, req.guestsCount, targetRoomIds.length)) {
        throw new Error('Tổ hợp phòng không đủ sức chứa cho tổng số khách');
      }
    } else {
      const sucChua = Number(loadedRooms[0].max_guests || loadedRooms[0].capacity || loadedRooms[0].sucChua || 2);
      if (!this.luatService.kiemTraSucChua(req.guestsCount, sucChua)) {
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

    let surchargeTotal = 0;
    if (req.adultsCount !== undefined) {
      const totalStandard = loadedRooms.reduce((sum, p) => {
        const typeStandard = Number(String(p.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1]);
        return sum + Number(p.standard_guests || typeStandard || 2);
      }, 0);
      const extraAdults = Math.max(0, req.adultsCount - totalStandard);
      surchargeTotal = extraAdults * 100_000 * nights;
    }

    const totalPrice = totalRoomPrice + surchargeTotal;
    const depositPercent = req.depositPercent || 100;
    const depositPaid = depositPercent === 100 ? totalPrice : Math.round(totalPrice * depositPercent / 100);

    // 7. Lưu đơn đặt phòng qua tầng infra
    const donMoi = {
      bookingCode: `BK-${Date.now().toString().slice(-6)}`,
      roomId: String(primaryRoom.id),
      roomIds: targetRoomIds,
      guestName: req.guestName,
      guestPhone: req.guestPhone,
      guestEmail: req.guestEmail,
      guestNote: req.guestNote || '',
      checkIn: req.checkIn,
      checkOut: req.checkOut,
      guestsCount: req.guestsCount,
      roomPrice,
      nights,
      totalPrice,
      depositPaid,
      depositPercent,
      paymentMethod: req.paymentMethod || 'vnpay',
      receiptUrl: req.receiptUrl || null,
      status: req.status || (req.paymentMethod === 'bank' ? 'cho_thanh_toan' : 'da_dat'),
    };

    return await this.datPhongRepo.luuDonDatPhong(donMoi);
  }
}
