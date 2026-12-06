# Experience booking prerender fix

- Moved the existing client page, unchanged, to `app/experience-booking/ExperienceBookingClient.jsx`.
- Replaced `app/experience-booking/page.jsx` with a server route wrapper that renders the client component inside React Suspense.
- Configured `metadataBase` in `app/layout.js`, using `NEXT_PUBLIC_SITE_URL` with `https://crm.anairapos.in` as the production fallback.
- No booking API, payment, or database logic was changed.

Verification: focused static regression test passed. Full `npm run build` must be run in the user's project environment to confirm the production build.
