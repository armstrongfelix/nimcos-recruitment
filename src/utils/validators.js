import { MAX_CV_SIZE_BYTES, MAX_CV_SIZE_LABEL, QUALIFICATION_LEVELS } from './constants'

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const ALLOWED_QUALIFICATIONS = QUALIFICATION_LEVELS.map((item) => item.value)

export function validateFullName(value) {
  const name = String(value ?? '').trim()
  if (!name) return 'Full name is required.'
  if (name.length < 3) return 'Full name must be at least 3 characters.'
  return ''
}

export function validateEmail(value) {
  const email = String(value ?? '').trim()
  if (!email) return 'Email address is required.'
  if (!EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address (for example name@example.com).'
  }
  return ''
}

export function validatePhone(value) {
  const phone = String(value ?? '').trim()
  if (!phone) return 'Phone number is required.'

  // Remove spaces, brackets and dashes before checking the digits.
  const cleaned = phone.replace(/[\s()-]/g, '')
  if (!/^\+?\d{7,15}$/.test(cleaned)) {
    return 'Enter a valid phone number (7 to 15 digits).'
  }
  return ''
}

export function validatePassword(value) {
  const password = String(value ?? '')
  if (!password) return 'Password is required.'
  if (password.length < 6) return 'Password must be at least 6 characters.'
  return ''
}

export function validateConfirmPassword(password, confirmPassword) {
  const confirmation = String(confirmPassword ?? '')
  if (!confirmation) return 'Please confirm your password.'
  if (password !== confirmation) return 'Passwords do not match.'
  return ''
}

export function validateQualification(
  value,
  emptyMessage = 'Select your highest qualification.'
) {
  if (value === '' || value === null || value === undefined) {
    return emptyMessage
  }
  if (!ALLOWED_QUALIFICATIONS.includes(Number(value))) {
    return 'Select a valid qualification.'
  }
  return ''
}

export function validateExperience(value) {
  if (value === '' || value === null || value === undefined || String(value).trim() === '') {
    return 'Years of experience is required.'
  }

  const years = Number(value)
  if (Number.isNaN(years)) return 'Enter a valid number of years.'
  if (!Number.isInteger(years)) return 'Years of experience must be a whole number.'
  if (years < 0 || years > 50) return 'Years of experience must be between 0 and 50.'
  return ''
}

// ---------- Date helpers ----------

function padNumber(number) {
  return String(number).padStart(2, '0')
}

// Convert a Firestore Timestamp, Date or date string into a local Date (or null).
export function toDate(value) {
  if (!value) return null

  if (typeof value.toDate === 'function') {
    const date = value.toDate()
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }

  if (typeof value === 'string' && DATE_INPUT_PATTERN.test(value.trim())) {
    const [year, month, day] = value.trim().split('-').map(Number)
    const localDate = new Date(year, month - 1, day)
    return Number.isNaN(localDate.getTime()) ? null : localDate
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// Today's date in the YYYY-MM-DD format used by <input type="date">.
export function getTodayInputValue() {
  const today = new Date()
  return `${today.getFullYear()}-${padNumber(today.getMonth() + 1)}-${padNumber(
    today.getDate()
  )}`
}

// Date to YYYY-MM-DD for an <input type="date"> value.
export function dateToInputValue(value) {
  const date = toDate(value)
  if (!date) return ''
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`
}

// A deadline day (YYYY-MM-DD) covers the whole day; applications close at 11:59:59 PM.
export function inputValueToDeadline(value) {
  const text = String(value ?? '').trim()
  if (!DATE_INPUT_PATTERN.test(text)) return null

  const [year, month, day] = text.split('-').map(Number)
  const date = new Date(year, month - 1, day, 23, 59, 59, 999)

  // Reject impossible dates such as 2026-02-31 that JavaScript would roll over.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }

  return date
}

export function formatDate(value, fallback = 'Not available') {
  const date = toDate(value)
  if (!date) return fallback
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(value, fallback = 'Not available') {
  const date = toDate(value)
  if (!date) return fallback
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

// Turn a 24-hour time value like "14:05" into a friendly "2:05 PM".
export function formatTime(value, fallback = 'Not available') {
  const text = String(value ?? '').trim()
  const match = /^(\d{1,2}):(\d{2})$/.exec(text)
  if (!match) return text || fallback

  const hours24 = Number(match[1])
  const minutes = Number(match[2])
  if (hours24 > 23 || minutes > 59) return text

  const period = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 || 12
  return `${hours12}:${match[2]} ${period}`
}

// Combine a date value and a "HH:MM" time string into a number, used to sort interviews.
export function dateTimeSortValue(dateValue, timeValue) {
  const date = toDate(dateValue)
  if (!date) return 0

  const value = new Date(date)
  const [hours, minutes] = String(timeValue || '')
    .split(':')
    .map(Number)
  value.setHours(
    Number.isFinite(hours) ? hours : 0,
    Number.isFinite(minutes) ? minutes : 0,
    0,
    0
  )
  return value.getTime()
}

// ---------- Job validators ----------

export function validateJobTitle(value) {
  const title = String(value ?? '').trim()
  if (!title) return 'Job title is required.'
  if (title.length < 3) return 'Job title must be at least 3 characters.'
  if (title.length > 100) return 'Job title must not exceed 100 characters.'
  return ''
}

export function validateDepartment(value) {
  const department = String(value ?? '').trim()
  if (!department) return 'Department is required.'
  if (department.length < 2) return 'Department must be at least 2 characters.'
  if (department.length > 80) return 'Department must not exceed 80 characters.'
  return ''
}

export function validateJobDescription(value) {
  const description = String(value ?? '').trim()
  if (!description) return 'Job description is required.'
  if (description.length < 20) return 'Job description must be at least 20 characters.'
  if (description.length > 5000) return 'Job description must not exceed 5000 characters.'
  return ''
}

export function validateMinExperience(value) {
  if (value === '' || value === null || value === undefined || String(value).trim() === '') {
    return 'Minimum years of experience is required.'
  }

  const years = Number(value)
  if (Number.isNaN(years)) return 'Enter a valid number of years.'
  if (!Number.isInteger(years)) return 'Minimum years of experience must be a whole number.'
  if (years < 0 || years > 50) {
    return 'Minimum years of experience must be between 0 and 50.'
  }
  return ''
}

export function validateDeadline(value, allowPast = false) {
  const text = String(value ?? '').trim()
  if (!text) return 'Application deadline is required.'
  if (!inputValueToDeadline(text)) return 'Enter a valid deadline date.'
  if (!allowPast && text < getTodayInputValue()) {
    return 'The deadline cannot be in the past.'
  }
  return ''
}

// ---------- Interview validators ----------

const TIME_INPUT_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

// Convert a date input value (YYYY-MM-DD) into a local Date at midnight (or null if invalid).
export function inputValueToDate(value) {
  const text = String(value ?? '').trim()
  if (!DATE_INPUT_PATTERN.test(text)) return null

  const [year, month, day] = text.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  // Reject impossible dates such as 2026-02-31 that JavaScript would roll over.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }

  return date
}

export function validateInterviewDate(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'Interview date is required.'

  const date = inputValueToDate(text)
  if (!date) return 'Enter a valid interview date.'

  // Compare with the start of today, so today's date is still allowed.
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (date.getTime() < today.getTime()) {
    return 'Interview date cannot be in the past.'
  }

  return ''
}

export function validateInterviewTime(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'Interview time is required.'
  if (!TIME_INPUT_PATTERN.test(text)) return 'Enter a valid interview time (for example 09:30).'
  return ''
}

export function validateInterviewVenue(value) {
  const venue = String(value ?? '').trim()
  if (!venue) return 'Interview venue is required.'
  if (venue.length < 3) return 'Venue must be at least 3 characters.'
  if (venue.length > 200) return 'Venue must not exceed 200 characters.'
  return ''
}

// ---------- CV file validation ----------

export function validateCvFile(file) {
  if (!file) return 'Select your CV file to upload.'

  const name = String(file.name || '').trim()
  const type = String(file.type || '').toLowerCase()
  const isPdfName = /\.pdf$/i.test(name)
  const allowedTypes = ['application/pdf', 'application/x-pdf']
  const isPdfType = !type || type === 'application/octet-stream' || allowedTypes.includes(type)

  if (!isPdfName || !isPdfType) {
    return 'Only PDF files are accepted. Select a file that ends with .pdf.'
  }

  if (file.size === 0) return 'The selected CV file is empty.'

  if (file.size > MAX_CV_SIZE_BYTES) {
    return `Your CV must not be larger than ${MAX_CV_SIZE_LABEL}.`
  }

  return ''
}
