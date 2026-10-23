import { Module } from '@nestjs/common';
import { LuatDatPhongService } from './luat-dat-phong.service';

@Module({
  providers: [LuatDatPhongService],
  exports: [LuatDatPhongService],
})
export class LuatDatPhongModule {}
