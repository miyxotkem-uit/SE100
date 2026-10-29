import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { LuatQuanLyCore } from './luat-quan-ly.core';
export * from './luat-quan-ly.core';

@Injectable()
export class LuatQuanLyService extends LuatQuanLyCore {
  sinhMaSmartLock(maDon: string, maPhong: string): string {
    if (!maDon.trim() || !maPhong.trim()) {
      throw new RangeError('Mã đơn hoặc mã phòng không hợp lệ');
    }
    return String(randomInt(10_000_000, 100_000_000));
  }
}
