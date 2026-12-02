// CRF-000023: fecha civil de Ecuador (AAAA-MM-DD), para la mayoría de edad del perfil.
const formatter = new Intl.DateTimeFormat('en', {
  timeZone: 'America/Guayaquil',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function ecuadorToday(now = new Date()) {
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

module.exports = { ecuadorToday };
