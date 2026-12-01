// One seat per hosted payment link. Multi-participant requests remain inquiries.
export type PaidTrainingFormat = "E-course" | "Self-paced";
export function paidTrainingFormat(course: string, format: string, participants: number | null): PaidTrainingFormat | null {
  const title = course.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  if (!/^iso(?: iec)? 27001(?: 2022)? lead implementer(?: 2022)?$/.test(title)) return null;
  if (participants !== null && participants !== 1) return null;
  return format === "E-course" || format === "Self-paced" ? format : null;
}
