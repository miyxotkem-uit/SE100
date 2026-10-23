import { LuatDatPhongService, DonHienCo, HieuLucDon } from '../domain/luat-dat-phong.service';

export interface IPhongRepository {
  docDanhSachPhong(): Promise<any[]>;
  docPhongTheoId(id: string | number): Promise<any>;
}

export interface IDatPhongRepository {
  docDatPhongTheoPhong(roomId: string | number): Promise<any[]>;
  luuDonDatPhong(don: any): Promise<any>;
}

export interface TimKiemYeuCau {
  ngayNhan: string;
  ngayTra: string;
  soKhach: number;
  homNay?: string;
  hienTai?: Date;
}

export interface DatPhongYeuCau {
  roomId: string | number;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  guestNote?: string;
  paymentMethod?: string;
  homNay?: string;
  hienTai?: Date;
}

export class DatPhongUseCase {
  constructor(
    private readonly luatService: LuatDatPhongService,
    private readonly phongRepo: IPhongRepository,
    private readonly datPhongRepo: IDatPhongRepository,
  ) {}

  /**
   * Ánh xạ danh sách bản ghi đặt phòng thô từ infra sang cấu trúc DonHienCo của domain
   */
  private anhXaDonHienCo(records: any[]): DonHienCo[] {
    return records.map((r) => {
      let hieuLuc: HieuLucDon;
      const status = r.status || 'da_dat';

      if (status === 'da_dat' || status === 'daDat' || status === 'confirmed') {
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
      const sucChua = Number(phong.capacity || phong.sucChua || 2);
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
   * UC-02 & UC-03: Thực hiện đặt phòng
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

    // 2. Kiểm tra phòng tồn tại và sức chứa
    const phong = await this.phongRepo.docPhongTheoId(req.roomId);
    if (!phong) {
      throw new Error(`Không tìm thấy phòng với mã ${req.roomId}`);
    }

    const sucChua = Number(phong.capacity || phong.sucChua || 2);
    if (!this.luatService.kiemTraSucChua(req.guestsCount, sucChua)) {
      throw new Error('Số khách vượt quá sức chứa tối đa của phòng');
    }

    // 3. Kiểm tra trùng lịch
    const cacDon = await this.datPhongRepo.docDatPhongTheoPhong(req.roomId);
    const cacDonHienCo = this.anhXaDonHienCo(cacDon);

    const biTrung = this.luatService.coTrungLich(
      String(req.roomId),
      req.checkIn,
      req.checkOut,
      cacDonHienCo,
      hienTai,
    );

    if (biTrung) {
      throw new Error('Phòng đã được đặt hoặc đang được giữ chỗ trong khoảng thời gian này');
    }

    // 4. Tính toán số đêm và tiền
    const checkInDate = new Date(`${req.checkIn}T00:00:00.000Z`);
    const checkOutDate = new Date(`${req.checkOut}T00:00:00.000Z`);
    const nights = Math.max(1, Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (24 * 3600 * 1000)));
    const roomPrice = Number(phong.price || phong.gia || 0);
    const totalPrice = roomPrice * nights;

    // 5. Lưu đơn đặt phòng qua tầng infra
    const donMoi = {
      bookingCode: `BK-${Date.now().toString().slice(-6)}`,
      roomId: String(req.roomId),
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
      paymentMethod: req.paymentMethod || 'vnpay',
      status: 'da_dat',
    };

    return await this.datPhongRepo.luuDonDatPhong(donMoi);
  }
}
