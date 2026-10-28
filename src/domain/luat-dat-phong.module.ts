import { Module } from '@nestjs/common';
import { LuatDatPhongService } from './luat-dat-phong.service';
import { LuatHuyPhongService } from './luat-huy-phong.service';
import { LuatNhanVienService } from './luat-nhan-vien.service';

@Module({
  providers: [LuatDatPhongService, LuatHuyPhongService, LuatNhanVienService],
  exports: [LuatDatPhongService, LuatHuyPhongService, LuatNhanVienService],
})
export class LuatDatPhongModule {}
