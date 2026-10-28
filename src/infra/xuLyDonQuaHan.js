// Điểm vào cho scheduler bên ngoài. Chạy build trước; không tự khởi động theo import.
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');
const { DatPhongRepository } = require('./datPhongRepository');
const { PhongRepository } = require('./phongRepository');

async function xuLyDonQuaHan() {
  const app = new DatPhongUseCase(new LuatDatPhongService(), new PhongRepository(), new DatPhongRepository());
  return app.xuLyDonQuaHan();
}
if (require.main === module) {
  xuLyDonQuaHan().then(results => console.log(JSON.stringify(results, null, 2))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { xuLyDonQuaHan };
