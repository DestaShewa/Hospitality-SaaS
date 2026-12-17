# Pilot Validation Plan (Ethiopia — Restaurants & Cafés)

**Status:** `DRAFT` (All commercial, adoption, and pricing assumptions below are **unvalidated hypotheses**)  
**Related:** [PRD](../product/prd.md) · [MVP Scope](../product/mvp-scope.md) · [Vertical-Slice Roadmap](../development/vertical-slice-roadmap.md) · [Deployment Checklist](./deployment-checklist.md)

---

## 1. Pilot Objective (`DRAFT`)

Validate product usability, operational reliability, guest QR adoption, and business willingness to pay with a small cohort (e.g., 3–8 independent restaurants and cafés in Ethiopia) using the MVP before investing in post-MVP features (POS, ordering, automated billing).

---

## 2. Pilot Cohort & Onboarding (`PROPOSED`)

- **Target Cohort:** Mix of cafés and full-service restaurants (varying menu sizes, bilingual English/Amharic needs).
- **Onboarding Process:**
  1. Platform Admin provisions each pilot business (`status = ACTIVE`, `subscription = TRIAL` / `"PILOT"`).
  2. Business Owner/Manager receives login & populates bilingual categories/items (with optional onboarding assistance for initial menu entry).
  3. Venue downloads/prints the business-level QR code for tables, counter stands, or entrance signage.

---

## 3. Hypotheses to Test (Not Validated Facts)

| Area | Hypothesis to Evaluate | Observation Signals |
| :--- | :--- | :--- |
| **Product Usability** | Owners/Managers can update prices, toggle sold-out items, and add Amharic translations without technical support | Time to first menu publish; support requests per venue; frequency of menu edits |
| **Menu Usage** | Guests can open `/m/[slug]` quickly on mobile data and switch between English and Amharic smoothly | Menu view counts (`analytics`), mobile page load feedback, language switch usage |
| **QR Adoption** | Physical QR codes placed on tables/counters generate consistent real-world scans without needing per-table QR codes in MVP | Daily/weekly scan trends; venue feedback on placement & print legibility |
| **Feedback Usefulness** | Anonymous feedback provides actionable private insights owners actually review and act on | Feedback submission volume; % of feedback triaged (`IN_PROGRESS`/`RESOLVED`); owner interviews |
| **Guest Requests** | Guests can ask for staff assistance or submit a clearly understood, outlet-routed order request | Correct outlet and room/table context; staff response time; duplicate/abandoned request reports; guest and operator interviews |
| **Willingness to Pay *(Hypothesis)*** | Pilot venues perceive enough value from instant menu updates + private feedback to convert to a recurring paid plan after trial | Post-pilot renewal intent interviews, acceptable monthly ETB price range discovery (no pre-validated pricing assumed) |

---

## 4. Pilot Execution & Feedback Collection (`PROPOSED`)

- **Duration:** 2–4 weeks active usage per pilot venue.
- **Qualitative Check-ins:** Structured Day-3, Week-2, and End-of-Pilot interviews with each Business Owner/Manager.
- **Operational Monitoring:** Track critical errors, broken QR/slug issues, and spam feedback incidents.
- **Guest-request boundary:** Requests are not payments, confirmed orders, kitchen tickets, inventory reservations, or POS integration. Validate the venue's staff response workflow before enabling customer-facing request submission.
- **Cohort expansion:** Start with restaurants and cafés. Add hotel/resort pilots only after validating their multi-outlet, room-service, guest-service, language, and support workflows with the initial cohort.
- **Data governance:** Agree on a retention policy for feedback, guest notes, room/table references, and audit history before collecting real customer data.

---

## 5. Pilot Evaluation & Go / No-Go Decision Criteria (`PROPOSED`)

- **Proceed / Expand Paid Rollout if:**
  - Pilot venues actively maintain their menus and keep QR codes deployed throughout the pilot.
  - Zero cross-tenant or critical security incidents occur.
  - Owners confirm tangible value and express willingness to pay at a viable price point.
- **Iterate MVP Before Scaling if:**
  - Diners struggle with mobile loading or Amharic readability.
  - Owners report critical missing MVP workflows (e.g., bulk updates, specific feedback prompts).
- **Pivot / Pause if:**
  - QR scan adoption remains near zero despite proper table placement, or venues show no willingness to pay beyond free trial.
