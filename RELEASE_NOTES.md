# Odo 1.2.0

A to-do list for problems and upgrades, sharing to Instagram Stories, maps you can move on Android, and two experimental features: automatic drive detection and fuel receipt scanning. For Android and iPhone.

## New

- **To do: problems and upgrades**: note a problem with the car (a leak, overheating, a warning light) or an upgrade you want (sports seats, new speakers), in the same categories as parts. Problems have an urgency: *Watch*, *Fix soon* or *Don't drive*; anything marked *Don't drive* shows in red at the top of the Garage. When it's done, tap **Fix with a part** and log the part: the item closes with a link to it. You can also pick the item when adding a part, or close it without a part (fixed, went away, or won't fix). The full list is under **Logs → To do**. The odometer reading is optional.
- **Share to Instagram Stories**: open a journey and tap **Share as Story**, or tap **Share Your Stats** in the Garage for this month or this year. Odo makes a story-sized picture with the route and stats, and you share it to Instagram (choose Story), WhatsApp, Photos or any other app. The route is drawn without a map, and by default the first and last 300 m are cut off so the picture doesn't show where you live or work.
- **Experimental Features**: a new screen in **Settings** for features that are still being tested. They are off until you turn them on, and they may change or be removed in a later version. Two to start with:
  - **Automatic drive detection**: Odo records your drives without you pressing Start. When you next open the app it asks **Were you driving?** and shows the route, distance and time. Pick the car and save it, or tap **I wasn't driving** if you were on a bus, a train or in someone else's car. Odo can't tell those apart from a car, so nothing is saved until you choose.
    - To save battery, GPS stays off while the phone stands still. It turns on only after you move about 200 m from where the phone last stood, and turns off again a few minutes after you stop. Walks and bike rides are ignored, and drives under 1 km are dropped.
    - Needs location "Always" (Android: "Allow all the time"). On Android a notification shows while Odo checks for a drive.
    - Pressing Start by hand works as before; detection pauses while you record a journey yourself.
    - Detected journeys are marked "detected automatically", and the songs you played on Spotify are attached as usual.
  - **Scan fuel receipts**: tap **Scan Receipt** when adding a fill-up and point the camera at the QR code at the bottom of a Bulgarian fiscal receipt. Odo fills in the date and the total. The QR code doesn't include the litres, so Odo works them out from the price per litre (suggested from your last fill-up), or you type them in.

## Improved

- **Maps you can move on Android**: journey maps and the heat map now pan, pinch to zoom and rotate, like on iPhone. They still use OpenStreetMap, with no Google account involved, and your routes are still drawn on the phone.
- **Lines of categories and presets scroll to the one that's selected**, so a preset that picks a category further along no longer leaves it hidden off the edge.
- **A journey's route breaks where you paused** on Android, instead of drawing a straight line across the stop.

## Download

| Platform | File | How to install |
| --- | --- | --- |
| Android | `Odo-1.2.0.apk` | Open it on your phone. It updates 1.1.0 and 1.0.x in place and keeps your data |
| iPhone | `Odo-1.2.0.ipa` | Unsigned; install with AltStore or Sideloadly using your Apple ID. It updates earlier versions in place and keeps your data |

The app asks for the camera only when you first scan a receipt, and for location "Always" only if you turn on drive detection.

## Privacy

No new connections. Share pictures are made on the phone and only leave it when you share them. The receipt scan reads the QR code on the phone; the camera picture isn't saved or sent anywhere. Detected drives are worked out and stored on your device, like journeys you record yourself, and a drive you discard is deleted.

## Checksum (SHA-256)

```
3d464f2d5abb857fe446667140a0fc86c548e14c81cc4fffacf6a320bce1584e  Odo-1.2.0.apk
5b0d8d945a803599c1024eeb8c5ff43eade7babf9eb871977be9c53a2f3f1ce0  Odo-1.2.0.ipa
```

---

# Odo 1.1.0

Pause a journey at a stop, a heat map of the roads you drive, separate LPG and petrol fill-ups, a fire extinguisher reminder, new part categories and an update check. For Android and iPhone.

## New

- **Heat map of your journeys**: every recorded journey on one map, with each road colored by how many times you drove it, from blue (once) to yellow (most often). Shows the length of road you've covered and your most-driven stretch. Open it from the Drive tab. On iPhone you can pan and zoom it.
- **New part categories**, each with its own presets:
  - **Cooling**: radiator, thermostat, water pump, radiator fan, coolant hoses and reservoir, intercooler, air intake
  - **Fuel System**: fuel pump, fuel filter, injectors, pressure regulator, fuel lines, fuel tank
  - **Audio**: radio, speakers, subwoofer, amplifier, antenna, audio wiring
- **Pause a journey**: stopping at a fuel station or a shop no longer means ending the journey and starting a new one. Tap **Pause**, then **Resume** when you drive on. While paused, GPS is off, the screen can sleep and the time isn't counted in the journey's duration or averages. The journey shows how long it was paused.
- **Update check**: Odo tells you when a new version is out and opens the download. It checks GitHub at most twice a day, and you can turn it off or check yourself in **Settings → About**. This is the last version you need to install by hand to hear about the next one.
- **LPG cars: log LPG and petrol fill-ups separately.** Pick LPG or Petrol when adding a fill-up. Each tank gets its own consumption (L/100 km), spend and price, so a petrol top-up no longer throws off your LPG figures. The fuel log can show both tanks together or one at a time. Fill-ups you logged before count as LPG; open one to switch it to Petrol.
- **Fire extinguisher reminder** (Пожарогасител): always listed under Documents & fees next to inspection, civil liability and vignette, with 1, 2 and 5 year presets, so you know when it's due for service or replacement.
- The demo car now includes a week of city drives, so the heat map has something to show.

## Improved

- **New launch screen**: the Odo speedometer on blue, centred, instead of a stretched placeholder image.
- **The screen stays on while a journey is recording**, so the phone doesn't lock itself mid-drive. You can still turn the screen off yourself. Once you stop the journey, the screen sleeps normally again.
- **More accurate average consumption** when you log partial fill-ups between full tanks. The average used to lean too much on the last stretch before a full tank.
- **Saving is faster on Android**, especially on older phones. Reminders close as soon as you tap Save, and saving anything no longer rewrites all your recorded routes. Your existing data is moved to the new format automatically the first time you open 1.1.0.

## Download

| Platform | File | How to install |
| --- | --- | --- |
| Android | `Odo-1.1.0.apk` | Open it on your phone. It updates 1.0.x in place and keeps your data |
| iPhone | `Odo-1.1.0.ipa` | Unsigned; install with AltStore or Sideloadly using your Apple ID. It updates 1.0.0 in place and keeps your data |

## Privacy

The heat map is worked out on your device from journeys already stored there. Only map images are downloaded (Apple Maps on iPhone, OpenStreetMap on Android).

One new connection: the update check asks GitHub for the latest Odo version when the app opens, at most twice a day. It sends nothing about you or your car, and you can turn it off in **Settings → About**.

## Checksum (SHA-256)

```
67a2bf489c388a142f5732f5ef7439932aa8cd463f80615b6868f44901666a80  Odo-1.1.0.apk
16a8daa1f1dfbc8e4c9e56e1df34c5bfeff2991a77ff4c3d11ce3f8c587cfc30  Odo-1.1.0.ipa
```

---

# Odo 1.0.1 (Android)

A fix for Android only. The iPhone app stays at 1.0.0.

## Fixed

- Odo closed immediately after opening on Android. This affected every Android phone running 1.0.0.

## Download

| Platform | File | How to install |
| --- | --- | --- |
| Android | `Odo-1.0.1.apk` | Open it on your phone. If 1.0.0 is installed, it updates in place and keeps your data |
| iPhone | No change | Keep using `Odo-1.0.0.ipa` from the 1.0.0 release |

---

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
- The Android app is signed with Odo's own release key. Future updates will be signed with the same key, so they install over this version.

---

## GitHub repository description (paste into "About")

Odo: a private car tracker for iOS, Android and web. Mileage, fuel, service, documents and journeys, all stored locally on your device. No account, no server, no data collection. Source published for transparency.
