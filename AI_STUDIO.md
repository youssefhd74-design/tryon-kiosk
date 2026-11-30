# Instructions for the AI Studio agent

Paste this into AI Studio after importing the project, before asking for any change.

---

This is a multi-store try-on kiosk (React + TypeScript + Vite + Tailwind v4 + Firebase Firestore/Auth, deployed to Cloud Run).
Read README.md first. Follow these rules on every change:

1. **Protected engine files: do not rewrite, refactor, "simplify" or reformat:**
   - `src/engine/beauty/BeautyEngine.ts` (WebGL makeup renderer and shader)
   - `src/engine/optics/measure.ts` (face measurements; only the numbers in `SHAPE_RULES` may change)
   - `src/engine/optics/FrameRenderer.ts` (frame placement on the face)
   - `src/engine/optics/frameImage.ts` (background removal for frame photos)
   - `src/vision/mediapipe.ts`, `src/vision/oneEuro.ts` (tracking and smoothing)
   If a task seems to need a change there, stop and explain what you'd change and why, without changing it.
2. **All data access goes through `src/data/repo.ts`.** Don't call Firestore from components. Keep demo mode working: every repo function has a `DEMO` branch.
3. **Firestore costs matter.** No new realtime listeners besides `watchProducts`. Stats stay buffered (`track()` + `flushStats()`), never one write per tap.
4. **Security:** if you add a collection or field, update `firestore.rules` in the same change. Store admins may only edit `name`, `theme`, `settings` on the store doc; modules, active and admins are superadmin-only.
5. **Routes:** `/:slug` kiosk (public), `/admin`, `/admin/:slug`, `/super`. New slugs must not collide with these (see `RESERVED` in `src/super/SuperAdmin.tsx`).
6. **Store types:** `beauty` | `optics`. A new type = new kiosk component in `src/kiosk/`, a product form in `src/admin/`, a value in `StoreType` and `DEFAULT_MODULES` in `src/types.ts`.
7. Make the smallest change that does the job, and list every file you touched.

## Firebase wiring

Firebase is configured in exactly one place: `src/firebase.ts`, which reads `VITE_FIREBASE_*` variables.
When you provision Firebase, put the config values in those variables (or directly in the `config` object in that file)
and set `VITE_FIREBASE_DATABASE_ID` if the database isn't `(default)`. Deploy `firestore.rules` as the security rules.
