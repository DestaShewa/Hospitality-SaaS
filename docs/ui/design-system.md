# Design System Specification

**Status:** `DRAFT` (`APPROVED`: Tailwind CSS v4 + `shadcn/ui`; tokens `PROPOSED`)  
**Related:** [UI/UX Specification](./ui-ux-specification.md) · [Bilingual Strategy](./bilingual-strategy.md)

---

## 1. Core Stack (`APPROVED`)

- **Tailwind CSS v4** (`@tailwindcss/postcss`, `@import "tailwindcss";` in `src/app/globals.css`).
- **shadcn/ui** component primitives (`src/components/ui/`) built on Radix UI + `lucide-react` icons.

---

## 2. Visual Direction (`PROPOSED`)

- **Tone:** Warm, clean hospitality aesthetic suitable for cafés and restaurants — crisp paper-white / warm stone surfaces, deep charcoal ink, warm amber/terracotta accent for primary actions, and semantic status tones.
- **Color Palette Tokens (`PROPOSED`):**
  - Background: `stone-50` (`#FAFAF9`) / Surface cards: `white` (`#FFFFFF`)
  - Primary Text: `stone-900` / Secondary Text: `stone-600`
  - Primary Brand Accent: Warm Amber / Espresso (`amber-700` / `stone-900`)
  - Borders: `stone-200`
  - Semantic Statuses: Emerald (Active/Available), Amber (Draft/Past Due/New), Rose (Suspended/Sold Out/Error)
- **Typography (`PROPOSED`):**
  - Latin UI & Menu text: `Inter` / `Plus Jakarta Sans` (or clean system sans)
  - Amharic / Ethiopic script: `Noto Sans Ethiopic` with `Abyssinica SIL` fallback
  - Generous line-height (`leading-relaxed` / `1.6+`) to ensure Ethiopic fidel glyphs never clip vertically.
- **Spacing & Radii:** Consistent `4px` scale, `rounded-xl` / `rounded-2xl` cards on public menu, compact `rounded-lg` controls in dashboard tables/forms.
- **UI Cleanliness Rule:** No developer telemetry, debug consoles, or fake status indicators in end-user UI.
