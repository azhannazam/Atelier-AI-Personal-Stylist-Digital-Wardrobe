"use client";
import { Check, Cpu, Trash2 } from "lucide-react";
import * as React from "react";
import { Swatch } from "@/components/swatch";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { getColor, NAMED_COLORS } from "@/lib/fashion/colors";
import { formalityLabel, titleCase } from "@/lib/fashion/labels";
import { STYLES } from "@/lib/fashion/styles";
import { CATEGORIES, FITS, MATERIALS, PATTERNS, SEASONS, getSubcategory, subcategoriesFor, type CategoryId } from "@/lib/fashion/taxonomy";
import type { ItemDTO } from "@/lib/wardrobe";

export function ItemEditor({ item, onSaved, onDeleted, compact }: { item: ItemDTO; onSaved?: (i: ItemDTO) => void; onDeleted?: () => void; compact?: boolean }) {
  const toast = useToast();
  const [f, setF] = React.useState(() => ({
    name: item.name,
    categoryId: item.categoryId,
    subcategory: item.subcategory,
    primaryColor: item.primaryColor,
    secondaryColors: item.secondaryColors,
    pattern: item.pattern,
    material: item.material ?? "",
    fit: item.fit ?? "",
    styles: item.styles,
    seasons: item.seasons,
    formality: item.formality,
    warmth: item.warmth,
    brand: item.brand ?? "",
    notes: item.notes ?? "",
  }));
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  function changeCategory(categoryId: string) {
    const first = subcategoriesFor(categoryId as CategoryId)[0];
    setF((p) => ({ ...p, categoryId, subcategory: first.id, formality: first.formality, warmth: first.warmth }));
  }

  function changeSub(subcategory: string) {
    const s = getSubcategory(subcategory);
    setF((p) => ({ ...p, subcategory, formality: s?.formality ?? p.formality, warmth: s?.warmth ?? p.warmth }));
  }

  async function save(confirm: boolean) {
    setSaving(true);
    try {
      const body = { ...f, material: f.material || null, fit: f.fit || null, brand: f.brand || null, notes: f.notes || null, ...(confirm ? { status: "ready" } : {}) };
      const r = await api<{ item: ItemDTO }>(`/api/items/${item.id}`, { method: "PATCH", body });
      toast(confirm && item.status === "review" ? "Confirmed — your stylist can now use this item." : "Saved.", "success");
      onSaved?.(r.item);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${item.name}" and its photo permanently?`)) return;
    setDeleting(true);
    try {
      await api(`/api/items/${item.id}`, { method: "DELETE" });
      toast("Item deleted.", "success");
      onDeleted?.();
    } catch (e) {
      toast((e as Error).message, "error");
      setDeleting(false);
    }
  }

  const aiLabel = item.aiSource?.startsWith("vision")
    ? `Detected by local AI (${item.aiSource.split(":")[1]?.replace("+edited", "")})${item.aiSource.includes("edited") ? " · edited by you" : ""}`
    : item.aiSource?.startsWith("pixels:unrecognised")
      ? "The local AI couldn't identify this photo — colours were measured; please check the rest"
      : item.aiSource?.startsWith("pixels")
      ? "AI model offline — colours were measured from the photo; please fill in the rest"
      : item.aiSource === "sample" ? "Development sample item" : "Entered manually";

  return (
    <div className="space-y-6">
      <p className="flex items-center gap-2 text-xs text-muted"><Cpu className="h-3.5 w-3.5" /> {aiLabel}</p>
      <Field label="Name" htmlFor={`name-${item.id}`}>
        <Input id={`name-${item.id}`} value={f.name} maxLength={100} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor={`cat-${item.id}`}>
          <Select id={`cat-${item.id}`} value={f.categoryId} onChange={(e) => changeCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Type" htmlFor={`sub-${item.id}`}>
          <Select id={`sub-${item.id}`} value={f.subcategory} onChange={(e) => changeSub(e.target.value)}>
            {subcategoriesFor(f.categoryId as CategoryId).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="Main colour" htmlFor={`col-${item.id}`}>
          <div className="flex items-center gap-2">
            <Swatch hex={f.primaryColor === item.primaryColor ? item.primaryHex : getColor(f.primaryColor)?.hex ?? "#888"} className="h-8 w-8" title="Measured colour" />
            <Select id={`col-${item.id}`} value={f.primaryColor} onChange={(e) => set("primaryColor", e.target.value)}>
              {NAMED_COLORS.map((c) => <option key={c.name} value={c.name}>{c.label}</option>)}
            </Select>
          </div>
        </Field>
        <Field label="Pattern" htmlFor={`pat-${item.id}`}>
          <Select id={`pat-${item.id}`} value={f.pattern} onChange={(e) => set("pattern", e.target.value)}>
            {PATTERNS.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
          </Select>
        </Field>
        <Field label="Material (if known)" htmlFor={`mat-${item.id}`}>
          <Select id={`mat-${item.id}`} value={f.material} onChange={(e) => set("material", e.target.value)}>
            <option value="">Unknown</option>
            {MATERIALS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
          </Select>
        </Field>
        <Field label="Fit" htmlFor={`fit-${item.id}`}>
          <Select id={`fit-${item.id}`} value={f.fit} onChange={(e) => set("fit", e.target.value)}>
            <option value="">Not applicable</option>
            {FITS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Secondary colours">
        <ChipGroup options={NAMED_COLORS.filter((c) => c.name !== f.primaryColor).map((c) => ({ value: c.name, label: c.label, swatch: c.hex }))} value={f.secondaryColors} onChange={(v) => set("secondaryColors", v)} max={5} />
      </Field>
      <Field label="Styles it suits">
        <ChipGroup options={STYLES.map((s) => ({ value: s.key, label: s.label }))} value={f.styles} onChange={(v) => set("styles", v)} max={8} />
      </Field>
      <Field label="Seasons">
        <ChipGroup options={SEASONS.map((s) => ({ value: s, label: titleCase(s) }))} value={f.seasons} onChange={(v) => set("seasons", v as typeof f.seasons)} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={`Formality: ${formalityLabel(f.formality)}`} htmlFor={`form-${item.id}`}>
          <input id={`form-${item.id}`} type="range" min={1} max={5} value={f.formality} onChange={(e) => set("formality", Number(e.target.value))} className="w-full accent-ink" />
        </Field>
        <Field label={`Warmth: ${["None", "Very light", "Light", "Medium", "Warm", "Very warm"][f.warmth]}`} htmlFor={`warm-${item.id}`}>
          <input id={`warm-${item.id}`} type="range" min={0} max={5} value={f.warmth} onChange={(e) => set("warmth", Number(e.target.value))} className="w-full accent-ink" />
        </Field>
      </div>
      {!compact && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand (optional)" htmlFor={`brand-${item.id}`}>
            <Input id={`brand-${item.id}`} value={f.brand} maxLength={60} onChange={(e) => set("brand", e.target.value)} />
          </Field>
          <Field label="Personal notes" htmlFor={`notes-${item.id}`}>
            <Textarea id={`notes-${item.id}`} value={f.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} className="min-h-[44px]" placeholder="e.g. Runs small; dry clean only" />
          </Field>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <Button variant="ghost" className="text-rose hover:bg-rose/10" onClick={remove} loading={deleting}><Trash2 className="h-4 w-4" /> Delete</Button>
        <div className="flex gap-2">
          {item.status === "review" ? (
            <Button onClick={() => save(true)} loading={saving}><Check className="h-4 w-4" /> Confirm item</Button>
          ) : (
            <Button onClick={() => save(false)} loading={saving}>Save changes</Button>
          )}
        </div>
      </div>
    </div>
  );
}
