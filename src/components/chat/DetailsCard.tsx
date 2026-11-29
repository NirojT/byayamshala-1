"use client";

import { useId, useState } from "react";
import { COUNTRIES, TOP_COUNTRY_COUNT, countryByIso } from "@/lib/chat/countries";
import {
  COACHING_TYPES,
  GOALS,
  type GoalChoice,
  browserCountry,
  browserTimezone,
  isTimeZone,
  splitE164,
  toE164,
} from "@/lib/chat/details";
import { setDetailsOpen, submitDetails } from "@/lib/chat/store";
import type { CoachingType, VisitorDetails } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { CloseIcon } from "./icons";

// 16px on phones so iOS doesn't zoom into the field.
const field =
  "h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-base outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:bg-white sm:text-[14px]";
const labelText = "mb-1 block text-[12px] font-semibold text-muted-foreground";

function initialGoal(goal: string | null | undefined): { choice: GoalChoice | null; other: string } {
  if (!goal) return { choice: null, other: "" };
  const known = GOALS.find((g) => g !== "Other" && g.toLowerCase() === goal.toLowerCase());
  return known ? { choice: known, other: "" } : { choice: "Other", other: goal };
}

/**
 * "Quick details": name, WhatsApp, goal, coaching type and time zone, so the gym can book the visitor into online
 * coaching from the chat. Prefilled with what the gym already has.
 */
export function DetailsCard({ initial }: { initial: VisitorDetails | null }) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(() => {
    const split = initial?.whatsapp ? splitE164(initial.whatsapp, initial.countryCode) : null;
    return split ?? { iso: countryByIso(initial?.countryCode)?.iso ?? browserCountry(), local: "" };
  });
  const [goal, setGoal] = useState(() => initialGoal(initial?.goal));
  const [coaching, setCoaching] = useState<CoachingType | null>(initial?.coachingType ?? null);
  const [timezone, setTimezone] = useState(() => initial?.timezone ?? browserTimezone() ?? "");
  const [editingZone, setEditingZone] = useState(!timezone);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const country = countryByIso(phone.iso) ?? COUNTRIES[0];

  const submit = async () => {
    const trimmedName = name.trim();
    const whatsapp = toE164(country.dial, phone.local);
    const goalText = goal.choice === "Other" ? goal.other.trim() : (goal.choice ?? "");
    const zone = timezone.trim();
    if (trimmedName.length < 2) return setError("Add your name.");
    if (!whatsapp) return setError("Add your WhatsApp number.");
    if (zone && !isTimeZone(zone)) return setError("That time zone isn't recognised. Try one like Europe/London.");
    setBusy(true);
    setError(null);
    const failed = await submitDetails({
      name: trimmedName,
      whatsapp,
      ...(goalText && { goal: goalText }),
      ...(coaching && { coachingType: coaching }),
      ...(zone && { timezone: zone }),
    });
    setBusy(false);
    setError(failed);
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      data-lenis-prevent
      className="mx-3 mt-2 mb-2 max-h-[55dvh] shrink-0 overflow-y-auto overscroll-contain rounded-card border border-border bg-white p-3 shadow-sm sm:max-h-[380px]"
    >
      <div className="mb-2.5 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-[14px] leading-tight font-semibold">
            Quick details
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
            So we can book you into online coaching and reach you on WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDetailsOpen(false)}
          aria-label="Close quick details"
          title="Not now"
          className="-mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
        >
          <CloseIcon className="size-4" />
        </button>
      </div>

      <form
        noValidate
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void submit();
        }}
      >
        <div>
          <label htmlFor={`${id}-name`} className={labelText}>
            Name
          </label>
          <input
            id={`${id}-name`}
            className={field}
            value={name}
            maxLength={80}
            autoComplete="name"
            placeholder="Your name"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor={`${id}-phone`} className={labelText}>
            WhatsApp number
          </label>
          <div className="flex gap-1.5">
            {/* Shows the flag and code; the full list (flag, name, code) opens from the invisible select on top. */}
            <div className="relative flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-border bg-surface px-2.5 text-[14px] focus-within:border-primary focus-within:bg-white">
              <span aria-hidden>{country.flag}</span>
              <span aria-hidden className="tabular-nums">
                +{country.dial}
              </span>
              <svg aria-hidden viewBox="0 0 12 12" className="size-3 text-muted-foreground">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <select
                aria-label="Country code"
                value={country.iso}
                onChange={(e) => setPhone((p) => ({ ...p, iso: e.target.value }))}
                className="absolute inset-0 cursor-pointer opacity-0"
              >
                {COUNTRIES.slice(0, TOP_COUNTRY_COUNT).map((c) => (
                  <option key={c.iso} value={c.iso}>
                    {`${c.flag} ${c.name} (+${c.dial})`}
                  </option>
                ))}
                <option disabled value="">
                  ──────────
                </option>
                {COUNTRIES.slice(TOP_COUNTRY_COUNT).map((c) => (
                  <option key={c.iso} value={c.iso}>
                    {`${c.flag} ${c.name} (+${c.dial})`}
                  </option>
                ))}
              </select>
            </div>
            <input
              id={`${id}-phone`}
              className={field}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone.local}
              maxLength={20}
              placeholder="Number"
              aria-describedby={`${id}-phone-hint`}
              onChange={(e) => setPhone((p) => ({ ...p, local: e.target.value }))}
            />
          </div>
          <p id={`${id}-phone-hint`} className="sr-only">
            {`Country code +${country.dial} (${country.name}) is added for you.`}
          </p>
        </div>

        <ChipGroup
          label="Your goal"
          name={`${id}-goal`}
          options={GOALS.map((g) => ({ value: g, label: g }))}
          value={goal.choice}
          onChange={(choice) => setGoal((g) => ({ ...g, choice }))}
        />
        {goal.choice === "Other" && (
          <div>
            <label htmlFor={`${id}-goal-other`} className="sr-only">
              Your goal, in a few words
            </label>
            <input
              id={`${id}-goal-other`}
              className={field}
              value={goal.other}
              maxLength={200}
              placeholder="In a few words"
              onChange={(e) => setGoal((g) => ({ ...g, other: e.target.value }))}
            />
          </div>
        )}

        <ChipGroup
          label="Coaching"
          name={`${id}-coaching`}
          options={COACHING_TYPES}
          value={coaching}
          onChange={setCoaching}
        />

        <div>
          {editingZone ? (
            <>
              <label htmlFor={`${id}-zone`} className={labelText}>
                Time zone
              </label>
              <input
                id={`${id}-zone`}
                className={field}
                value={timezone}
                maxLength={64}
                placeholder="e.g. Europe/London"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </>
          ) : (
            <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <span>
                Time zone: <span className="font-medium text-foreground">{timezone.replace(/_/g, " ")}</span>
              </span>
              <button
                type="button"
                onClick={() => setEditingZone(true)}
                className="font-semibold text-primary hover:underline"
                aria-label="Edit time zone"
              >
                edit
              </button>
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-[10px] bg-red-50 px-3 py-2 text-[13px] text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="h-10 rounded-[10px] bg-primary text-[14px] font-semibold text-primary-foreground transition-[opacity,transform] active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "Saving…" : "Send details"}
        </button>
      </form>
    </section>
  );
}

/** Single-select chips: native radios (arrow keys move between them) styled as pills. */
function ChipGroup<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  const labelId = `${name}-label`;
  return (
    <div>
      <span id={labelId} className={labelText}>
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "inline-flex h-8 items-center rounded-full border border-border bg-white px-3 text-[13px] font-medium transition-colors",
                "hover:border-primary/60 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
              )}
            >
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
