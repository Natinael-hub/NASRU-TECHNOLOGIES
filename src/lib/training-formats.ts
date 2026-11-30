// Country-level availability; unknown country defaults to remote formats.
const internationalFormats = ["Live online", "Self-paced", "E-course"] as const;
const domesticFormats = ["Live online", "In person", "Self-paced", "E-course", "Corporate / group training", "Not sure yet"] as const;

export function isUnitedStates(country: string | null | undefined): boolean {
  return country?.trim().toUpperCase() === "US";
}

export function getTrainingFormats(country: string | null | undefined): readonly string[] {
  return isUnitedStates(country) ? domesticFormats : internationalFormats;
}

export function isTrainingFormatAllowed(country: string | null | undefined, format: string): boolean {
  return getTrainingFormats(country).includes(format);
}
