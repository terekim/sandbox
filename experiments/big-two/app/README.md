# Big Two, the app

The iPhone and Android app, built with Expo (React Native). It plays exactly the same game as the web version
because both import the same rules file, `../engine.js`, which the rooms server (`../server`) runs too.

- Practice against bots on the phone, no signal needed.
- Friend rooms with a 4 letter code (the host picks play to the last or first out wins) and the public lobby,
  once `SERVER` in `src/game.ts` points at the deployed rooms worker.
- `bigtwo://room/ABCD` opens a room directly.

## Try it on your phone

On a computer on the same Wi-Fi as your phone:

```bash
npm install
npx expo start
```

Then scan the QR code with the camera (iPhone) or the Expo Go app (Android). Expo Go must support SDK 58.

## Without a computer

The project is `@terekim/big-two` on Expo. `eas update --branch main --environment preview` publishes the current
code, and Expo Go opens it from `exp://u.expo.dev/4612cdfa-8c17-4b6e-8c8c-86b7e0a8b2fa?channel-name=main` or from the
update's page on expo.dev. The runtime is tied to the SDK (`exposdk:58.0.0`), which is what Expo Go can load.

## Where things are

- `src/game.ts`: the one connection (a table on the phone, or a room on the server) that every screen reads.
- `src/app/`: screens (Expo Router). `index` is home, `practice`, `room/[code]` is the waiting room and the table.
- `src/ui/`: the table, your hand (tap or slide to pick cards, Reanimated and Gesture Handler), sheets, cards.

Checks: `npx tsc --noEmit`, and `node ../test.mjs` for the rules. The web build of the app
(`npx expo export -p web`) is only for testing in a browser; the real web version is `../index.html`.

Not built yet: push notifications, sounds, invite links that open the app (universal links), store builds (EAS).
