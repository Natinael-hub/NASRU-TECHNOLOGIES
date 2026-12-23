export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Temporary", "Contract", "Internship"] as const;

export type JobOpening = {
  id: string;
  title: string;
  department: string | null;
  location: string | null;
  country: string | null;
  employment_type: string;
};

export type JobFilters = {
  query: string;
  department: string;
  employmentType: string;
  country: string;
};

export const EMPTY_JOB_FILTERS: JobFilters = {
  query: "",
  department: "",
  employmentType: "",
  country: "",
};

const normalize = (value: string | null | undefined) =>
  (value || "").trim().toLowerCase().replace(/\s+/g, " ");

export function filterOptions(values: (string | null | undefined)[]) {
  const options = new Map<string, string>();
  for (const value of values) {
    const label = value?.trim();
    if (label && !options.has(normalize(label))) options.set(normalize(label), label);
  }
  return Array.from(options.values()).sort((a, b) => a.localeCompare(b));
}

export function formatJobLocation(job: { location: string | null; country: string | null }) {
  const location = job.location?.trim() || "";
  const country = job.country?.trim() || "";
  if (!location) return country;
  if (!country || normalize(location).includes(normalize(country))) return location;
  return location + ", " + country;
}

export function filterJobs(jobs: JobOpening[], filters: JobFilters) {
  const terms = normalize(filters.query).split(" ").filter(Boolean);
  return jobs.filter(job => {
    if (filters.department && normalize(job.department) !== normalize(filters.department)) return false;
    if (filters.employmentType && normalize(job.employment_type) !== normalize(filters.employmentType)) return false;
    if (filters.country && normalize(job.country) !== normalize(filters.country)) return false;
    const haystack = normalize([job.title, job.department, job.location, job.country, job.employment_type].filter(Boolean).join(" "));
    return terms.every(term => haystack.includes(term));
  });
}
