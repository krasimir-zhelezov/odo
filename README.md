<p align="center">
  <img src="assets/icon.png" width="120" alt="Odo icon" />
</p>

<h1 align="center">Odo</h1>

<p align="center">
  The private car tracker for iOS, Android and the web.<br />
  Mileage, fuel, service, documents and journeys, all kept on your device.
</p>

---

## Your data stays on your device

Odo has **no account, no server, no analytics, no ads and no tracking**.
I do not collect any data at all, and I couldn't even if I wanted to: there is no backend for it to go to.

- Everything you enter (cars, readings, fill-ups, parts, journeys, routes, reminders) is saved **only inside the app** on your phone, or in your browser's storage on the web.
- Deleting the app deletes the data. Backups are files you export yourself and keep wherever you choose.
- The source code is published here so anyone can check these claims for themselves.

### What the app connects to, and when

Odo only goes online for things you start yourself, plus one update check you can turn off, and talks directly to the service involved:

| When | Where | What is sent |
| --- | --- | --- |
| You tap **Check BG TOLL now** | `check.bgtoll.bg` (official BG TOLL register) | Your car's plate number |
| You open an **official check** for insurance or inspection | `guaranteefund.org` / `rta.government.bg`, opened inside the app | Your plate is filled into the official form; you solve the security code and submit it |
| A **map** is shown (Android, web) | `tile.openstreetmap.org` | Requests for map images of the area. Your route itself is drawn on the device and never uploaded |
| A **map** is shown (iOS) | Apple Maps | Handled by iOS, like any app showing a map |
| You **connect Spotify** (optional) | `accounts.spotify.com`, `api.spotify.com` | Sign-in, then a request for your recently played songs when a journey ends |
| The app opens (at most twice a day), or you tap **Check for Updates** | `api.github.com` (this repository's latest release) | Nothing about you or your car: a plain request for the latest version number. Turn it off in **Settings → About → Check automatically** |

Nothing is sent anywhere else.

## Features

- **Multiple cars**: name, make, model, year, plate, VIN, colour, fuel type and tank size.
- **Mileage**: log odometer readings and see an area chart of how the mileage grows, distance per month and your km/day and km/year pace.
- **Fuel**: litres, price per litre and total (enter any two, the third is calculated), full or partial tank and station. LPG cars log LPG and petrol fill-ups separately, each with its own consumption.
  **Scan the QR code** on a Bulgarian fiscal receipt to fill in the date and total (an experimental feature in **Settings → Experimental Features**). The camera picture is read on the phone and never saved or sent.
  Consumption is worked out tank to tank (L/100 km), with charts, monthly spend, cost per km and average price.
- **Parts and service**: 16 categories, quick presets, part price and labour, brand and the odometer reading at the change.
  Set a replacement interval to get **Upcoming service** reminders, so you never forget an oil change.
- **To do**: note problems (a leak, overheating, a warning light) with how urgent they are, and upgrades you'd like to do (sports seats, new speakers), each in a part category. Log the part when it's done and the item closes with a link to it.
- **Journeys**: press **Start** and Odo records your route, speed, average speed, top speed and duration.
  The route is drawn on a map, coloured by speed. Pause for stops on the way (fuel, shopping) and resume the same journey.
  Forgot to press Start? Turn on **automatic drive detection** (an experimental feature in **Settings → Experimental Features**) and Odo notices drives by itself, then asks when you open the app whether you were driving and in which car, so bus and train rides can be discarded.
- **Heat map**: all your journeys on one map, each road colored by how often you drove it. Pan and zoom it on Android and iPhone.
- **Documents and fees** (built for Bulgaria): annual inspection (ГТП), civil liability (Гражданска отговорност), vignette (Винетка), casco, vehicle tax, fire extinguisher (Пожарогасител) and your own reminders,
  with notifications 30, 7 and 1 day before expiry.
  - **Vignette**: checked against the official BG TOLL register in one tap.
  - **Insurance and inspection**: the official page opens inside the app with your plate filled in. You solve the security code, and Odo reads the dates and fills in the reminder for you.
- **Spotify (optional)**: see the songs you listened to on each journey.
- **Share to Instagram Stories**: turn a journey or your month or year into a story-sized picture and share it to Instagram or any other app. The picture is made on the phone; routes are drawn without a map, and the first and last 300 m are cut off by default so they don't show where you live.
- **Backup**: export and restore everything as a JSON file.
- **Update check**: Odo tells you when a new version is published here and opens the download.
- **English and Bulgarian**, and **light, dark or system** appearance.

## Install

Download the latest files from the [Releases](../../releases) page.

### Android

1. Download `Odo-1.2.0.apk` on your phone.
2. Open it. Android will ask you to allow installing apps from your browser or file manager; allow it for this install.
3. Tap **Install**.

### iPhone

Apple only allows apps outside the App Store through sideloading, so the iOS file (`Odo-1.2.0.ipa`) is **unsigned**.
Install it with a sideloading tool such as [AltStore](https://altstore.io) or [Sideloadly](https://sideloadly.io), which signs it with your own Apple ID.
With a free Apple ID, the app has to be refreshed in that tool every 7 days.

### Background location

To record a journey with the screen off, allow location **"Always"** (iOS) or **"Allow all the time"** (Android) when asked.
Location is only used while a journey is recording.

## Spotify

Spotify only lets each developer app connect a few allow-listed accounts, so Odo can't ship one shared Spotify login.
To use it, create your own free Spotify developer app:

1. Go to <https://developer.spotify.com/dashboard> and create an app with **Web API** selected.
2. Add the redirect URI `odo://spotify-auth`.
3. Copy the app's **Client ID** into **Settings → Spotify** in Odo and tap **Connect Spotify**.

The sign-in uses PKCE, so there is no client secret and no server; the tokens stay on your device.

## Building from source

The code is published for transparency (see [License](#license)). To verify that it does what this page says, you can build it yourself:

```bash
npm install
```

```bash
npx expo start
```

It is an [Expo](https://expo.dev) (React Native) app written in TypeScript. Screens are in `src/app`, shared UI in `src/components` and the logic (local storage, statistics, GPS tracking, official checks, translations) in `src/lib`.

## License

**All rights reserved.** The source code is public only so that anyone can inspect it and confirm the app is safe.
It is not open source: you may not copy, modify, redistribute or reuse it. See [LICENSE](LICENSE) for the details.
