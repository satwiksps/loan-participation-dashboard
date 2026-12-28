# Loan participation reconciliation

A single-page dashboard for reviewing loan balances and editing lender allocations.

- React and AG Grid present the records and total the filtered rows.
- Express validates each change against the stored record. Only the participation amount, ultimate lender and allocation percentage can change.
- One Node process owns a local JSON file. Balances are derived from the saved inputs so they cannot drift out of sync.
