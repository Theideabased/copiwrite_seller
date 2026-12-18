Keep the original product ZIP named `AI-Voice-Realism-Blueprint.zip` in this folder locally. Keep the 32-byte hexadecimal encryption key in `BLUEPRINT_BUNDLE_KEY` in `.env.local`.

Run `node --env-file=.env.local scripts/encrypt-blueprint.mjs` after updating the ZIP. Deploy only `blueprint.zip.enc` and set the same key in Vercel. Coordinate key changes with the matching bundle deployment.
