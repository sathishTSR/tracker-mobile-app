# pickIt — Missing Features & UX Roadmap

> Target baseline: **alpha 1.0.0** (Offline-first Android expense tracker with encrypted SQLite vault, notification listener, floating overlay, and splits).

---

## 1. Onboarding, Permissions & Sideload UX
- [x] **Restricted Settings Helper (Android 13+/14+/15+)**: Added **"Open App Info"** (`Settings.ACTION_APPLICATION_DETAILS_SETTINGS`) and Restricted Settings guidance on permission banners, Settings → Rules, Settings → Instructions, and Onboarding Step 1.
- [x] **Visual Onboarding Instructions Flow**: Added `OnboardingModal` (4 illustrated steps with **Skip** button, shown once on first install and reopenable from `Settings → Instructions`).
- [ ] **Default Starter Rules Prompt**: Offer one-tap setup of common Indian bank/UPI presets (`HDFC Bank Debit`, `Bank / UPI Debit`, `UPI Paid Alert`) right after selecting monitored apps instead of burying presets inside `Settings → Rules → + New Rule`.

---

## 2. Core Expense Management & Search
- [ ] **Date & Time Picker in Expense Modal**: Allow picking/editing `spentAt` date and time when adding or editing an expense (currently defaults to `Date.now()` with no date/time control in `ExpensePromptModal.js`).
- [ ] **Search & Filter Transactions**: Add a lightweight search bar on the Dashboard (`Transactions`) to filter by note, category, subcategory, merchant, or amount.
- [x] **Custom Categories & Subcategories**: Added `Settings → Categories` (`CategoryManagerSection.js`) with create/edit/delete, custom colors & subcategories, live sync with the floating overlay (`ExpenseOverlayManager.kt`) + multi-select categories in overlay, and backward-compatible JSON export/import (`schemaVersion: 2`).
- [ ] **Undo on Delete / Ignore**: Show a brief undo toast/bar after deleting an expense, deleting a split, or ignoring a pending notification instead of requiring immediate confirmation for low-risk actions.
- [ ] **Swipe Actions on Cards**: Support swipe-to-ignore / swipe-to-track in `ListenersModal` and swipe-to-edit / swipe-to-delete on transaction pills.
- [ ] **Duplicate / Quick-Repeat Expense**: Add a "Repeat" action in the expense detail sheet for recurring daily spends (tea, coffee, petrol, meals).

---

## 3. Dashboard & Analytics UX
- [x] **Tap Category Tile to Filter**: Tapping any category tile in **Spend Breakdown** filters `Transactions` (and dims unselected category tiles at `0.28` opacity, matching the `7-Day Spend Trend` bar interaction) with a dismissible category pill on the `Transactions` header.
- [ ] **Month Selector Dropdown**: Add a previous-months dropdown under the **Month** tab (mirroring the **Week** dropdown) so users can inspect past months without switching to `All`.
- [ ] **Monthly / Weekly Budget Target**: Optional spend limit per week/month with a subtle progress indicator on the `Overall Spend` hero card.
- [ ] **Period Comparison Indicator**: Show a compact delta badge on `Overall Spend` (e.g., `↓ 12% vs last week`) when viewing Week or Month.
- [ ] **Quick-Clear Selected Day From Anywhere**: Ensure tapping anywhere outside or a clear indicator in `Transactions` makes active day filtering obvious even when scrolled deep into the list.

---

## 4. Splits & Settlement UX
- [ ] **Unequal / Custom Split Shares**: Allow switching between **Equal Split** and **Custom Amounts / Percentages** per participant when creating or editing a split (`SplitsTab.js` and `ExpensePromptModal.js`).
- [ ] **Link Settlement Expense to Split**: When someone pays you back or you mark a participant paid, optionally record or link the settlement transaction automatically without inflating spend totals.
- [ ] **Share Split Summary**: Add a "Copy / Share Summary" button on split cards (using Android share sheet) listing total, per-person share, and pending/paid status.
- [ ] **Filter Splits (Open / Settled)**: Add a simple `Open` / `Settled` toggle on the Splits tab once the list grows.
- [ ] **Participant `+ Add` in Native Overlay**: Bring the `+ Add` friend chips UX (`SplitsTab` / `ExpensePromptModal`) to the native Android overlay editor when marking a popup expense as a split.

---

## 5. Notification Rules & Floating Overlay
- [x] **Overlay Bubble Position Helper in App**: Added `Settings → Popup` (`PopupHelperSection.js`) with live miniature preview, 6 quick snap corners/edges, full-screen 1:1 drag/tap placement confirmation, and a live native `WindowManager` preview bubble synced to `ExpenseOverlayManager.kt`.
- [x] **Overlay Note Default & Size (`ExpenseOverlayManager.kt`)**: Cleared `initialText = draft.title` so the Note field starts empty with `"Add a note..."` hint and multi-line taller `EditText` (`minLines = 3`, `maxLines = 5`).
- [x] **Tracked Items Still Listed in Listeners (`ListenersModal`)**: Removed the `Added` tab from `ListenersModal` so expenses saved via the floating popup or Listeners disappear from Listeners (`expenseStatus = "tracked"` remains in SQLite for `Last 10 Notifications` & backup compatibility), and strengthened duplicate notification suppression across re-posts/restarts.
- [ ] **Rule Dry-Run / Test Mode**: Let users test a keyword rule + amount extractor against their stored notification history before saving to verify it matches the right alerts.
- [ ] **Sender Auto-Suggestions**: Pre-fill or suggest recent senders seen in stored notifications when adding `Sender to Track` chips in the Rule Editor.
- [ ] **Batch Actions in Listeners Modal**: Multi-select or "Track All Detected" / filter by app in Pending Notifications.
- [ ] **Overlay Quick-Dismiss & Snooze**: Add an explicit close `✕` target when dragging the floating bubble (similar to chat-heads) and remember position cleanly across screen orientations.

---

## 6. Security, Backup & Migration
- [ ] **Biometric Unlock (Fingerprint / Face)**: Add optional `BiometricPrompt` unlock in `VaultScreen` when PIN is enabled, keeping PIN as fallback.
- [ ] **Encrypted Portable Backup Option**: Offer an optional passphrase-encrypted `.pickit` backup alongside plain JSON export so backups uploaded to cloud drives remain private.
- [ ] **Import Mode Choice (Merge vs Replace)**: Let users choose between **Merge with existing data** (current default) and **Clean Restore (Replace)** when importing a backup.
- [ ] **CSV Export**: Export filtered or all expenses as a `.csv` spreadsheet for Excel/Google Sheets analysis.
- [ ] **Auto-Lock Timeout Setting**: Configurable background lock delay (Immediate, 1 min, 5 min) when PIN lock is enabled.

---

## 7. Visual Polish, Dark Mode & Release Readiness
- [x] **In-App Dark Theme**: Implemented full Dark Theme support in `theme.js` (`ThemeProvider`, `System`/`Light`/`Dark` selector in Settings), matching dark splash (`values-night/colors.xml`), `app.json` `"userInterfaceStyle": "automatic"`, and native overlay palette (`ExpenseOverlayManager.kt`).
- [ ] **Smaller Phone-Only Release APK**: Add ABI split or `arm64-v8a` / `armeabi-v7a` release profile (~22–32 MB instead of ~67 MB with emulator `x86`/`x86_64` libs) for faster sharing.
- [x] **Play Internal Testing / Signing Setup**: Configured release keystore signing in `android/app/build.gradle` + `android/keystore.properties.example` (outside `debug.keystore`) for signed APKs and `.aab` (`bundleRelease`) via Android Studio or Gradle.
- [ ] **Automated Tests**: Add unit tests for rule matching (`NotificationRuleMatcher`), SQLite migrations (`NotificationVaultDb`), backup import/export backward compatibility, and split share rounding.
