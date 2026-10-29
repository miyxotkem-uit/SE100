import { Module } from '@nestjs/common';
import { LuatDatPhongService } from './luat-dat-phong.service';
import { LuatHuyPhongService } from './luat-huy-phong.service';
import { LuatNhanVienService } from './luat-nhan-vien.service';
import { LuatQuanLyService } from './luat-quan-ly.service';

@Module({
  providers: [LuatDatPhongService, LuatHuyPhongService, LuatNhanVienService, LuatQuanLyService],
  exports: [LuatDatPhongService, LuatHuyPhongService, LuatNhanVienService, LuatQuanLyService],
})
export class LuatDatPhongModule {}
