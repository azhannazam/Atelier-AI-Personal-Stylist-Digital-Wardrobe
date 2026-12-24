"use client";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { NAMED_COLORS } from "@/lib/fashion/colors";
import { OCCASIONS, STYLES } from "@/lib/fashion/styles";
import { cn } from "@/lib/utils";

export interface ProfileData {
  styles: string[];
  favoriteColors: string[];
  dislikedColors: string[];
  heightCm: number | null;
  bodyNotes: string | null;
  preferredFit: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  lifestyle: string | null;
  activities: string[];
  preferredBrands: string[];
  goals: string[];
  defaultOccasion: string;
  comfortPriority: number;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
}

const ACTIVITIES = ["Office work", "Classes", "Remote work", "Gym & sport", "Outdoor", "Nights out", "Travel", "Events", "Errands", "Creative work"];
const GOALS = ["Look more polished", "Dress better for work", "Find my signature style", "Follow current trends", "Buy less, buy smarter", "Get dressed faster", "Feel more confident", "Use more of my wardrobe"];
const LIFESTYLES = [["student", "Student"], ["professional", "Working professional"], ["creative", "Creative / flexible"], ["active", "Active / outdoorsy"], ["parent", "Parent / caregiver"], ["other", "Other"]];
const colorOptions = NAMED_COLORS.filter((c) => !["silver", "gold"].includes(c.name)).map((c) => ({ value: c.name, label: c.label, swatch: c.hex }));

const STEPS = ["Your style", "Colours", "Lifestyle", "Practical details"] as const;

export function ProfileForm({ initial, mode }: { initial: ProfileData; mode: "onboarding" | "edit" }) {
  const router = useRouter();
  const toast = useToast();
  const [p, setP] = React.useState<ProfileData>(initial);
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [cityQuery, setCityQuery] = React.useState(initial.city ?? "");
  const [cityResults, setCityResults] = React.useState<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number }[]>([]);
  const [locating, setLocating] = React.useState(false);
  const [brandsText, setBrandsText] = React.useState(initial.preferredBrands.join(", "));
  const parseBrands = (t: string) => [...new Set(t.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 30);
  const set = <K extends keyof ProfileData>(k: K, v: ProfileData[K]) => setP((prev) => ({ ...prev, [k]: v }));

  async function save(complete: boolean) {
    setSaving(true);
    try {
      await api("/api/profile", { method: "PUT", body: { ...p, preferredBrands: parseBrands(brandsText), onboardingCompleted: complete ? true : undefined } });
      if (mode === "onboarding") {
        router.replace("/wardrobe/add?welcome=1");
        router.refresh();
      } else {
        toast("Profile saved — recommendations will use your new preferences.", "success");
        router.refresh();
      }
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function searchCity() {
    if (cityQuery.trim().length < 2) return;
    try {
      const r = await api<{ results: typeof cityResults }>(`/api/geocode?q=${encodeURIComponent(cityQuery)}`);
      setCityResults(r.results);
      if (!r.results.length) toast("No matching city found.", "error");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return toast("Location isn't available in this browser.", "error");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setP((prev) => ({ ...prev, latitude: Math.round(pos.coords.latitude * 100) / 100, longitude: Math.round(pos.coords.longitude * 100) / 100, city: prev.city || "My location" }));
        setCityQuery((q) => q || "My location");
        setLocating(false);
        toast("Location saved (rounded to about 1 km).", "success");
      },
      () => { setLocating(false); toast("Location permission was denied. You can type a city instead.", "error"); },
      { timeout: 10000, maximumAge: 3600_000 },
    );
  }

  const sections: React.ReactNode[] = [
    <section key="style" className="space-y-7">
      <Field label="Which styles do you like? Pick up to five." hint="Not sure? Choose Smart Casual and Minimalist — they're easy places to start.">
        <ChipGroup options={STYLES.map((s) => ({ value: s.key, label: s.label }))} value={p.styles} onChange={(v) => set("styles", v)} max={5} />
      </Field>
      <Field label="Preferred fit">
        <ChipGroup multiple={false} options={[{ value: "slim", label: "Slim" }, { value: "regular", label: "Regular" }, { value: "relaxed", label: "Relaxed" }, { value: "oversized", label: "Oversized" }]} value={p.preferredFit ? [p.preferredFit] : []} onChange={(v) => set("preferredFit", v[0] ?? null)} />
      </Field>
      <Field label="What are your fashion goals?">
        <ChipGroup options={GOALS.map((g) => ({ value: g, label: g }))} value={p.goals} onChange={(v) => set("goals", v)} max={6} />
      </Field>
    </section>,
    <section key="colours" className="space-y-7">
      <Field label="Colours you love wearing">
        <ChipGroup options={colorOptions} value={p.favoriteColors} onChange={(v) => set("favoriteColors", v.filter((c) => !p.dislikedColors.includes(c)))} max={10} />
      </Field>
      <Field label="Colours you'd rather avoid" hint="We'll never suggest outfits built around these.">
        <ChipGroup options={colorOptions} value={p.dislikedColors} onChange={(v) => set("dislikedColors", v.filter((c) => !p.favoriteColors.includes(c)))} max={10} />
      </Field>
    </section>,
    <section key="life" className="space-y-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Lifestyle" htmlFor="lifestyle">
          <Select id="lifestyle" value={p.lifestyle ?? ""} onChange={(e) => set("lifestyle", e.target.value || null)}>
            <option value="">Choose…</option>
            {LIFESTYLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Field label="Your most common occasion" htmlFor="occ" hint="Used for Today's Outfit unless you plan something else.">
          <Select id="occ" value={p.defaultOccasion} onChange={(e) => set("defaultOccasion", e.target.value)}>
            {OCCASIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Typical activities">
        <ChipGroup options={ACTIVITIES.map((a) => ({ value: a, label: a }))} value={p.activities} onChange={(v) => set("activities", v)} />
      </Field>
      <Field label={`Comfort vs. style: ${["", "Style first", "Lean style", "Balanced", "Lean comfort", "Comfort first"][p.comfortPriority]}`} htmlFor="comfort">
        <input id="comfort" type="range" min={1} max={5} value={p.comfortPriority} onChange={(e) => set("comfortPriority", Number(e.target.value))} className="w-full accent-ink" />
      </Field>
    </section>,
    <section key="practical" className="space-y-7">
      <Field label="Your city (for weather-aware outfits)" hint="Optional. Weather comes from Open-Meteo; only rounded coordinates are stored.">
        <div className="flex gap-2">
          <Input value={cityQuery} onChange={(e) => setCityQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchCity(); } }} placeholder="e.g. Kuala Lumpur" />
          <Button type="button" variant="secondary" onClick={searchCity}>Search</Button>
        </div>
        {cityResults.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {cityResults.map((r) => (
              <button type="button" key={`${r.latitude},${r.longitude}`} onClick={() => { setP((prev) => ({ ...prev, city: r.name, latitude: r.latitude, longitude: r.longitude })); setCityQuery(r.name); setCityResults([]); }}
                className="rounded-full border border-line bg-ivory px-3 py-1.5 text-xs hover:border-ink">
                {r.name}{r.admin1 ? `, ${r.admin1}` : ""}{r.country ? ` · ${r.country}` : ""}
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
          <button type="button" onClick={useMyLocation} className="inline-flex items-center gap-1 text-ink underline-offset-4 hover:underline" disabled={locating}>
            <MapPin className="h-3.5 w-3.5" /> {locating ? "Locating…" : "Use my current location"}
          </button>
          {p.latitude != null && <span>Saved: {p.city} ({p.latitude.toFixed(2)}, {p.longitude?.toFixed(2)})</span>}
        </div>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Budget per item — minimum (MYR)" htmlFor="bmin">
          <Input id="bmin" type="number" inputMode="numeric" min={0} value={p.budgetMin ?? ""} onChange={(e) => set("budgetMin", e.target.value === "" ? null : Number(e.target.value))} />
        </Field>
        <Field label="Budget per item — maximum (MYR)" htmlFor="bmax">
          <Input id="bmax" type="number" inputMode="numeric" min={0} value={p.budgetMax ?? ""} onChange={(e) => set("budgetMax", e.target.value === "" ? null : Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Brands you like (comma separated)" htmlFor="brands">
        <Input id="brands" value={brandsText} onChange={(e) => { setBrandsText(e.target.value); set("preferredBrands", parseBrands(e.target.value)); }} placeholder="UNIQLO, Padini, Cotton On" />
      </Field>
      <details className="rounded-2xl border border-line bg-ivory p-4">
        <summary className="cursor-pointer text-sm font-medium">Optional: height & proportions</summary>
        <p className="mt-2 text-xs leading-relaxed text-muted">Entirely optional. Atelier never guesses your body type from photos — it only uses what you choose to tell it here.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field label="Height (cm)" htmlFor="height">
            <Input id="height" type="number" min={100} max={250} value={p.heightCm ?? ""} onChange={(e) => set("heightCm", e.target.value === "" ? null : Number(e.target.value))} />
          </Field>
          <Field label="Anything a stylist should know?" htmlFor="body">
            <Textarea id="body" maxLength={500} value={p.bodyNotes ?? ""} onChange={(e) => set("bodyNotes", e.target.value || null)} placeholder="e.g. I prefer longer tops; I like to elongate my legs" />
          </Field>
        </div>
      </details>
    </section>,
  ];

  if (mode === "edit") {
    return (
      <div className="space-y-10">
        {sections.map((s, i) => (
          <div key={i} className="rounded-[var(--radius-card)] border border-line bg-paper p-5 sm:p-7">
            <h2 className="font-display mb-6 text-2xl">{STEPS[i]}</h2>
            {s}
          </div>
        ))}
        <div className="sticky bottom-20 z-10 flex justify-end lg:bottom-6">
          <Button size="lg" onClick={() => save(true)} loading={saving} className="shadow-[var(--shadow-lift)]">Save profile</Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <ol className="mb-8 flex gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={cn("h-1 rounded-full transition-colors", i <= step ? "bg-ink" : "bg-line")} />
            <p className={cn("mt-2 hidden text-xs sm:block", i === step ? "text-ink" : "text-faint")}>{s}</p>
          </li>
        ))}
      </ol>
      <p className="eyebrow -mt-5 mb-6 sm:hidden">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
      <div key={step} className="animate-fade-up">{sections[step]}</div>
      <div className="mt-10 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowLeft className="h-4 w-4" /> Back</Button>
        <div className="flex gap-2">
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep((s) => s + 1)}>Continue <ArrowRight className="h-4 w-4" /></Button>
          ) : (
            <Button onClick={() => save(true)} loading={saving}>Finish & add my clothes <ArrowRight className="h-4 w-4" /></Button>
          )}
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-muted">Everything here is optional and can be changed any time in My Profile.</p>
    </div>
  );
}
