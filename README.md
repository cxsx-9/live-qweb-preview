# ⚡ Live QWeb PDF Preview (Internal Edition)

An internal development utility designed to help our Odoo Development Team build and test QWeb reports faster. It streamlines the standard workflow by providing a real-time, dual-screen editing and preview experience.

## 🖨️ Rendering Modes
This tool provides two rendering engines to suit your development phase:
* **📄 Standard PDF Mode (Default):** Renders the actual PDF document exactly as the end-user will see it. Ideal for final verification of page breaks, margins, and `wkhtmltopdf` specific styling.
* **🚀 Turbo Mode (HTML):** Bypasses the PDF generation engine to render pure HTML in milliseconds. Useful for rapid UI structural changes, CSS adjustments, and data binding tests without the waiting overhead.

## ✨ Key Features
* **🔍 Data Inspector:** Explore target record variables (e.g., `partner_id`, `amount_total`) directly within the editor interface. Reduces the need to switch to Debug mode or print variables to the log.
* **⏱️ Local XML Versioning & Visual Diff:** Automatically saves recent XML code snapshots in your browser's local storage. Includes a **built-in visual diff viewer** showing exact line additions/removals, allowing you to review changes safely before restoring.
* **🌍 Language Context:** Switch preview languages on the fly to test report layouts across different active system languages.
* **🛡️ Database Safe:** Uses SQL `SAVEPOINT` and `ROLLBACK` to ensure your database remains untouched during live rendering.
* **🎯 Smart Record Search:** Easily find and fetch real records for preview testing by typing directly in the editor panel.
* **⌨️ Quick Update Shortcuts:** Hit `Ctrl+S` / `Cmd+S` or click Odoo's native save button to trigger instant preview updates.

## 🚀 Quick Installation

Run this command in your terminal (inside your Odoo `custom_addons` directory) to download and extract the module instantly:

```bash
curl -L -o release.zip https://github.com/cxsx-9/live-qweb-preview/archive/refs/tags/v1.1.0.zip && unzip -q release.zip && rm -rf live_qweb_preview && mv live-qweb-preview-* live_qweb_preview && rm release.zip
```

> **Note:** Don't forget to restart your Odoo service and click **"Update Apps List"** before installing.

## 📖 How to Use

1. Go to **Settings > Technical > User Interface > Views**.
2. Search and open any QWeb Report view (e.g., `report_invoice_document`).
3. Click the **"⚡ Open Live Preview"** button at the top left of the form.
4. A new preview window will open. In your main editor window, the setup panel will appear.
5. Select a target record, choose your rendering mode, and start coding!