# Mobile Release Flow

This Expo app is configured for two Android targets:

- `qa`: installable APK for direct tester distribution. Uses `com.leosoltan47.isthisworthitnorthcyprus.qa` so it can live alongside the Play build.
- `release`: Play-ready AAB for beta or production submission. Uses `com.leosoltan47.isthisworthitnorthcyprus`.

## One-time setup

1. Log in to Expo: `npx eas-cli login`
2. Initialize the project the first time if EAS prompts you to link it.
3. Create a Google Play service account JSON and place it at `../.secrets/google-play-service-account.json`
4. Make sure the Android package names above match the package names you intend to keep. Changing them later creates a different app in Google Play.

## QA APK

Build a signed APK and share the generated install link with testers:

```bash
npm run android:qa
```

For local device testing with the QA application id:

```bash
npm run android:start:qa
```

## Play Beta

Build the store bundle:

```bash
npm run android:release
```

Submit the latest store build to the Play beta track as a draft release:

```bash
npm run android:submit:beta -- --latest
```

## Play Production

Reuse or rebuild the store bundle, then submit it to the production track as a draft release:

```bash
npm run android:submit:production -- --latest
```

## Notes

- `eas.json` uses remote app version management and auto-increments Android `versionCode` for every cloud build.
- `beta` and `production` submissions intentionally stay in draft so rollout still requires a manual confirmation in Google Play Console.
- If you need to inspect the resolved Android config before building, run `npm run config:android`.
