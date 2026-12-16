# packnroute

A family trip planner that installs on Android and iPhone and works offline: itinerary, packing lists, budget,
bookings, documents, map, weather and a kid mode. All data stays on the phone. No accounts, no API keys.

## Publish on GitHub Pages (once)

1. Optional: rename the repository to `packnroute` (GitHub: **Settings → General → Repository name**).
   The app's address follows the repository name automatically.
2. Make the repository public (**Settings → General → Danger Zone → Change visibility**).
   Pages on a free account needs this.
3. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
4. Push the code to `main`. The **Actions** tab shows "Deploy to GitHub Pages". If it ran before step 3,
   open it and choose **Re-run all jobs**.
5. The app is at `https://<your-user>.github.io/<repository-name>/`.

## Install

**Android (Chrome):** open the address, tap **⋮ → Install app** (or the Install button in the app).

**iPhone (Safari):** open the address, tap **Share → Add to Home Screen → Add**.
Do this before entering data. The installed app has its own storage, separate from Safari.

Open the installed app once while online, then it works offline.

## Share a trip between phones

Trip **Home → Share trip**: a link (no attachments) or a file (everything), with an optional passphrase.
On the other phone: **📥 Import**, then choose the file or paste the link. On iPhone always paste or choose
inside the installed app, because a tapped link opens Safari.

## Limits

- Map tiles are kept only for areas you have viewed (OpenStreetMap does not allow downloading for offline use).
- Drive times come from the free OSRM demo server. Without it you see straight-line distance, labelled.
- Notifications appear only while the app is open. Use **Calendar reminders** for alerts when it is closed.
- Documents are stored unencrypted on the phone. Keep a screen lock, and export a backup now and then.

## Develop

    npm install
    npm run dev      # local server
    npm test         # unit tests
    npm run build    # type check and production build

Data model: `src/lib/model.ts`. Merge rules: `src/lib/merge.ts`. To add German or Tamil: `src/lib/i18n.ts`
(names of categories and built-in template items are not yet translatable).
