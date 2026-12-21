# Omr (عمر)

A quiet, local-only journal. Three times a day it asks you three questions.
Everything stays on your device: no account, no server, nothing sent anywhere.

## 1. Run it on your computer

Open the Terminal, go into this folder, then:

```bash
npm install      # first time only
npm run dev      # then open http://localhost:5173
```

Press `Ctrl + C` in the Terminal to stop it. On the computer, sample entries are on so you can see how it looks.

## 2. Try it on your iPhone (same Wi‑Fi, for testing)

```bash
npm run phone
```

The Terminal prints a line like `Network: https://192.168.1.23:5173/`. Type that into Safari on your iPhone.
Safari warns "This connection is not private" (the test certificate is self-made): tap **Show Details**, then **visit this website**.
This is only for testing. For daily use, put Omr online (step 3).

## 3. Put Omr online for free (GitHub Pages)

Hosting only delivers the app's files to your phone. Your entries never leave the device.

**Once:**

1. Make a free account at github.com.
2. Click **+** (top right), then **New repository**. Name it `omr`, choose **Public** (free Pages needs this; only the app's code is public, never your entries). Click **Create repository**.
3. On the new page, click **uploading an existing file**.
4. In the Terminal, in this folder, run:
   ```bash
   npm run site
   ```
   This builds the app and opens the `dist` folder in Finder.
5. Select **everything inside** `dist` (not the folder itself) and drag it into the GitHub page. Click **Commit changes**.
6. In the repository, go to **Settings**, then **Pages**. Under "Branch", choose **main** and **/ (root)**, then **Save**.
7. After a minute or two, the page shows your address, like `https://YOURNAME.github.io/omr/`.

**To update later:** run `npm run site` again, then on GitHub click **Add file**, then **Upload files**, drag in everything from `dist`, and commit. Installed phones pick up the new version the next time Omr opens (sometimes the time after).

## 4. Install it on your iPhone

1. Open your address (`https://YOURNAME.github.io/omr/`) in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open Omr from its new icon. From now on it works offline.

Good to know:
- The Home Screen app keeps its **own** entries, separate from Safari. Always use the icon.
- If you've written entries somewhere else (Safari or the test address), make a backup there (Settings, Backup) and restore it in the installed app.
- In Settings, **Add reminders to Calendar** sets up the daily reminders.
- Make a backup every couple of weeks and save it to iCloud Drive. Omr reminds you after 14 days.
- Deleting the Home Screen app deletes its entries, so back up first.

## Where to change things

- Questions and the Claude instruction text: `src/config/questions.ts`
- Default slot times: `src/config/slots.ts` (or change them in the app's Settings)
- Colours and fonts: `src/index.css`
- App icon: the `icon-*.png`, `apple-touch-icon.png` and `favicon*` files in `public`
