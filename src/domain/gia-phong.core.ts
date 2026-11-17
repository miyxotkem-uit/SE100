// BR-03: phụ thu tính riêng cho người lớn vượt tiêu chuẩn của từng phòng.
export const PHU_THU_NGUOI_LON_MOI_DEM = 100_000;

export function tinhPhuThuNguoiLonTheoPhong(cacPhong: readonly {
  readonly soNguoiLon: number;
  readonly sucChuaTieuChuan: number;
}[]): number {
  return cacPhong.reduce((tong, phong) =>
    tong + Math.max(0, phong.soNguoiLon - phong.sucChuaTieuChuan)
      * PHU_THU_NGUOI_LON_MOI_DEM, 0);
}
