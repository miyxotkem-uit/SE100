import {
  LuatHuyPhongService,
  YeuCauHuyPhong,
  ThongTinTaiKhoanHoan,
  KetQuaHuyPhong,
  TaiKhoanHoanDaNhan,
} from "../domain/luat-huy-phong.service";
import { tienCocDaXacMinh } from "../domain/chinh-sach-dat-phong";

export interface IHuyPhongRepository {
  docThongTinHuyPhong(bookingCode: string): Promise<any>;
  xacNhanHuyPhong(
    bookingCode: string,
    options?: { reason?: string; refundAmount?: number; deduction?: number },
  ): Promise<any>;
  capNhatTaiKhoanHoanTien(
    bookingCode: string,
    options: { bank: string; accountNumber: string; accountHolder: string },
  ): Promise<any>;
  hoanTatHoanTien(
    bookingCode: string,
    options?: { transactionCode?: string; completedAt?: string; note?: string },
  ): Promise<any>;
}

export interface YeuCauHuyDonApp {
  bookingCode: string;
  reason?: string;
  thoiDiemHuy?: Date;
}

export interface YeuCauCapNhatTaiKhoanApp {
  bookingCode: string;
  bank: string;
  accountNumber: string;
  accountHolder: string;
}

export class HuyPhongUseCase {
  constructor(
    private readonly luatService: LuatHuyPhongService,
    private readonly huyPhongRepo: IHuyPhongRepository,
  ) {}

  /**
   * Đọc thông tin chi tiết đơn hủy và tính toán trước mức hoàn cọc theo BR-01
   */
  async layThongTinHuy(
    bookingCode: string,
    thoiDiem: Date = new Date(),
  ): Promise<any> {
    const thongTin = await this.huyPhongRepo.docThongTinHuyPhong(bookingCode);
    if (!thongTin) {
      throw new Error(`Không tìm thấy đơn đặt phòng với mã ${bookingCode}`);
    }

    if (
      ["cho_thanh_toan", "cho_duyet_coc", "da_dat"].includes(thongTin.status)
    ) {
      const depositPaid = tienCocDaXacMinh(thongTin.status, Number(thongTin.depositPaid || 0));
      try {
        const tiLe =
          ["cho_thanh_toan", "cho_duyet_coc"].includes(thongTin.status)
            ? 0
            : this.luatService.tinhTiLeHoanCoc(thongTin.checkIn, thoiDiem);
        const { tienHoan, tienKhauTru } = this.luatService.tinhTienHoan(
          depositPaid,
          tiLe,
        );
        const eligible = this.luatService.kiemTraDuocPhepHuy(
          thongTin.status || "da_dat",
          thoiDiem,
          thongTin.checkIn,
        );

        return {
          ...thongTin,
          refundRate: tiLe,
          refundAmount: tienHoan,
          deduction: tienKhauTru,
          eligibleForCancellation: eligible,
        };
      } catch {
        return {
          ...thongTin,
          eligibleForCancellation: false,
        };
      }
    }

    return thongTin;
  }

  /**
   * Xác nhận hủy phòng theo quy tắc nghiệp vụ BR-01 và cập nhật CSDL Supabase
   */
  async xacNhanHuyPhong(req: YeuCauHuyDonApp): Promise<any> {
    const thoiDiem = req.thoiDiemHuy || new Date();
    const thongTin = await this.huyPhongRepo.docThongTinHuyPhong(
      req.bookingCode,
    );
    if (!thongTin) {
      throw new Error(`Không tìm thấy đơn đặt phòng với mã ${req.bookingCode}`);
    }

    // Áp dụng luật domain huyDon (BR-01)
    const yeuCauDomain: YeuCauHuyPhong = {
      maDon: req.bookingCode,
      trangThaiHienTai: thongTin.status || "da_dat",
      ngayNhan: thongTin.checkIn,
      ngayTra: thongTin.checkOut,
      tienCocDaTra: Number(thongTin.depositPaid || 0),
      thoiDiemHuy: thoiDiem,
    };

    const ketQuaDomain: KetQuaHuyPhong = this.luatService.huyDon(yeuCauDomain);

    // Lưu trạng thái hủy vào CSDL qua tầng infra
    return await this.huyPhongRepo.xacNhanHuyPhong(req.bookingCode, {
      reason: req.reason || "Khách yêu cầu hủy qua giao diện trực tuyến",
      refundAmount: ketQuaDomain.tienHoan,
      deduction: ketQuaDomain.tienKhauTru,
    });
  }

  /**
   * Tiếp nhận và cập nhật thông tin tài khoản ngân hàng thụ hưởng nhận hoàn cọc
   */
  async capNhatTaiKhoanHoan(req: YeuCauCapNhatTaiKhoanApp): Promise<any> {
    const thongTin = await this.huyPhongRepo.docThongTinHuyPhong(
      req.bookingCode,
    );
    if (!thongTin) {
      throw new Error(`Không tìm thấy đơn đặt phòng với mã ${req.bookingCode}`);
    }

    const taiKhoan: ThongTinTaiKhoanHoan = {
      nganHang: req.bank,
      soTaiKhoan: req.accountNumber,
      chuTaiKhoan: req.accountHolder,
    };

    // Kiểm tra tính hợp lệ qua domain
    if (!this.luatService.kiemTraTaiKhoanHoan(taiKhoan)) {
      throw new Error(
        "Thông tin tài khoản không hợp lệ (số tài khoản từ 6-20 chữ số, ngân hàng và tên chủ tài khoản không được để trống)",
      );
    }

    if (
      thongTin.status !== "da_huy" &&
      thongTin.rawBooking?.status !== "da_huy"
    ) {
      throw new RangeError("Không thể tiếp nhận tài khoản hoàn tiền");
    }
    if (thongTin.refundStatus !== "cho_cap_nhat_tai_khoan") {
      throw new RangeError("Không thể tiếp nhận tài khoản hoàn tiền");
    }

    const ketQuaTiepNhan: TaiKhoanHoanDaNhan =
      this.luatService.tiepNhanTaiKhoanHoan(
        "chuaNhan",
        taiKhoan,
        Number(thongTin.refundAmount),
      );

    // Cập nhật CSDL qua tầng infra
    return await this.huyPhongRepo.capNhatTaiKhoanHoanTien(req.bookingCode, {
      bank: ketQuaTiepNhan.taiKhoan.nganHang,
      accountNumber: ketQuaTiepNhan.taiKhoan.soTaiKhoan,
      accountHolder: ketQuaTiepNhan.taiKhoan.chuTaiKhoan,
    });
  }

  /**
   * Xác nhận hoàn tất chuyển tiền hoàn cọc (dành cho quản lý/chủ nhà)
   */
  async xacNhanHoanTienXong(
    bookingCode: string,
    options?: { transactionCode?: string; note?: string },
  ): Promise<any> {
    // #221: mã giao dịch do quản lý nhập, không tự sinh mã giả.
    return await this.huyPhongRepo.hoanTatHoanTien(bookingCode, {
      transactionCode: options?.transactionCode?.trim() ?? "",
      completedAt: new Date().toISOString(),
      note: options?.note || "Hoàn tất giao dịch chuyển tiền hoàn cọc",
    });
  }
}
