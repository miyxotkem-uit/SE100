// Chỉ thay query API bằng bộ nhớ. App, domain và repository đều là mã thật.
// Phải nạp bộ đôi trước repository để không đọc .env hoặc kết nối Supabase thật.
require('./supabase-memory.cjs');
const { supabase } = require('../../src/infra/supabaseClient');
const { DatPhongRepository } = require('../../src/infra/datPhongRepository');
const { PhongRepository } = require('../../src/infra/phongRepository');
const { HuyPhongRepository } = require('../../src/infra/huyPhongRepository');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');
const { HuyPhongUseCase } = require('../../dist/app/huy-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { LuatHuyPhongService } = require('../../dist/domain/luat-huy-phong.service');

const BAT_DAU = '2026-11-01T10:00:00+07:00';
function yeuCauDat(thayDoi = {}) {
  return {
    roomId: 'nook1', checkIn: '2026-11-10', checkOut: '2026-11-12',
    guestsCount: 2, adultsCount: 2, guestName: 'KH-01',
    guestPhone: '0900000000', guestEmail: 'kh01@example.invalid',
    depositPercent: 30, paymentMethod: 'vnpay', benefit: null,
    homNay: '2026-11-01', hienTai: new Date(BAT_DAU), ...thayDoi,
  };
}

// Mỗi ca bắt đầu bằng kho rỗng, không phụ thuộc ca chạy trước hay đồng hồ máy.
// Các file .test.js được node --test chạy trong process riêng; không bật concurrency
// cho các ca cùng file dùng chung bộ nhớ này.
async function taoBoKiemThu() {
  await supabase.from('bookings').delete();
  const datRepo = new DatPhongRepository();
  const huyRepo = new HuyPhongRepository();
  const app = new DatPhongUseCase(new LuatDatPhongService(), new PhongRepository(), datRepo);
  const huy = new HuyPhongUseCase(new LuatHuyPhongService(), huyRepo);
  return {
    app, huy, datRepo, huyRepo,
    async gieoDon(thayDoi = {}) {
      const { data, error } = await supabase.from('bookings').insert([{
        booking_code: 'BK-LUAT-01', room_id: 'nook1', room_ids: ['nook1'],
        check_in: '2026-11-10', check_out: '2026-11-12',
        created_at: new Date(BAT_DAU).toISOString(), status: 'da_dat',
        deposit_percent: 30, deposit_paid: 720_000, total_price: 2_400_000,
        benefit: null, payment_method: 'vnpay', guests_count: 2,
        ...thayDoi,
      }]).select().single();
      if (error) throw new Error(error.message);
      return data;
    },
    async phongTrong(hienTai = new Date(BAT_DAU)) {
      return app.timKiemPhongTrong({
        ngayNhan: '2026-11-10', ngayTra: '2026-11-12', soKhach: 2,
        homNay: '2026-11-01', hienTai,
      });
    },
  };
}
module.exports = { BAT_DAU, yeuCauDat, taoBoKiemThu };
