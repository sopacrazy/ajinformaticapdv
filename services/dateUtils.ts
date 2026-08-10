
/**
 * Utility function to format dates correctly without timezone shifts.
 * Works with YYYY-MM-DD or full ISO strings.
 */
export const formatLocalDate = (dateStr: string): string => {
  if (!dateStr) return 'N/A';
  const s = String(dateStr);

  // Extract YYYY-MM-DD from any format (ISO, plain date, Date.toString(), etc.)
  // This avoids timezone-shift bugs when a date-only value is stored as UTC midnight
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;

  // Fallback for non-ISO formats (e.g. legacy strings)
  const date = new Date(s);
  if (isNaN(date.getTime())) return s;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  }).format(date);
};

/**
 * Gets the current date in YYYY-MM-DD format based on local timezone.
 */
export const getTodayStr = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Formats a time string (HH:mm) from an ISO string.
 */
export const formatLocalTime = (dateStr: string): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  
  return date.toLocaleTimeString('pt-BR', { 
    hour: '2-digit', minute: '2-digit'
  });
};
