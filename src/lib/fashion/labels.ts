import { getColor } from "./colors";
import { getOccasion, getStyle } from "./styles";
import { CATEGORIES, FORMALITY_LABELS, getSubcategory } from "./taxonomy";

export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
export const subLabel = (id: string) => getSubcategory(id)?.label ?? id;
export const colorLabel = (name: string) => getColor(name)?.label ?? name;
export const styleLabel = (key: string) => getStyle(key)?.label ?? key;
export const occasionLabel = (key: string | null | undefined) => (key ? getOccasion(key)?.label ?? key : "Any occasion");
export const formalityLabel = (n: number) => FORMALITY_LABELS[n] ?? String(n);
export const titleCase = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
