const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatPhongUseCase } = require('../../dist/app/dat-phong.service');
const { LuatDatPhongService } = require('../../dist/domain/luat-dat-phong.service');

const PHONE = '0901234567';
const CODE = '11111111-1111-4111-8111-111111111111';
const request = {
  roomId: 'td02-room', checkIn: '2026-11-20', checkOut: '2026-11-22',
  guestsCount: 2, guestName: 'Khach kiem thu', guestPhone: '090 123 4567',
  guestEmail: 'guest@example.test', homNay: '2026-11-09',
  hienTai: new Date('2026-11-09T02:00:00Z'),
};

function fixture({ count = 2, countError, saveError } = {}) {
  const counted = [];
  const saved = [];
  const app = new DatPhongUseCase(new LuatDatPhongService(), {
    async docPhongTheoId() { return { duLieu: { id: 'td02-room', capacity: 4, price: 500000 }, thoiDiemTai: request.hienTai }; },
  }, {
    async docDatPhongTheoPhong() { return []; },
    async demDonMoTheoSoDienThoai(phone) {
      counted.push(phone);
      if (countError) throw countError;
      return count;
    },
    async luuDonDatPhong(record) {
      saved.push(record);
      if (saveError) throw saveError;
      return { ...record, id: 'offline-booking' };
    },
  });
  return { app, counted, saved };
}

test('TD-02 Use Case: chuẩn hóa SĐT, đọc số đếm và lưu một đơn khi đang có 2', async () => {
  const { app, counted, saved } = fixture();
  const result = await app.datPhong(request);
  assert.deepEqual(counted, [PHONE]);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].guestPhone, PHONE);
  assert.equal(result.id, 'offline-booking');
  assert.equal(result.status, 'cho_thanh_toan');
});

for (const count of [3, 4]) {
  for (const adminOverrideCode of [undefined, ' \t\n']) {
    test(`TD-02 Use Case: ${count} đơn mở, thiếu mã thì từ chối trước khi lưu (${JSON.stringify(adminOverrideCode)})`, async () => {
      const { app, counted, saved } = fixture({ count });
      await assert.rejects(app.datPhong({ ...request, adminOverrideCode }), /tối đa 3 đơn đang mở/);
      assert.deepEqual(counted, [PHONE]);
      assert.equal(saved.length, 0);
    });
  }
}

test('TD-02 Use Case: chuyển mã đã trim cùng SĐT xuống repository để CSDL xác minh', async () => {
  const { app, saved } = fixture({ count: 3 });
  await app.datPhong({ ...request, adminOverrideCode: ` \t${CODE}\n ` });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].guestPhone, PHONE);
  assert.equal(saved[0].adminOverrideCode, CODE);
  assert.equal(saved[0].adminOverrideBy, undefined);
  assert.equal(saved[0].adminOverrideReason, undefined);
  assert.equal(saved[0].adminOverrideAt, undefined);
});

test('TD-02 Use Case: dưới hạn mức không chuyển mã không cần dùng', async () => {
  const { app, saved } = fixture();
  await app.datPhong({ ...request, adminOverrideCode: CODE });
  assert.equal(saved[0].adminOverrideCode, undefined);
});

test('TD-02 Use Case: lỗi đếm không cho lưu hoặc mặc định số đếm bằng 0', async () => {
  const error = new Error('offline-count-error');
  const { app, saved } = fixture({ countError: error });
  await assert.rejects(app.datPhong(request), (received) => received === error);
  assert.equal(saved.length, 0);
});

test('TD-02 Use Case: số đếm không hợp lệ không cho lưu', async () => {
  const { app, saved } = fixture({ count: -1 });
  await assert.rejects(app.datPhong(request), /Số đơn đang mở không hợp lệ/);
  assert.equal(saved.length, 0);
});

for (const message of ['TD02_INVALID_CODE: Mã duyệt không hợp lệ hoặc đã được sử dụng', 'TD02_LIMIT_3: Mỗi khách chỉ được có tối đa 3 đơn đang mở']) {
  test(`TD-02 Use Case: truyền lỗi CSDL lên, không báo tạo thành công (${message.split(':')[0]})`, async () => {
    const error = new Error(message);
    const { app, saved } = fixture({ count: 3, saveError: error });
    await assert.rejects(app.datPhong({ ...request, adminOverrideCode: CODE }), (received) => received === error);
    assert.equal(saved.length, 1);
  });
}

// Kiểm cả Use Case, Domain và repository thật; chỉ query API là bộ đôi bộ nhớ.
async function repositoryFixture(openCount) {
  const { taoBoKiemThu, yeuCauDat } = require('../support/luat-fixture.cjs');
  const { supabase } = require('../../src/infra/supabaseClient');
  const { app } = await taoBoKiemThu();
  const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
  const rows = [
    ...Array.from({ length: openCount }, (_, i) => ({ booking_code: `OPEN-${i}`, status: 'da_dat' })),
    ...['da_huy', 'da_tra_phong', 'no_show'].map((status) => ({ booking_code: status, status })),
    { booking_code: 'EXPIRED', status: 'cho_thanh_toan', created_at: ago(60), receipt_url: ' \t\n ' },
  ].map((row) => ({ guest_phone: PHONE, ...row }));
  await supabase.from('bookings').insert(rows);
  return { app, supabase, input: yeuCauDat({ guestPhone: '090 123 4567' }), beforeCount: rows.length };
}

test('TD-02 tích hợp repository: bỏ trạng thái kết thúc/hold hết hạn, tạo đơn thứ 3 với SĐT chuẩn hóa', async () => {
  const { app, input } = await repositoryFixture(2);
  const result = await app.datPhong(input);
  assert.equal(result.guest_phone, PHONE);
  assert.equal(result.status, 'cho_thanh_toan');
});

test('TD-02 tích hợp repository: có 3 đơn mở thì không ghi đơn thứ 4', async () => {
  const { app, input, supabase, beforeCount } = await repositoryFixture(3);
  await assert.rejects(app.datPhong(input), /tối đa 3 đơn đang mở/);
  const { data } = await supabase.from('bookings').select();
  assert.equal(data.length, beforeCount);
});

test('TD-02 tích hợp repository: mã đã trim đi hết Use Case tới cột admin_override_code', async () => {
  const { app, input } = await repositoryFixture(3);
  const result = await app.datPhong({ ...input, adminOverrideCode: ` ${CODE}\n` });
  assert.equal(result.guest_phone, PHONE);
  assert.equal(result.admin_override_code, CODE);
  // Bộ đôi query không giả lập trigger; tiêu mã và dấu duyệt được kiểm bằng SQL riêng.
});
