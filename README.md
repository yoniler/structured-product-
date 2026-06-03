# Goldman Sachs Phoenix Autocallable Tracker

A mobile-first live web dashboard for the Goldman Sachs Bank Europe SE Phoenix Autocallable Note, ISIN `XS3361153458`.

## What it does

- Shows live prices for APP, CRM, DASH, RDDT, and SPOT.
- Uses a Vercel serverless backend proxy at `/api/prices` to avoid browser CORS problems.
- Calculates coupon barrier status, principal status, next autocall trigger status, period changes, USD/ILS value, and coupon schedule.
- Hardcodes the note terms from the project brief.

## Live data source

The serverless function fetches market data from the Yahoo Finance chart endpoint server-side:

- Stocks: `APP`, `CRM`, `DASH`, `RDDT`, `SPOT`
- FX: `ILS=X`

No AI model is used for prices.

## Deploy on Vercel

1. Create a new GitHub repository.
2. Upload all files in this folder.
3. Go to Vercel and import the repository.
4. Deploy with default settings.
5. Your dashboard will be available at the Vercel URL.

## Run locally

```bash
npm install
npx vercel dev
```

Then open the local URL shown by Vercel.

## Files

- `index.html` — dashboard markup
- `styles.css` — dark/gold responsive design
- `app.js` — frontend calculations and rendering
- `api/prices.js` — serverless proxy fetching live prices
- `vercel.json` — Vercel function config
- `package.json` — project metadata

## Note

This dashboard is informational only and is not financial advice. The coupon-history calculation uses available daily chart closes on or before observation dates. Always confirm official observation close levels with the product issuer or broker statement.
