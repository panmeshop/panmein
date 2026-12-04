# Replace email support with Telegram channel CTA

Only the Support page changes. No other UI, logic, routes, or backend is touched.

## What to build

On `src/routes/_authenticated/dashboard.support.tsx`, replace the existing email-support card with a clean Telegram channel join card:

- Telegram logo in a soft brand-colored container.
- Heading: "Join our telegram"
- Short supporting line about updates/support.
- Prominent "Join" button linking to `https://t.me/panmeshop` (opens in new tab).
- Subtle "Official Channel" trust indicator.

The selected visual direction is **Brand Minimalist**: centered icon, rounded card, site green `#104e3d` button, no gradients on the card itself, clean hover/active states.

## What stays unchanged

- WhatsApp support card below it (same text, same layout).
- Page wrapper, padding, max-width, background, heading, and subheading.
- No new dependencies; the Telegram icon will be an inline SVG (Lucide does not ship a Telegram icon).

## Files to edit

- `src/routes/_authenticated/dashboard.support.tsx`
  - Remove the `Mail` import.
  - Replace the email card markup with the Telegram join card.

## Acceptance criteria

- Support page shows only the Telegram join card and the WhatsApp card.
- "Join" button is clearly clickable, links to `https://t.me/panmeshop`, and opens in a new tab securely (`rel="noopener noreferrer"`).
- Layout remains responsive on mobile and desktop.
- No changes to any other file.
