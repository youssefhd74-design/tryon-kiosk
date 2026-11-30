# Try-on kiosk

One platform, many shops. Each shop gets its own kiosk link, its own admin, and its own catalogue.

| Store type | What the customer does | What the shop manages |
|---|---|---|
| **Optics** | Sits down, looks at the screen for ~2 s. Gets their face shape, frame size, pupil distance (estimate), and the frames **in stock** that suit them, then tries them on live. | Frames: front photo (background removed automatically), shape, size from the temple (52-18-140), price, in-stock switch |
| **Beauty** | Swipes through lipstick, eyeshadow, blush and nail polish on their own face and hand | Shades: colour, finish, ombre, price, in-stock switch |

All tracking runs **on the device** (Google MediaPipe): no API keys, no per-scan cost.

## Routes

| Link | Who | What |
|---|---|---|
| `/{slug}` | Public (the kiosk tablet) | The shop's mirror, e.g. `/nour-optics` |
| `/admin` → `/admin/{slug}` | Store admin (Google sign-in) | Products and stock, settings, stats |
| `/super` | Superadmin | Create stores and slugs, pick the type and modules, set admins, turn kiosks on and off |

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Without Firebase settings the app runs in **demo mode**: two sample stores (`/demo-beauty`, `/demo-optics`), with everything saved in the browser.
The camera needs **https** (or localhost).

## Connect Firebase (once)

1. Create (or let AI Studio create) a Firebase project with **Firestore** and **Authentication → Google** enabled.
2. Put the web config values into `.env` (see `.env.example`) or AI Studio's secrets.
3. Publish `firestore.rules` as the Firestore security rules.
4. In the Firestore console, create document **`config/superadmins`** with field `emails` (array) = your Google email(s) in lowercase.
5. Open `/super`, sign in, and create the first store.

## Data model (Firestore)

```
config/superadmins                 { emails: [...] }
admins/{email}                     { stores: [slug, ...] }               ← "My stores" list (kept in sync automatically)
stores/{slug}                      name, type, active, modules, theme, settings
stores/{slug}/private/access       { adminEmails: [...] }                ← not publicly readable
stores/{slug}/products/{id}        BeautyProduct | Frame
stores/{slug}/stats/{YYYY-MM-DD}   { sessions, scans, counts: { code: n } }
```

Cost notes: a kiosk opens one live listener on its products (new stock appears without a reload) and writes stats at most once a minute.
Frame photos are stored inside the product document as compressed WebP (~10–60 KB each), so no Storage bucket is needed.

## Optics: what to know

- **Scale:** the iris is ~11.7 mm wide on nearly everyone, so it's used as a ruler. PD and face width are **estimates (about ±2 mm)**. The kiosk says so, and the optician confirms before lenses are made.
- **Face shape:** styling rules, not science. The thresholds in `src/engine/optics/measure.ts → SHAPE_RULES` are first guesses.
  **Calibrate them:** open the kiosk with `?debug=1` (e.g. `/demo-optics?debug=1`), scan 15–20 people whose face shape is obvious, note the three ratios, and adjust the numbers.
- **Frame photos:** frame flat, facing the camera, plain white or light background, filling most of the photo. Then line up the blue line with the lens centres.
- **Size:** the total frame width is computed from the temple numbers (2 × lens + bridge + 10 mm) and compared with the face width.

## Beauty: what to know

The renderer re-colours real pixels on the GPU and uses colour to find the real lip, nail and skin edges, so the colour follows the actual lip line instead of a drawn outline. Tuning is in `FIN` inside `src/engine/beauty/BeautyEngine.ts`.

## Project layout

```
src/
  engine/beauty/BeautyEngine.ts   WebGL makeup renderer (protected)
  engine/optics/                  measure, recommend, FrameRenderer, frameImage (protected)
  vision/                         MediaPipe loading + One Euro smoothing (protected)
  data/repo.ts                    ALL data access (Firestore or demo)
  data/auth.ts, data/seed.ts      sign-in, sample catalogues
  kiosk/                          KioskPage → BeautyKiosk | OpticsKiosk
  admin/                          store admin screens
  super/                          superadmin screen
firestore.rules                   security rules
AI_STUDIO.md                      rules for the AI Studio agent
```
