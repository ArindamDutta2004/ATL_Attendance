export function getIstTimeInfo(date = new Date()): {
  hour: number;
  greetingPrefix: string;
  formattedTime: string;
  formattedDate: string;
  isoDateIst: string;
  isoMonthIst: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hourPart = parts.find((p) => p.type === 'hour')?.value || '0';
  const hour = Number(hourPart) % 24;

  let greetingPrefix = 'Good Morning';
  if (hour >= 5 && hour <= 11) {
    greetingPrefix = 'Good Morning';
  } else if (hour >= 12 && hour <= 16) {
    greetingPrefix = 'Good Afternoon';
  } else if (hour >= 17 && hour <= 20) {
    greetingPrefix = 'Good Evening';
  } else {
    greetingPrefix = 'Good Night';
  }

  const formattedTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const isoDateIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  return {
    hour,
    greetingPrefix,
    formattedTime,
    formattedDate,
    isoDateIst,
    isoMonthIst: isoDateIst.slice(0, 7),
  };
}

export function formatUtcDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function toInputDateString(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toISOString().slice(0, 10);
}

export function formatTime12h(hhmm?: string): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export function formatSessionTiming(startTime?: string, endTime?: string): string {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (s && e) return `${s} – ${e}`;
  if (s) return s;
  if (e) return e;
  return '';
}

export function getFirstName(fullName?: string): string {
  if (!fullName) return 'Arindam';
  return fullName.trim().split(/\s+/)[0] || 'Arindam';
}

export function getSessionTypeColor(type: string): string {
  switch (type) {
    case 'Regular':
      return 'bg-[#176BC0]/20 text-sky-300 border-[#176BC0]/40';
    case 'Arrangement':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35';
    case 'Remedial':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'Supervision':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/35';
    default:
      return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  }
}

export function getSessionTypeDotColor(type: string): string {
  switch (type) {
    case 'Regular':
      return 'bg-[#176BC0]';
    case 'Arrangement':
      return 'bg-cyan-400';
    case 'Remedial':
      return 'bg-emerald-400';
    case 'Supervision':
      return 'bg-violet-400';
    default:
      return 'bg-slate-400';
  }
}

export function resolveImageUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  if (base.startsWith('http')) {
    const origin = new URL(base).origin;
    return `${origin}${url}`;
  }
  return url;
}
