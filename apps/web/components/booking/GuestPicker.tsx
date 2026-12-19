"use client";

import { Minus, Plus } from "lucide-react";
import { fill } from "@/lib/fill";

export type Guests = { adults: number; children: number; ages: (number | null)[]; rooms: number };
export type GuestLimits = { maxAdults: number; maxChildren: number; maxRooms: number; maxChildAge: number };
export type GuestLabels = {
  adults: string;
  adultsHint: string;
  children: string;
  childrenHint: string;
  rooms: string;
  childAge: string; // "Age of child {n}"
  ageYears: string; // "{n} years"
  ageUnder1: string;
  agesRequired: string;
  decrease: string; // "Fewer {label}"
  increase: string;
};

function Stepper({
  id,
  label,
  hint,
  value,
  min,
  max,
  onChange,
  labels,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  labels: GuestLabels;
}) {
  const btn =
    "inline-flex size-11 items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-gold disabled:opacity-35 disabled:hover:border-line-strong";
  return (
    <div className="flex items-center justify-between gap-4 py-3" role="group" aria-labelledby={`${id}-label`}>
      <div>
        <p id={`${id}-label`} className="font-medium">
          {label}
        </p>
        {hint && <p className="text-xs text-ink-soft">{hint}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          aria-label={fill(labels.decrease, { label })}
        >
          <Minus className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <output className="num w-6 text-center text-lg" aria-live="polite" aria-labelledby={`${id}-label`}>
          {value}
        </output>
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={fill(labels.increase, { label })}
        >
          <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function GuestPicker({
  value,
  onChange,
  limits,
  labels,
  idPrefix,
  showAgeError,
}: {
  value: Guests;
  onChange: (g: Guests) => void;
  limits: GuestLimits;
  labels: GuestLabels;
  idPrefix: string;
  showAgeError: boolean;
}) {
  const setChildren = (n: number) => {
    const ages = value.ages.slice(0, n);
    while (ages.length < n) ages.push(null);
    onChange({ ...value, children: n, ages });
  };
  const missing = value.ages.some((a) => a === null);
  return (
    <div className="divide-y divide-line">
      <Stepper
        id={`${idPrefix}-adults`}
        label={labels.adults}
        hint={labels.adultsHint}
        value={value.adults}
        min={value.rooms}
        max={limits.maxAdults}
        onChange={(adults) => onChange({ ...value, adults })}
        labels={labels}
      />
      <Stepper
        id={`${idPrefix}-children`}
        label={labels.children}
        hint={labels.childrenHint}
        value={value.children}
        min={0}
        max={limits.maxChildren}
        onChange={setChildren}
        labels={labels}
      />
      {value.children > 0 && (
        <div className="grid grid-cols-2 gap-3 py-3">
          {value.ages.map((age, i) => {
            const id = `${idPrefix}-age-${i}`;
            return (
              <div key={i} className="flex flex-col gap-1">
                <label htmlFor={id} className="text-xs text-ink-soft">
                  {fill(labels.childAge, { n: i + 1 })}
                </label>
                <select
                  id={id}
                  required
                  value={age ?? ""}
                  aria-invalid={showAgeError && age === null}
                  onChange={(e) => {
                    const ages = [...value.ages];
                    ages[i] = e.target.value === "" ? null : Number(e.target.value);
                    onChange({ ...value, ages });
                  }}
                  className="min-h-11 rounded-md border border-line-strong bg-card px-3 text-sm aria-[invalid=true]:border-error"
                >
                  <option value="">-</option>
                  {Array.from({ length: limits.maxChildAge + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n === 0 ? labels.ageUnder1 : fill(labels.ageYears, { n })}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
          {showAgeError && missing && (
            <p className="col-span-2 text-sm text-error" role="alert">
              {labels.agesRequired}
            </p>
          )}
        </div>
      )}
      <Stepper
        id={`${idPrefix}-rooms`}
        label={labels.rooms}
        value={value.rooms}
        min={1}
        max={Math.min(limits.maxRooms, value.adults)}
        onChange={(rooms) => onChange({ ...value, rooms })}
        labels={labels}
      />
    </div>
  );
}
