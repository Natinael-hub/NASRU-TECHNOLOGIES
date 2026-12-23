"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import {
  EMPTY_JOB_FILTERS, EMPLOYMENT_TYPES, filterJobs, filterOptions, formatJobLocation,
  type JobFilters, type JobOpening,
} from "@/lib/job-filters";

const fieldClass = "min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 shadow-sm focus:border-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-200 disabled:bg-slate-50 disabled:opacity-60";
const labelClass = "grid min-w-0 gap-2 text-sm font-semibold text-slate-700";

export function JobOpenings() {
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<JobFilters>(EMPTY_JOB_FILTERS);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const client = getSupabaseBrowserClient();
        if (!client) throw new Error("Job listings are temporarily unavailable.");
        const { data, error: loadError } = await client
          .from("job_openings")
          .select("id,title,department,location,country,employment_type")
          .eq("is_published", true)
          .order("created_at", { ascending: false });
        if (loadError) throw loadError;
        if (active) setJobs(data || []);
      } catch {
        if (active) setError("Unable to load job openings. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [reload]);

  const departments = filterOptions(jobs.map(job => job.department));
  const countries = filterOptions(jobs.map(job => job.country));
  const employmentTypes = [...EMPLOYMENT_TYPES, ...filterOptions(jobs.map(job => job.employment_type)).filter(type => !EMPLOYMENT_TYPES.some(known => known.toLowerCase() === type.toLowerCase()))];
  const results = filterJobs(jobs, filters);
  const hasFilters = Object.values(filters).some(value => value.trim().length > 0);
  const disabled = loading || Boolean(error);
  const changeFilter = (key: keyof JobFilters, value: string) =>
    setFilters(current => ({ ...current, [key]: value }));
  const clearFilters = () => setFilters(EMPTY_JOB_FILTERS);

  return (
    <section className="container-nasru py-8 sm:py-12" aria-label="Current career opportunities">
      <div className="mb-7">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Current job openings</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">Find a role that matches your interests and experience.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" role="search" aria-label="Find job openings">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <SlidersHorizontal className="h-5 w-5 text-cyan-700" aria-hidden="true" /> Find a job
          </h3>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="min-h-9 rounded-md px-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-50">
              Clear filters
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <label className={labelClass}>
            Search jobs
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input type="search" placeholder="Job title or keyword" value={filters.query} onChange={e => changeFilter("query", e.target.value)} disabled={disabled} className={fieldClass + " pl-10"} />
            </div>
          </label>
          <label className={labelClass}>
            Department
            <select className={fieldClass} value={filters.department} onChange={e => changeFilter("department", e.target.value)} disabled={disabled}>
              <option value="">All departments</option>
              {departments.map(department => <option key={department} value={department}>{department}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Employment type
            <select className={fieldClass} value={filters.employmentType} onChange={e => changeFilter("employmentType", e.target.value)} disabled={disabled}>
              <option value="">All employment types</option>
              {employmentTypes.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Country
            <select className={fieldClass} value={filters.country} onChange={e => changeFilter("country", e.target.value)} disabled={disabled}>
              <option value="">All countries</option>
              {countries.map(country => <option key={country} value={country}>{country}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-7 mb-3 flex min-h-6 items-center justify-between gap-4">
        <p className="text-sm font-medium text-slate-600" role="status" aria-live="polite">
          {loading ? "Loading career opportunities…" : error ? "" : hasFilters ? `Showing ${results.length} of ${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}` : `${jobs.length} open ${jobs.length === 1 ? "position" : "positions"}`}
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-white p-6">
          <p role="alert" className="text-red-700">{error}</p>
          <button type="button" className="button-primary mt-4" onClick={() => { setError(""); setLoading(true); setReload(value => value + 1); }}>Try again</button>
        </div>
      ) : loading ? (
        <div className="grid gap-4" aria-hidden="true">
          <div className="h-28 rounded-xl border border-slate-200 bg-white motion-safe:animate-pulse" />
        </div>
      ) : results.length ? (
        <div className="grid gap-4">
          {results.map(job => (
            <article key={job.id} className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-cyan-600/50 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="min-w-0">
                {job.department && <p className="mb-2 text-sm font-semibold text-cyan-800">{job.department}</p>}
                <h3 className="break-words text-xl font-bold leading-tight text-slate-900">
                  <Link className="hover:text-cyan-800 hover:underline" href={`/careers/jobs/${job.id}`}>{job.title}</Link>
                </h3>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                  {formatJobLocation(job) && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{formatJobLocation(job)}</span>}
                  <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="h-4 w-4 shrink-0" aria-hidden="true" />{job.employment_type}</span>
                </div>
              </div>
              <Link href={`/careers/jobs/${job.id}`} className="button-primary shrink-0 self-start sm:self-center" aria-label={`View job and apply: ${job.title}`}>
                View job &amp; apply <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-12">
          <h3 className="text-xl font-bold text-slate-900">{jobs.length ? "No jobs match your search" : "No current openings"}</h3>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-600">{jobs.length ? "Try a different keyword or remove some filters to see more opportunities." : "There are no job openings available at this time. Please check back for future opportunities."}</p>
          {hasFilters && <button type="button" onClick={clearFilters} className="button-secondary mt-5">Clear filters</button>}
        </div>
      )}
    </section>
  );
}
