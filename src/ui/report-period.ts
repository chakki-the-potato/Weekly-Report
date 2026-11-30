const DAYS_PER_WEEK = 7;
const MONDAY_OFFSET = 6;

function formatDay(date: Date): string {
  return `${date.getMonth() + 1}. ${date.getDate()}.`;
}

export function currentWeekLabel(today: Date): string {
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + MONDAY_OFFSET) % DAYS_PER_WEEK));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return `${monday.getFullYear()}. ${formatDay(monday)} ~ ${formatDay(friday)}`;
}
