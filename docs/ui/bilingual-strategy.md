# Bilingual Strategy (English & Amharic)

**Status:** `APPROVED` (Reconciled with `DEC-005`)  
**Related:** [Business Rules](../product/business-rules.md) · [Database Design](../database/database-design.md) · [Design System](./design-system.md)

---

## 1. Content Model (`APPROVED` — `DEC-005`)

- Explicit bilingual columns on `Business`, `MenuCategory`, and `MenuItem`:
  - **English (`*En`)**: Primary names (`nameEn`) are **required**.
  - **Amharic (`*Am`)**: **Optional** in MVP.
  - **Fallback Rule:** When Amharic (`AM`) is active and an Amharic field is null or empty, render the corresponding English field so no item or category appears blank.

---

## 2. Public Language Toggle (`/m/[slug]`)

- Static UI chrome uses typed dictionaries (`src/lib/i18n/en.ts`, `src/lib/i18n/am.ts`).
- Initial language follows `Business.defaultLocale` (`EN` or `AM`), switchable via `?lang=en|am` or client toggle on `/m/[slug]` without duplicating QR URLs.

---

## 3. Ethiopic Typography & Layout Rules

- Font stack includes `Noto Sans Ethiopic` and `Abyssinica SIL` fallback with generous `line-height` (`1.6+`) to avoid glyph clipping.
- Both English and Amharic render Left-to-Right (LTR); set `lang="am"` on Amharic blocks/container for proper screen-reader and font shaping behavior.
