import { Module } from '@nestjs/common';
import { LuatDatPhongService } from './luat-dat-phong.service';
import { LuatHuyPhongService } from './luat-huy-phong.service';
import { LuatQuanLyService } from './luat-quan-ly.service';

@Module({
  providers: [LuatDatPhongService, LuatHuyPhongService, LuatQuanLyService],
  exports: [LuatDatPhongService, LuatHuyPhongService, LuatQuanLyService],
})
export class LuatDatPhongModule {}
