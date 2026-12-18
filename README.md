# PCBForge

A web app for designing printed circuit boards in the browser. Place parts from a priced catalog, route traces on 2 or 4 copper layers, keep every save as a version, then sell the finished board to other users as a template.

## Preview

![PCBForge preview](media/pcbforge_preview.gif)

## How It Works

The editor draws the board in a top-down view with three.js. A part is picked from the catalog and placed with a click, the mouse wheel rotates it in 15° steps, and the Traces tool routes copper from pad to pad on the active layer. The bill of materials is built from the parts on the board, with a unit price for each one.

When a board is saved, the server checks it before storing it. The checks cover unknown parts, rotations off the 15° grid, traces on a layer the board does not have, vias that do not join two layers, and traces that lead to nothing. So a board sent straight to the API is held to the same rules as one drawn in the editor.

![The editor with the version history open](media/images/editor_versions.png)

*Every save can become a new version or overwrite the current one, and any older version can be opened again from the Versions panel. This board has two: the first layout, then the same layout with a bulk capacitor added.*

A template is private until its owner makes it public and sets a price, which can also be zero. The public page shows a preview image that the server blurs with SkiaSharp before saving, so the board cannot be copied from the picture. Payment runs through Stripe Embedded Checkout. Access is granted only after the server confirms the payment with Stripe, through Stripe's signed webhook or by looking up the checkout session itself, never because the browser says it went through. After buying, the buyer can open the board read-only in the editor, with its full version history and parts list.

![A public template page with its blurred preview](media/images/template_page.png)

*What a visitor sees before buying: the blurred preview, the board size, the layer count and the number of parts. A paid board is only sent to its owner and to the users who bought it.*

![The home page](media/images/home.png)

*The home page, with the newest public templates in a carousel below.*

## Key Features

* Browser-based PCB editor with a catalog of 148 parts, 2 or 4 copper layers, traces, vias and silkscreen text;
* Version history for every template: save as new, overwrite, delete or reopen any version;
* Bill of materials with unit prices and a total, built from the parts on the board;
* Server-side validation of every board before it is saved;
* Marketplace with free and paid templates, blurred previews and Stripe Embedded Checkout;
* Accounts with cookie authentication, CSRF protection, Cloudflare Turnstile on sign-up and rate limiting;
* Profile page with an avatar upload and the user's own and purchased templates;
* Admin panel for hiding or deleting templates.

## Tech Stack

* Backend: ASP.NET Core (.NET 10), Entity Framework Core, Serilog, SkiaSharp, BCrypt
* Frontend: React 19, Vite, React Router, three.js with React Three Fiber
* Database: PostgreSQL
* Payments and anti-bot: Stripe, Cloudflare Turnstile
* Tests: xUnit and Moq for the backend, Vitest for the frontend, run on GitHub Actions

## How To Run The Application

### Prerequisites

- .NET 10 SDK
- Node.js 22 or newer
- PostgreSQL

### Installation

1. Clone the repository
```bash
git clone https://github.com/RazvanSpataru05/PCBForge.git
cd PCBForge
```
2. Create the database. `Setup.sql` creates every table and fills in the part catalog, with no users or templates.
```bash
createdb -U postgres pcbforge
psql -U postgres -d pcbforge -f backend/Data/Scripts/Setup.sql
```
3. Store the connection string in User Secrets
```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Database=pcbforge;Username=postgres;Password=<your password>"
```
4. Install the frontend dependencies
```bash
cd frontend
npm ci
```

### Running the app

From the repository root:

```bash
dotnet run --launch-profile https
```

This starts the API and launches the Vite dev server with it. Open `https://localhost:7090` and register an account.

In development the server checks sign-up with Cloudflare's test Turnstile secret, which accepts any token. To make an account an admin:

```bash
psql -U postgres -d pcbforge -v email=you@example.com -f backend/Data/Scripts/MakeAdmin.sql
```

Buying a template needs Stripe test keys. Everything else works without them.

* `Stripe:SecretKey` and `Stripe:WebhookSecret`, set with `dotnet user-secrets set`;
* `VITE_STRIPE_PUBLISHABLE_KEY` in `frontend/.env.development`.

### Running the tests

```bash
dotnet test tests/PCBForge.Tests
cd frontend && npm test
```

## Project Background

This application was developed by [Spătaru Răzvan-Gabriel](https://github.com/RazvanSpataru05) as the final project for **Web Application Development (DAW)**, a 3rd year, 1st semester course at **Transilvania University of Brașov (UNITBV)**.
