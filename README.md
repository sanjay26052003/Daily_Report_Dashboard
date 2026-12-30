# Daily Work Report Dashboard

A daily work report you fill in right on the page. It prints, or exports as a PDF or PNG, in the
ICEIL report style. It needs no install and no server: open `index.html` in Chrome or Edge.

## Use

- **Type in the report.** Click any cell. <kbd>Enter</kbd> moves to the next row and adds a new
  row at the end. <kbd>Shift</kbd>+<kbd>Enter</kbd> starts a new line inside a cell.
- **Rows.** Hover over a row to move it up or down, or to delete it.
- **Columns.** Task Description, ISPLAR / DPR No., Assigned Person, Staff Name,
  Department / Team, Status, Remarks. Name columns suggest names you have used before.
- **Dates.** Use ‹ › / Today / the date picker, or the sidebar calendar (a green dot marks days with
  a report). The **Reports** page lists every saved day, with search.
- **Carry forward pending.** Copies the pending items from your last earlier report into today's.
- **Copy text.** Copies the report as plain text you can paste into WhatsApp or email.
- **Download ▾**: **PDF** (A4 landscape), **Photo (JPG)** for WhatsApp, or **Photo (PNG)**, saved straight to
  your Downloads folder. **Print** opens the browser's print dialog.
- **⚙ Settings**
  - Company name, title, tagline, footer, logo, "Prepared by".
  - Departments / Teams list: add or remove names; they appear as choices in the Department / Team cell.
  - Show or hide any column (including Shapes) for each table.
  - Export or import a JSON backup.

## Data

Reports are saved automatically in the browser's `localStorage`. They stay on this computer and in
this browser only. Use **Export backup** to move them to another machine, or to keep a copy.

The PDF and photo downloads load `html2canvas` and `jsPDF` from a CDN, so they need internet. Print works offline.

## Files

```
index.html      page layout
css/styles.css  screen + print styles
js/app.js       data, editing, export
```
