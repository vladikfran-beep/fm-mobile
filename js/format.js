export function formatSeason(startYear) {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function formatDateTime(timestamp) {
  return new Date(timestamp).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysSince(timestamp) {
  return Math.floor((Date.now() - timestamp) / 86400000);
}
