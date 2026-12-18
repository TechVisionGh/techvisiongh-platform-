# Performance report

Targets (75th percentile of real visits): LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.

## 1. Lab measurements (Lighthouse 12, simulated slow 4G and mid-range phone)

Local production build, 17 December 2026. Lab numbers predict but do not replace field data.

| Page | Performance | LCP | CLS | Total blocking time |
| --- | --- | --- | --- | --- |
| `/` | 94 | 2.2 s | 0 | 240 ms |
| `/projects/kasa-screen-reader` | 94 | 2.4 s | 0 | 180 ms |
| `/downloads/kasa-screen-reader` | 96 | 2.3 s | 0.003 | 140 ms |
| `/start-a-project` | 92 | 2.9 s | 0.001 | 160 ms |

The enquiry form's LCP (2.9 s in the lab) is over target; it is the largest page. To be confirmed
with field data after launch. Lighthouse SEO scored 69 only because staging blocks indexing by
design; every other SEO audit passed.

JavaScript shipped: 103 kB shared (gzipped) plus 0.2 to 3.6 kB per page. Pages render fully on the
server, so content and navigation work before or without JavaScript.

### Staging on Hostinger (same day, real network)

| Page | Performance | LCP | CLS | Total blocking time | Server response |
| --- | --- | --- | --- | --- | --- |
| `/` | 97 | 2.0 s | 0 | 160 ms | 160 ms |
| `/downloads/kasa-screen-reader` | 96 | 1.4 s | 0 | 230 ms | 140 ms |
| `/start-a-project` | 99 | 1.0 s | 0 | 140 ms | 140 ms |

All three meet the LCP and CLS targets in the lab, including the enquiry form.

## 2. What was done

- Server rendering for every page; no client-side data fetching for content.
- Self-hosted variable fonts (no third-party font requests); system font fallbacks.
- No third-party scripts, trackers or embeds on load (YouTube embeds use `loading="lazy"` and the
  no-cookie domain, only where a video is set).
- Images lazy-load below the fold; Next.js serves AVIF and WebP where images are optimised.
- Decorative animation is CSS-only, short, and disabled under reduced motion; it never blocks input.
- Analytics and vitals use `sendBeacon` after load.
- Modern browser targets to avoid shipping legacy polyfills.

## 3. Field monitoring

Real-user LCP, INP and CLS are collected (no personal data) and shown at the 75th percentile, with
pass or fail against each target, in Dashboard > Analytics. Review it two weeks after launch.

## 4. Next steps

1. Re-run Lighthouse on the production domain after the switch.
2. Turn on Hostinger's CDN for static assets when the production domain is connected.
3. If field LCP exceeds 2.5 s on the enquiry form, split the form's below-the-fold sections.

## Phase 2 (18 December 2026, staging)

| Page | Mobile | Desktop | LCP mobile | CLS |
|---|---|---|---|---|
| Home | 90 | 100 | 1.1 s | 0 |
| Kasa download | 87 | 100 | 1.2 s | 0 |
| Go Drops case study | 92 | 100 | 1.0 s | 0 |

The redesigned home page now carries real product screenshots (WebP, responsive sizes) and keeps LCP near 1 s. See `docs/phase2/PHASE2_REPORT.md`.
