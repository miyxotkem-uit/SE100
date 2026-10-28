import { Module } from '@nestjs/common';
import { LuatDatPhongService } from './luat-dat-phong.service';
import { LuatHuyPhongService } from './luat-huy-phong.service';

@Module({
  providers: [LuatDatPhongService, LuatHuyPhongService],
  exports: [LuatDatPhongService, LuatHuyPhongService],
})
export class LuatDatPhongModule {}
