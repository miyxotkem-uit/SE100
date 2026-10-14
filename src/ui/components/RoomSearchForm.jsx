import { useEffect, useMemo, useRef, useState } from 'react'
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

function toISODate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseISODate(value) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function addDays(value, count) {
  const date = parseISODate(value)
  if (!date || Number.isNaN(date.getTime())) return toISODate(new Date())
  date.setDate(date.getDate() + count)
  return toISODate(date)
}

function formatDate(value) {
  const date = parseISODate(value)
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)
    : ''
}

function GuestStepper({ label, value, onChange, min = 0 }) {
  function adjust(amount) {
    onChange(Math.max(min, value + amount))
  }

  return (
    <div className="guest-stepper">
      <span className="guest-label">{label}</span>
      <button
        className="stepper-button"
        type="button"
        aria-label={`Giảm ${label.toLowerCase()}`}
        disabled={value <= min}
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

function DateField({ id, label, value, onChange, min, invalid = false }) {
  const fieldRef = useRef(null)
  const today = toISODate(new Date())
  const [open, setOpen] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const firstDate = parseISODate(value && (!min || value >= min) ? value : min || today)
    return new Date(firstDate.getFullYear(), firstDate.getMonth(), 1)
  })
  const minimumDate = parseISODate(min || today)
  const minimumYear = minimumDate.getFullYear()

  useEffect(() => {
    if (open) {
      const firstDate = parseISODate(value && (!min || value >= min) ? value : min || today)
      setVisibleMonth(new Date(firstDate.getFullYear(), firstDate.getMonth(), 1))
    }
  }, [open, value, min, today])

  useEffect(() => {
    if (!open) return undefined

    function closeOnOutsideClick(event) {
      if (!fieldRef.current?.contains(event.target)) setOpen(false)
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth()
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
  const days = Array.from({ length: 42 }, (_, index) => new Date(year, month, index - firstWeekday + 1))
  const canMovePrevious = year > minimumYear || (year === minimumYear && month > minimumDate.getMonth())
  const yearOptions = Array.from({ length: Math.max(21, year - minimumYear + 21) }, (_, index) => minimumYear + index)

  function moveMonth(amount) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  function selectMonth(nextMonth) {
    const requestedMonth = Number(nextMonth)
    if (year === minimumYear && requestedMonth < minimumDate.getMonth()) return
    setVisibleMonth(new Date(year, requestedMonth, 1))
  }

  function selectYear(nextYear) {
    const requestedYear = Number(nextYear)
    const requestedMonth = requestedYear === minimumYear
      ? Math.max(month, minimumDate.getMonth())
      : month
    setVisibleMonth(new Date(requestedYear, requestedMonth, 1))
  }

  function selectDate(date) {
    const dateValue = toISODate(date)
    if (min && dateValue < min) return
    onChange(dateValue)
    setOpen(false)
  }

  return (
    <div className={`date-field${invalid ? ' invalid' : ''}`} ref={fieldRef}>
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="date-input-row">
        <input
          id={id}
          type="text"
          value={formatDate(value)}
          readOnly
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          onFocus={() => setOpen(true)}
        />
        <button className="date-calendar-trigger" type="button" aria-label={`Mở lịch ${label.toLowerCase()}`} onClick={() => setOpen((current) => !current)}>
          <img src={calendarIcon} alt="" />
        </button>
      </div>
      {open && (
        <div className="date-calendar-popover" role="dialog" aria-label={`${label} - chọn ngày`}>
          <div className="calendar-toolbar">
            <button type="button" aria-label="Tháng trước" disabled={!canMovePrevious} onClick={() => moveMonth(-1)}>‹</button>
            <div className="calendar-heading" aria-live="polite">
              <label className="calendar-picker calendar-month-picker">
                <select aria-label="Chọn tháng" value={month} onChange={(event) => selectMonth(event.target.value)}>
                  {Array.from({ length: 12 }, (_, monthIndex) => (
                    <option key={monthIndex} value={monthIndex} disabled={year === minimumYear && monthIndex < minimumDate.getMonth()}>
                      Tháng {monthIndex + 1}
                    </option>
                  ))}
                </select>
                <span className="calendar-picker-chevron" aria-hidden="true">⌄</span>
              </label>
              <label className="calendar-picker calendar-year-picker">
                <select aria-label="Chọn năm" value={year} onChange={(event) => selectYear(event.target.value)}>
                  {[...yearOptions].reverse().map((yearOption) => <option key={yearOption} value={yearOption}>Năm {yearOption}</option>)}
                </select>
                <span className="calendar-picker-chevron" aria-hidden="true">⌄</span>
              </label>
            </div>
            <button type="button" aria-label="Tháng sau" onClick={() => moveMonth(1)}>›</button>
          </div>
          <div className="calendar-grid calendar-weekdays" aria-hidden="true">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((weekday) => <span key={weekday}>{weekday}</span>)}
          </div>
          <div className="calendar-grid calendar-days">
            {days.map((date) => {
              const dateValue = toISODate(date)
              const outsideMonth = date.getMonth() !== month
              const isDisabled = Boolean(min && dateValue < min)
              const isSelected = dateValue === value
              return (
                <button
                  key={dateValue}
                  className={`${outsideMonth ? 'outside-month ' : ''}${isSelected ? 'selected-date' : ''}`.trim()}
                  type="button"
                  disabled={isDisabled}
                  aria-label={new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full' }).format(date)}
                  aria-pressed={isSelected}
                  onClick={() => selectDate(date)}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default function RoomSearchForm({ onSearch, initialValues, compact = false, isSearching = false }) {
  const [search, setSearch] = useState(() => {
    const adults = Number(initialValues?.adults ?? initialSearch.adults)
    return {
      ...initialSearch,
      ...initialValues,
      adults: Number.isFinite(adults) ? Math.max(1, Math.floor(adults)) : 1,
    }
  })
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
    if (search.adults < 1) {
      setError('Cần ít nhất 1 người lớn để tìm phòng.')
      return
    }
    const today = toISODate(new Date())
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
          min={toISODate(new Date())}
          invalid={error.includes('nhận phòng')}
          onChange={(value) => update('checkIn', value)}
        />
        <DateField
          id="check-out"
          label="Ngày trả phòng"
          value={search.checkOut}
          min={search.checkIn ? addDays(search.checkIn, 1) : toISODate(new Date())}
          invalid={error.includes('trả phòng')}
          onChange={(value) => update('checkOut', value)}
        />

        <div className="guest-controls" aria-label="Số lượng khách">
          <GuestStepper
            label="Người lớn"
            value={search.adults}
            min={1}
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
