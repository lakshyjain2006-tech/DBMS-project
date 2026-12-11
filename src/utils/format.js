const toneCount = 6;
export const initials = name => name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
export const colorIndex = text => [...(text || '')].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % toneCount;
export const number = value => new Intl.NumberFormat('en-IN').format(value || 0);
export const phoneLabel = value => /^[6-9][0-9]{9}$/.test(value || '') ? '+91 ' + value.slice(0, 5) + ' ' + value.slice(5) : value;
export const shareLabel = (value, total) => new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 }).format(total ? value / total : 0);
export const dateLabel = value => {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? value + 'T12:00:00' : value);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};
export const birthdayLabel = value => value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long' }).format(new Date(value + 'T12:00:00')) : '—';
export const timeLabel = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const monthName = month => new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 1)));
export const today = () => new Date().toISOString().slice(0, 10);
