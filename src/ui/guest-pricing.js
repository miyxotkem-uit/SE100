import { tinhPhuThuNguoiLonTheoPhong } from '../domain/gia-phong.core.ts'

function standard(room) {
  const fromType = Number(String(room.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
  return Number(room.standard_guests) || fromType || 2
}

function maximum(room) {
  return Number(room.max_guests ?? room.capacity) || 0
}

export function getRoomCapacity(rooms = []) {
  return rooms.reduce((totals, room) => {
    totals.standard += standard(room)
    totals.maximum += maximum(room)
    return totals
  }, { standard: 0, maximum: 0 })
}

// Gợi ý phân bổ ban đầu; khách có thể sửa từng phòng trước khi xác nhận.
export function suggestRoomGuests(rooms, adults, children) {
  const result = rooms.map((room) => ({ roomId: room.id, adults: 0, children: 0 }))
  let remainingAdults = adults
  let remainingChildren = children
  // Mỗi phòng được chọn phải có ít nhất một khách trước khi lấp mức tiêu chuẩn.
  for (let i = 0; i < rooms.length; i += 1) {
    if (remainingAdults > 0 && maximum(rooms[i]) > 0) {
      result[i].adults += 1
      remainingAdults -= 1
    } else if (remainingChildren > 0 && maximum(rooms[i]) > 0) {
      result[i].children += 1
      remainingChildren -= 1
    }
  }
  for (let i = 0; i < rooms.length; i += 1) {
    const count = Math.min(remainingAdults, Math.max(0, standard(rooms[i]) - result[i].adults),
      Math.max(0, maximum(rooms[i]) - result[i].adults - result[i].children))
    result[i].adults += count
    remainingAdults -= count
  }
  for (let i = 0; i < rooms.length; i += 1) {
    const count = Math.min(remainingChildren, Math.max(0, maximum(rooms[i]) - result[i].adults - result[i].children))
    result[i].children += count
    remainingChildren -= count
  }
  for (let i = 0; i < rooms.length; i += 1) {
    const count = Math.min(remainingAdults, Math.max(0, maximum(rooms[i]) - result[i].adults - result[i].children))
    result[i].adults += count
    remainingAdults -= count
  }
  return result
}

export function calculateBookingPrice(rooms, allocations, adults, children, nights) {
  if (!Array.isArray(rooms) || rooms.length === 0 || !Array.isArray(allocations) || allocations.length !== rooms.length
    || !Number.isSafeInteger(nights) || nights < 1 || !Number.isSafeInteger(adults) || adults < 1
    || !Number.isSafeInteger(children) || children < 0) throw new RangeError('Thông tin khách hoặc phòng không hợp lệ')
  const roomIds = new Set()
  let allocatedAdults = 0
  let allocatedChildren = 0
  const perRoom = rooms.map((room, index) => {
    const allocation = allocations[index]
    if (!room.id || roomIds.has(room.id) || allocation?.roomId !== room.id
      || !Number.isSafeInteger(allocation.adults) || allocation.adults < 0
      || !Number.isSafeInteger(allocation.children) || allocation.children < 0
      || allocation.adults + allocation.children < 1
      || allocation.adults + allocation.children > maximum(room)) {
      throw new RangeError(`Phân bổ khách của ${room.name || room.id} không hợp lệ hoặc vượt sức chứa`)
    }
    roomIds.add(room.id)
    allocatedAdults += allocation.adults
    allocatedChildren += allocation.children
    const price = Number(room.price)
    if (!Number.isSafeInteger(price) || price < 0) throw new RangeError('Giá phòng không hợp lệ')
    return { roomId: room.id, adults: allocation.adults, children: allocation.children,
      standardGuests: standard(room), maximumGuests: maximum(room), price }
  })
  if (allocatedAdults !== adults || allocatedChildren !== children) {
    throw new RangeError(`Cần phân bổ đủ ${adults} người lớn và ${children} trẻ em vào các phòng`)
  }
  const roomTotal = perRoom.reduce((sum, room) => sum + room.price, 0) * nights
  const surchargePerNight = tinhPhuThuNguoiLonTheoPhong(perRoom.map((room) => ({
    soNguoiLon: room.adults, sucChuaTieuChuan: room.standardGuests,
  })))
  const surchargeTotal = surchargePerNight * nights
  const total = roomTotal + surchargeTotal
  if (![roomTotal, surchargeTotal, total].every(Number.isSafeInteger)) throw new RangeError('Số tiền vượt giới hạn tính toán')
  return { roomTotal, surchargePerNight, surchargeTotal, total, perRoom }
}
