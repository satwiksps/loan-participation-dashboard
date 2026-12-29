# Loan participation reconciliation

<p align="center">
  <a href="https://loan-participations-demo-hwdbgbdfabbrhmc2.westus3-01.azurewebsites.net/"><img src="docs/live.gif" width="12" height="12" alt=""> <strong>Open the live dashboard</strong></a>
</p>

Review loan balances, edit ultimate lender allocations and reconcile the filtered totals in one grid. The four sample records start with **$135,000.00** in participation against **$315,000.00** in facilities.

The demo runs on Azure App Service Free F1 and can take a few seconds to wake up. Edits are shared, so use sample data only.

![Loan participation dashboard showing the four sample records](docs/dashboard.png)

## Run locally

Use Node.js 24 or newer and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Express serves the API and the React client on the same port. For a production build, stop the development server, run `npm run build`, then `npm start`.

On first launch the server creates `data/participations.json` from [the sample records](data/seed.json). Edits survive restarts. To start over, stop the server and move the working file aside. Set `DATA_FILE` to use a separate file or `PORT` to change the port.

## Try a reconciliation

Start with a fresh local copy for the figures below.

1. Select **Bank North**. Atlas and Cedar total **$100,000.00**.
2. Double-click Atlas's participation amount, enter `42500.50` and press Enter. The filtered total becomes **$102,500.50** and the Atlas balance becomes **$57,499.50**. Esc cancels an edit.
3. Clear **Fund Red**. Atlas stays in the grid. Its percentage and ultimate lender amount become dashes. The filtered participation stays at **$102,500.50** while the ultimate lender total drops to **$30,000.00**. Refresh to check the saved values.
4. Try entering `100001` for Atlas. The facility limit is $100,000, so the previous amount and totals stay in place.

Click a header to sort. Search, lender selection and column filters work together. The summary, pinned row and CSV use the matching records. The CSV omits the total row. On touch screens, tap a marked cell to edit and use the column selector to jump across the grid.

## Data and API

| Request                         | Response                                          |
| ------------------------------- | ------------------------------------------------- |
| `GET /api/participations`       | All rows with calculated balances and allocations |
| `PATCH /api/participations/:id` | The saved row with recalculated values            |

Send a JSON object containing any combination of the three editable fields. For example, a PATCH to `/api/participations/P-102` with this body allocates $5,000 to Fund Green.

```json
{
  "participationAmount": 25000,
  "ultimateLender": "Fund Green",
  "allocationPercentage": 20
}
```

Invalid edits return HTTP 400 with an `error` message. Unknown IDs return 404. A failed file write returns 500 and leaves the last saved snapshot intact.

- **Remaining balance** equals facility limit minus participation. Participation must be between zero and the facility limit, inclusive.
- **Ultimate lender amount** equals participation times allocation percentage divided by 100. Percentages range from 0 to 100 inclusive.
- **Blank lenders** use `null` for the name, percentage and calculated amount. Clearing a lender discards the percentage. A newly named lender starts at 0% unless the request supplies a percentage. Renaming an existing lender preserves its allocation.
- **Money** is displayed in USD. Amounts accept up to two decimal places. Decimal arithmetic rounds each allocation half up to cents before summing, so totals match the displayed rows.

## Design and limits

[Shared TypeScript functions](shared) calculate values and validate edits. AG Grid requests an edit and React previews the result. Express validates the change against the latest saved record. The grid accepts the server response or restores that row on failure. Other rows remain editable during a save.

[The store](server/store.ts) serializes updates, flushes a temporary file beside the working file and renames it into place before publishing the new snapshot. Only source fields are stored. Each write replaces the whole file, which suits this small dataset.

Run one server per file. Concurrent edits to the same field follow save order. Other browser tabs can refresh to pick up changes. Local runs listen on loopback. On Azure App Service for Linux, the server listens on the assigned port and stores edits in `/home/data/participations.json`, outside the deployment folder. The public demo has no login.

## Checks

```sh
npm run format:check
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:e2e
```

The build includes strict TypeScript checks. Node tests exercise calculations, validation, HTTP responses and file persistence. Playwright runs against the built client with a temporary server and data file per test. [GitHub Actions](.github/workflows/ci.yml) runs these checks on pushes and pull requests.
