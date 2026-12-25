# PhishGuard
**Problem:** people lose money and accounts because they cannot tell fake pages and messages from genuine ones.
**Solution:** learn by practising safely: compare, check links, take a quiz, run a login drill.

## Run (Node.js 18 or newer)
    npm start
Open http://localhost:3000 (do not use Live Server for this version).

## Google reputation check (optional)
Create an API key with Safe Browsing enabled in Google Cloud Console, then set it before starting.
- PowerShell: `$env:SAFE_BROWSING_KEY="your-key"; npm start`
- Mac/Linux: `SAFE_BROWSING_KEY=your-key npm start`

Never commit the key. The API is for non-commercial use and uses a v5alpha1 endpoint, which may change.

## Deploy
Push to GitHub, create a Render "Web Service", start command `npm start`, add the key as an environment variable.
data.json can be lost on redeploy or restart on free hosting; use a database for permanent data.

## 3-minute demo
1. Problem. 2. Spot the fake. 3. Check a link. 4. A judge takes the quiz on a phone while the Live page updates. 5. Report a scam. 6. Limits and next steps.

## Limitations
Scores and reports are anonymous and unverified, so they can be faked. First and repeat averages are not a matched before/after study. Rate limiting is basic.

## Future scope
Database, moderator login, matched pre/post test, Hindi and Marathi.
