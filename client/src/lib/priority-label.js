// Severity is the primary determinant of the public-facing priority tier.
// Community support and report age are used only to order reports within a tier.
export const PRIORITY_RANK_SQL = `CASE
  WHEN r.severity >= 4 THEN 3
  WHEN r.severity = 3 THEN 2
  ELSE 1
END`;

export const PRIORITY_LABEL_SQL = `CASE
  WHEN r.severity >= 4 THEN 'High'
  WHEN r.severity = 3 THEN 'Medium'
  ELSE 'Low'
END`;

export function getPriorityLabel(severity) {
  const value = Number(severity);
  if (value >= 4) return "High";
  if (value === 3) return "Medium";
  return "Low";
}

export function getPriorityRank(severity) {
  const value = Number(severity);
  if (value >= 4) return 3;
  if (value === 3) return 2;
  return 1;
}
