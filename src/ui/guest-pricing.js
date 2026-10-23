const EXTRA_ADULT_FEE = 100_000
const CHILD_FEE = 100_000

export function getRoomCapacity(rooms = []) {
  return rooms.reduce((totals, room) => {
    const typeStandard = Number(String(room.type || '').match(/tiêu chuẩn\s*(\d+)/i)?.[1])
    totals.standard += Number(room.standard_guests) || typeStandard || 2
    totals.maximum += Number(room.max_guests ?? room.capacity) || 0
    return totals
  }, { standard: 0, maximum: 0 })
}

export function getGuestSurcharge(rooms = [], adults = 0, children = []) {
  const { standard } = getRoomCapacity(rooms)
  const extraAdults = Math.max(0, Number(adults) - standard)
  let freeYoungChildUsed = false
  const childBreakdown = children.reduce((totals, child) => {
    const age = Number(child.age)
    if (child.age === '' || !Number.isInteger(age)) return totals
    if (age < 6 && !freeYoungChildUsed) {
      freeYoungChildUsed = true
      return totals
    }
    if (age < 12) totals.child += CHILD_FEE
    else totals.teen += EXTRA_ADULT_FEE
    return totals
  }, { child: 0, teen: 0 })

  return {
    extraAdults,
    adultFee: extraAdults * EXTRA_ADULT_FEE,
    childFee: childBreakdown.child,
    teenFee: childBreakdown.teen,
    total: extraAdults * EXTRA_ADULT_FEE + childBreakdown.child + childBreakdown.teen,
  }
}
