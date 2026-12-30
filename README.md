# Daily Work Report Dashboard

A daily work report you fill in right on the page. It prints, or exports as a PDF or PNG, in the
ICEIL report style. It needs no install and no server: open `index.html` in Chrome or Edge.

## Use

- **Type in the report.** Click any cell. <kbd>Enter</kbd> moves to the next row and adds a new
  row at the end. <kbd>Shift</kbd>+<kbd>Enter</kbd> starts a new line inside a cell.
- **Rows.** Hover over a row to move it up or down, or to delete it.
- **Columns.** Both tables use the same layout: Project Name, Task, ISPLAR / DPR No.,
  Assigned Person, Department / Team, Status, Remarks (Shapes is optional). Name columns suggest
  names you have used before. New rows start empty.
- **Dates.** Use ‹ › / Today / the date picker, or the sidebar calendar (a green dot marks days with
  a report). The **Reports** page lists every saved day, with search.
- **Carry forward pending.** Copies the pending items from your last earlier report into today's.
- **Copy ▾**
  - **Copy as image:** copies the report as a picture. Open the WhatsApp group (WhatsApp Desktop
    or web.whatsapp.com) and press Ctrl+V to post it.
  - **Copy as text:** a plain message for WhatsApp or email.
  - **Share…:** opens the Windows share window with the image (where available).
- **Download ▾**: **PDF** (A4 landscape), **Photo (JPG)** for WhatsApp, or **Photo (PNG)**, saved straight to
  your Downloads folder. **Print** opens the browser's print dialog.
- **⚙ Settings**
  - Your name and designation: printed as a "Prepared by" block on every PDF / photo
    (also editable from the name menu at the top right).
  - Logo: the ICEIL logo is built in. Upload your own, or choose "No logo (text only)".
  - Company name, title, tagline, footer, and the section titles
    (Completed / Pending / Remarks).
  - Columns: rename any column, and choose whether it shows in Completed, Pending or both.
  - Status options for each table: rename, recolour, add or remove.
  - Departments / Teams list: add or remove names; they appear as choices in the Department / Team cell.
  - Export or import a JSON backup.

## Data

Reports are saved automatically in the browser's `localStorage`. They stay on this computer and in
this browser only. Use **Export backup** to move them to another machine, or to keep a copy.

The font is Century Gothic, which comes with Windows and MS Office. On a PC without it, the
bundled Inter font is used instead.

Everything works offline. The PDF/photo tools (`html2canvas`, `jsPDF`) and the Inter font are in
`vendor/`. To use it on another computer, copy the whole folder (or the zip), open `index.html`, and
bring your reports over with **Export backup** → **Import backup**.

## Files

```
index.html      page layout
css/styles.css  screen + print styles
js/app.js       data, editing, export
js/logo.js      built-in ICEIL logo (embedded so exports work from a file)
assets/         ICEIL logo PNGs (dark text for white, white text for the sidebar)
vendor/         html2canvas 1.4.1, jsPDF 2.5.1 (MIT), Inter font (OFL), for offline use
```
