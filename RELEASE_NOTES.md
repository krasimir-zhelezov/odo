# Odo 1.0.0

The first release of Odo, a private car tracker for Android and iPhone. Everything you enter stays on your device: no account, no server, no tracking.

## What's inside

- **Multiple cars** with plate, VIN, fuel type and tank size
- **Mileage log** with an area chart, distance per month and your driving pace
- **Fuel log** with tank-to-tank consumption (L/100 km), monthly spend and cost per km
- **Parts and service log** with 13 categories, presets and **upcoming service** reminders
- **Journey recording**: route on a map coloured by speed, average and top speed, duration
- **Documents and fees** for Bulgaria: ГТП, Гражданска отговорност, Винетка, Каско, Данък МПС, with reminders before they expire
  - One-tap vignette check in the official BG TOLL register
  - Insurance and inspection checks open the official page with your plate filled in; you solve the security code and Odo fills in the dates
- **Spotify (optional)**: the songs you played on each journey
- **Backup and restore** as a JSON file
- **English and Bulgarian**, light and dark mode

## Download

| Platform | File | How to install |
| --- | --- | --- |
| Android | `Odo-1.0.0.apk` | Open it on your phone and allow installing from this source |
| iPhone | `Odo-1.0.0.ipa` | Unsigned; install with AltStore or Sideloadly using your Apple ID |

## Privacy

Odo collects no data. It only goes online when you ask it to: a vignette or official check (sends your plate to that official service), map images (OpenStreetMap or Apple Maps) and, if you connect it, Spotify. The full list is in the README.

## Good to know

- To record journeys with the screen off, allow location "Always" / "Allow all the time".
- Spotify needs your own free Spotify developer app (redirect URI `odo://spotify-auth`); see the README.
- The Android build is signed with a development key, so a future version with a different key may need you to uninstall this one first. Export a backup before uninstalling.

---

## GitHub repository description (paste into "About")

Odo: a private car tracker for iOS, Android and web. Mileage, fuel, service, documents and journeys, all stored locally on your device. No account, no server, no data collection. Source published for transparency.
