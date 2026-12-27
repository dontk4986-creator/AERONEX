# Squad AI Tag — Solo 3D prototype

A mobile-first, landscape 3D drone-tag arcade prototype built with Three.js and Capacitor 6.

## Included in this first milestone

- Procedurally-created 3D drones with animated rotors and hovering movement
- Tap a drone or use the center tag button to send a virtual energy pulse
- Drone tag points, waves, health and energy HUD
- Supply drops that restore health and energy
- Medkit and temporary boost buttons
- Android debug APK workflow using GitHub Actions

This is a solo prototype. Multiplayer, ARCore tracking, computer-vision recognition, sound, menus/settings, and production 3D art are not included yet.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local Vite URL on your computer or phone on the same Wi-Fi network.

## Build Android APK

1. Create a new GitHub repository.
2. Upload the contents of this folder to the repository root.
3. Push to `main` (or `master`), or open **Actions** and run **Build Squad AI Tag Android APK**.
4. When the workflow finishes, open its run page.
5. Under **Artifacts**, download `squad-ai-tag-solo-debug-apk`.
6. Extract the ZIP to get `app-debug.apk`.

The APK is a debug build, suitable for testing. A Play Store release needs a signed release build.

## Controls

- Drag on the game view to look around.
- Tap a drone to tag it.
- Use **TAG PULSE** to tag the drone at the center of the screen.
- **BOOST** activates a short movement boost effect.
- **MEDKIT** restores health when available.
- Walk close to a supply drop to collect it.

## Project structure

```text
squad-ai-tag-solo/
├── .github/
│   └── workflows/
│       └── android.yml
├── src/
│   ├── main.js
│   └── style.css
├── index.html
├── package.json
├── capacitor.config.json
└── README.md
```

## Notes

- Drones, arena geometry, effects, and supply crates are generated in code. No third-party game assets are bundled.
- Three.js is bundled by Vite, so gameplay does not need a CDN at runtime.
- This is an early playable foundation, not a finished commercial game. Test on the target Android phone and tune performance before adding the multiplayer/AR milestone.
