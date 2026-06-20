# QR Studio

A premium, fully offline QR Code Generator built with HTML, CSS, and vanilla JavaScript.  
**Author:** Abhishek Mondal  
**Email:** abhishekmondal556@gmail.com  
**Built for:** [Digital Heroes Co.](https://digitalheroesco.com)

---

## Features

| Feature | Detail |
|---|---|
| Input types | URL · Plain Text · Email Address · Phone Number |
| Real-time preview | Debounced generation as you type (480 ms) |
| Size options | Small (180 px) · Medium (256 px) · Large (360 px) |
| Download | Exports as PNG via canvas / img fallback |
| Copy input | One-click clipboard copy |
| Clear | Resets input and preview instantly |
| Input validation | Type-specific, inline error messages |
| Loading state | Spinner on generate button |
| Toast notifications | Slide-up feedback for all key actions |
| Dark / Light theme | Toggle + persisted in `localStorage` |
| Generation timestamp | Shown in the preview info row |
| Size display | Shows pixel dimensions and label after generation |
| Keyboard navigation | Arrow keys on type tabs, Enter to generate |
| Accessible | ARIA labels, live regions, focus management |

---

## Tech Stack

- **HTML5** — semantic, accessible markup
- **CSS3** — custom properties design system, no frameworks
- **JavaScript (ES2020)** — vanilla, no build step
- **[QRCode.js](https://github.com/davidshimjs/qrcodejs)** — QR generation via CDN

---

## File Structure

```
qr/
├── index.html   # App shell — semantic structure, CDN link
├── style.css    # Design system — variables, layout, components
├── script.js    # All logic — state, validation, generation, UX
└── README.md    # This file
```

---

## Running Locally

Just open `index.html` in any modern browser — no server or build step needed.

```bash
# Option A: open directly
start index.html   # Windows
open index.html    # macOS

# Option B: use VS Code Live Server
# Right-click index.html → Open with Live Server
```

---

## Deploying to Vercel

1. Push the project to a GitHub repository.
2. Import the repository on [vercel.com](https://vercel.com).
3. Select **Other** as the framework (static site).
4. Deploy — Vercel serves `index.html` automatically.

No environment variables, no build commands, no paid plan required.

---

## Design Decisions

- **Warm editorial palette** — parchment background (`#EDE7DF`), terracotta accent (`#B05A30`) — avoids the overused blue/purple SaaS gradient trend.
- **Playfair Display + DM Sans** — editorial serif for headings gives personality; clean geometric sans for UI.
- **Asymmetric grid** — 5:7 column split; preview panel is slightly dominant to emphasise output.
- **Subtle dot texture** — 20 px repeating radial gradient adds depth without visual noise.
- **No glassmorphism** — elevated surfaces use warm whites with box-shadows, not blurs.

---

## Browser Support

Works in all evergreen browsers (Chrome 90+, Firefox 90+, Edge 90+, Safari 14+).  
No polyfills required.

---

## License

MIT — free to use, modify, and deploy.
