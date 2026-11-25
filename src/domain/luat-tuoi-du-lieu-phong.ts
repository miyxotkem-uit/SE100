export const LOI_DU_LIEU_PHONG_CU = 'Dữ liệu phòng đã cũ hơn 1 giờ, chưa thể xác nhận đơn. Vui lòng thử lại sau khi dữ liệu phòng được cập nhật.';

const MOT_GIO_MS = 60 * 60 * 1000;

export function danhGiaTuoiDuLieuPhong(fetchedAt: Date, now: Date): {
  tuoiMs: number;
  conDungDuoc: boolean;
} {
  const thoiDiemTai = fetchedAt instanceof Date ? fetchedAt.getTime() : NaN;
  if (!Number.isFinite(thoiDiemTai)) throw new RangeError('Thời điểm tải phòng không hợp lệ');

  const hienTai = now instanceof Date ? now.getTime() : NaN;
  if (!Number.isFinite(hienTai)) throw new RangeError('Thời điểm hiện tại không hợp lệ');

  if (thoiDiemTai > hienTai) throw new RangeError('Thời điểm tải phòng nằm sau thời điểm hiện tại');

  const tuoiMs = hienTai - thoiDiemTai;
  return { tuoiMs, conDungDuoc: tuoiMs <= MOT_GIO_MS };
}
