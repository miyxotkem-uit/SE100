const test = require('node:test');
const assert = require('node:assert/strict');
const { taoBoKiemThu, yeuCauDat } = require('../support/luat-fixture.cjs');

test('BR-03 DatPhongUseCase: trẻ em tính vào sức chứa từng phòng nhưng không tính phụ thu', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat({
    roomIds: ['nook1', 'nook2'],
    rooms: [
      { roomId: 'nook1', soNguoiLon: 2, soTreEm: 1 },
      { roomId: 'nook2', soNguoiLon: 2, soTreEm: 0 },
    ],
    checkOut: '2026-11-11',
    guestsCount: 5,
    adultsCount: 4,
    depositPercent: 30,
  }));

  assert.equal(Number(don.total_price), 2_600_000);
  assert.equal(Number(don.deposit_paid), 0);
});

test('BR-03 DatPhongUseCase: từ chối phân bổ phòng vượt sức chứa hoặc sai tổng khách', async () => {
  const f = await taoBoKiemThu();
  await assert.rejects(
    () => f.app.datPhong(yeuCauDat({
      roomIds: ['nook1', 'nook2'],
      rooms: [
        { roomId: 'nook1', soNguoiLon: 3, soTreEm: 1 },
        { roomId: 'nook2', soNguoiLon: 1, soTreEm: 0 },
      ],
      checkOut: '2026-11-11',
      guestsCount: 5,
      adultsCount: 4,
    })),
    /sức chứa/,
  );

  await assert.rejects(
    () => f.app.datPhong(yeuCauDat({
      roomIds: ['nook1', 'nook2'],
      rooms: [
        { roomId: 'nook1', soNguoiLon: 2, soTreEm: 0 },
        { roomId: 'nook2', soNguoiLon: 1, soTreEm: 0 },
      ],
      checkOut: '2026-11-11',
      guestsCount: 4,
      adultsCount: 3,
    })),
    /Tổng số khách/,
  );
});

test('BR-03 DatPhongUseCase: combo hai phòng thiếu cả rooms lẫn adultsCount bị từ chối và không ghi đơn', async (t) => {
  const f = await taoBoKiemThu();
  const luuDon = t.mock.method(f.datRepo, 'luuDonDatPhong');

  await assert.rejects(
    () => f.app.datPhong(yeuCauDat({
      roomId: undefined,
      roomIds: ['nook1', 'nook2'],
      adultsCount: undefined,
      checkOut: '2026-11-11',
      guestsCount: 4,
    })),
    /Cần phân bổ số người lớn theo từng phòng/,
  );
  assert.equal(luuDon.mock.callCount(), 0);
});

test('BR-03 DatPhongUseCase: combo hợp lệ chỉ gửi rooms tự suy ra roomIds, guestsCount và phụ thu từng phòng', async () => {
  const f = await taoBoKiemThu();
  const don = await f.app.datPhong(yeuCauDat({
    roomId: undefined,
    roomIds: undefined,
    guestsCount: undefined,
    adultsCount: undefined,
    rooms: [
      { roomId: 'nook2', soNguoiLon: 1, soTreEm: 0 },
      { roomId: 'nook1', soNguoiLon: 3, soTreEm: 0 },
    ],
    checkOut: '2026-11-11',
    depositPercent: 30,
  }));

  assert.equal(don.room_id, 'nook2');
  assert.deepEqual(don.room_ids, ['nook2', 'nook1']);
  assert.equal(don.guests_count, 4);
  assert.equal(Number(don.total_price), 2_700_000);
});

test('BR-03 DatPhongUseCase: từ chối khi rooms lệch tập mã roomIds hoặc lệch guestsCount, không ghi đơn', async (t) => {
  const f = await taoBoKiemThu();
  const luuDon = t.mock.method(f.datRepo, 'luuDonDatPhong');

  await assert.rejects(
    () => f.app.datPhong(yeuCauDat({
      roomId: undefined,
      roomIds: ['nook1'],
      guestsCount: undefined,
      adultsCount: undefined,
      rooms: [
        { roomId: 'nook1', soNguoiLon: 2, soTreEm: 0 },
        { roomId: 'nook2', soNguoiLon: 1, soTreEm: 0 },
      ],
      checkOut: '2026-11-11',
    })),
    /không khớp danh sách phòng/,
  );

  await assert.rejects(
    () => f.app.datPhong(yeuCauDat({
      roomId: undefined,
      roomIds: ['nook1', 'nook2'],
      guestsCount: 5,
      adultsCount: undefined,
      rooms: [
        { roomId: 'nook1', soNguoiLon: 2, soTreEm: 0 },
        { roomId: 'nook2', soNguoiLon: 2, soTreEm: 0 },
      ],
      checkOut: '2026-11-11',
    })),
    /Tổng số khách/,
  );

  assert.equal(luuDon.mock.callCount(), 0);
});
