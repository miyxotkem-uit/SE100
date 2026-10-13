import { useMemo, useState } from 'react'
import calendarIcon from '../assets/calendar.svg'
import minusIcon from '../assets/minus.svg'
import plusIcon from '../assets/plus.svg'
import arrowIcon from '../assets/arrow-up-right.svg'
import './RoomSearchForm.css'

const initialSearch = {
  checkIn: '2026-10-24',
  checkOut: '2026-10-25',
  adults: 4,
  children: 0,
}

function countNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0
  const start = new Date(`${checkIn}T00:00:00`)
  const end = new Date(`${checkOut}T00:00:00`)
  const days = Math.round((end - start) / 86_400_000)
  return Number.isFinite(days) ? Math.max(days, 0) : 0
}

function GuestStepper({ label, value, onChange }) {
  function adjust(amount) {
    onChange(Math.max(0, value + amount))
  }

  return (
    <div className="guest-stepper">
      <span className="guest-label">{label}</span>
      <button
        className="stepper-button"
        type="button"
        aria-label={`Giảm ${label.toLowerCase()}`}
        disabled={value === 0}
        onClick={() => adjust(-1)}
      >
        <img src={minusIcon} alt="" />
      </button>
      <output className="guest-count" aria-label={`${value} ${label.toLowerCase()}`}>
        {value}
      </output>
      <button
        className="stepper-button"
        type="button"
        aria-label={`Tăng ${label.toLowerCase()}`}
        onClick={() => adjust(1)}
      >
        <img src={plusIcon} alt="" />
      </button>
    </div>
  )
}

function DateField({ id, label, value, onChange, invalid = false }) {
  return (
    <label className={`date-field${invalid ? ' invalid' : ''}`} htmlFor={id}>
      <span className="field-label">{label}</span>
      <input id={id} type="date" value={value} onChange={onChange} />
    </label>
  )
}

export default function RoomSearchForm({ onSearch, initialValues, compact = false, isSearching = false }) {
  const [search, setSearch] = useState(() => ({ ...initialSearch, ...initialValues }))
  const [error, setError] = useState('')
  const nights = useMemo(
    () => countNights(search.checkIn, search.checkOut),
    [search.checkIn, search.checkOut],
  )

  function update(field, value) {
    setSearch((current) => ({ ...current, [field]: value }))
    setError('')
  }

  function submit(event) {
    event.preventDefault()
    setError('')
    if (!search.checkIn || !search.checkOut || search.checkOut <= search.checkIn) {
      setError('Ngày trả phòng phải lớn hơn ngày nhận phòng.')
      return
    }
    const today = new Date().toISOString().slice(0, 10)
    if (search.checkIn < today) {
      setError('Ngày nhận phòng không hợp lệ. Vui lòng chọn ngày từ hôm nay trở đi.')
      return
    }
    onSearch?.({ ...search, nights })
  }

  return (
    <form className={`availability-card${compact ? ' compact-search' : ''}`} onSubmit={submit}>
      <div className="search-heading">
        <img src={calendarIcon} alt="" />
        <h2>Bạn muốn nghỉ khi nào?</h2>
      </div>

      <div className="search-controls">
        <DateField
          id="check-in"
          label="Ngày nhận phòng"
          value={search.checkIn}
          invalid={error.includes('nhận phòng')}
          onChange={(event) => update('checkIn', event.target.value)}
        />
        <DateField
          id="check-out"
          label="Ngày trả phòng"
          value={search.checkOut}
          invalid={error.includes('trả phòng')}
          onChange={(event) => update('checkOut', event.target.value)}
        />

        <div className="guest-controls" aria-label="Số lượng khách">
          <GuestStepper
            label="Người lớn"
            value={search.adults}
            onChange={(value) => update('adults', value)}
          />
          <GuestStepper
            label="Trẻ em"
            value={search.children}
            onChange={(value) => update('children', value)}
          />
        </div>

        <div className="search-action">
          <button className="primary-button" type="submit" disabled={isSearching}>
            <span>{isSearching ? 'Đang tìm phòng…' : 'Tìm phòng'}</span>
            <img src={arrowIcon} alt="" />
          </button>
          <p className="search-summary">
            {nights} đêm · {search.adults} người lớn
          </p>
        </div>
      </div>

      {error && <p className="search-error" role="alert">{error}</p>}
      <p className="arrival-note">Nhận phòng 14:00 · Trả phòng 12:00 · Tuổi trẻ em miễn phí: [ĐIỀN SAU: X tuổi]</p>
    </form>
  )
}
