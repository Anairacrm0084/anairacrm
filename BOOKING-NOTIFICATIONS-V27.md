ANAIRA V27 — Booking notification completion notes

Existing guest booking checkout and OTP endpoints are preserved. Booking OTP continues to use
the existing RESEND_API_KEY and RESEND_FROM variables; no new OTP form, Resend account or API key
is introduced.

Booking emails reuse the same RESEND_API_KEY and RESEND_FROM values. Booking email recipients are
the tenant admin/manager profile email addresses captured by the database booking trigger.

Email retry worker:
- Endpoint: POST /api/notifications/booking-worker
- Authorization: Bearer CRON_SECRET
- Configure the same CRON_SECRET value in Vercel and GitHub repository Actions secrets.
- GitHub Actions workflow runs every five minutes and can also be run manually.
- Retry backoff is exponential, with the database queue's max_attempts limit.
- Existing booking/OTP flow does not call this worker for verification.

In-app notification sound/browser-alert preferences are persisted per signed-in user in that
browser profile. Sound/browser alerts require the user to enable them once from the notification
panel. Browser notification permission remains controlled by the browser.

The hotel homepage promo banner and destination card overlays now retain destination title and
optional subtitle only; the ANAIRA branding kicker and Explore hotels/camps CTA overlay are removed.
