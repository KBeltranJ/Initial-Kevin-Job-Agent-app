# Kevin Job Agent — Version 1

This is an installable Progressive Web App (PWA) starter.

## What works now
- Mobile-first dashboard
- Fit scores
- Resume A/B/C recommendations
- Save / Skip / Applied tracking
- Salary and location preferences
- Local storage on the device
- Offline support
- Android install after hosting

The current jobs are demo entries so you can test the interface.

## Host with GitHub Pages
1. Create a GitHub repository named `kevin-job-agent`.
2. Upload every file and folder from this package to the repository.
3. Open repository Settings > Pages.
4. Set Source to `Deploy from a branch`.
5. Select branch `main` and folder `/(root)`.
6. Save.
7. Open the HTTPS URL GitHub gives you on Android.
8. In Chrome, tap the three-dot menu > Add to Home screen / Install app.

## Security
Never put an OpenAI API key directly in `app.js` or any browser file.
Live job search should be added through a secure backend.

## Search Chat (BA agent preferences)
The **Search Chat** tab lets Kevin enter natural-language search instructions. The guided, local interface recognizes simple salary and location changes immediately. Other requests are saved as instructions for future searches. It is not a live OpenAI-powered chat and does not itself run a job search.

When signed into the existing Supabase account, the app stores instructions in `public.user_search_instructions` with per-user Row Level Security. Only a signed-in user's own row is accessible via the app. The existing Kevin BA Job Shortlist automation reads these preferences before the next daily search through the connected Supabase management tool. If cloud sync is unavailable, instructions remain on that browser and cannot affect the scheduled search until synced. The app never publishes the instructions in `jobs.json` or the repository.

The **Discuss in ChatGPT** action copies preferences to the clipboard and opens ChatGPT for a separate conversation; users must paste/send their prompt. This app does not embed an AI model or transmit messages directly into a ChatGPT conversation.
