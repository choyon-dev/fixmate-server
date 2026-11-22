# FixMate — Backend API Server

High-performance RESTful API server for the FixMate repair marketplace, powered by Express.js and MongoDB Atlas.

* **Live API URL**: `https://fixmate-server-rv88.onrender.com/api`
* **Health Check**: `https://fixmate-server-rv88.onrender.com/api/health`
* **Live Frontend**: `https://fixmatelive.netlify.app`

### Test Accounts
* **Admin**: `admin@fixmate.io` / `Admin@123456`
* **Technician**: `tech.rahim@fixmate.io` / `Tech@123456`
* **Customer**: `customer@fixmate.io` / `Cust@123456`

---

## 1. API Endpoints Specification

### Authentication (`/api/auth`)
* `POST /api/auth/register`: Create user account (`customer` or `technician`).
* `POST /api/auth/login`: Authenticate and receive JWT bearer token.
* `GET /api/auth/me`: Retrieve currently authenticated user profile.
* `PATCH /api/auth/profile`: Update user profile (name, phone, area, bio, image).

### Public Services Catalog (`/api/services`)
* `GET /api/services`: Paginated service catalog with multi-filter queries (`category`, `search`, `serviceMode`, `minPrice`, `maxPrice`, `sort`).
* `GET /api/services/:id`: Detailed service view including technician bio, rating, and customer reviews.
* `GET /api/services/categories`: Public list of standardized appliance categories.
* `GET /api/services/stats/public`: Aggregated platform counts for homepage metrics.

### Technician Services Management (`/api/services`)
* `POST /api/services`: Create new repair service listing (sets `approvalStatus: pending`).
* `GET /api/services/my`: Retrieve services authored by authenticated technician.
* `PATCH /api/services/:id`: Edit service details (resets `approvalStatus: pending`).
* `PATCH /api/services/:id/availability`: Instant toggle for service availability.
* `DELETE /api/services/:id`: Remove service listing.

### Repair Bookings Lifecycle (`/api/bookings`)
* `POST /api/bookings`: Create repair booking request.
* `GET /api/bookings/my`: Retrieve customer repair bookings.
* `GET /api/bookings/assigned`: Retrieve bookings assigned to authenticated technician.
* `PATCH /api/bookings/:id/status`: Transition booking status (`accepted`, `in_progress`, `completed`, `cancelled`).
* `POST /api/bookings/:id/review`: Submit customer rating and feedback review.
* `GET /api/bookings/:id/invoice`: Stream custom tax invoice in PDF format.

### Payments & Checkout (`/api/payments`)
* `POST /api/payments/create-checkout-session`: Generate Stripe checkout session for completed repair.
* `GET /api/payments/verify`: Confirm checkout session completion and record payment.
* `GET /api/payments/my`: Retrieve customer payment transaction receipts.

### Admin Governance (`/api/admin`)
* `GET /api/admin/stats`: Global overview statistics (revenue, users, pending services, bookings).
* `GET /api/admin/users`: Searchable and paginated directory of platform members.
* `PATCH /api/admin/users/:id/role`: Change platform user role (with self-demotion protection).
* `GET /api/admin/services`: Service moderation queue with status filters.
* `PATCH /api/admin/services/:id/approval`: Approve or reject service listings.
* `GET /api/admin/bookings`: Platform-wide repair bookings audit.
* `GET /api/admin/payments`: Financial transactions and revenue ledger.

---

## 2. Key Dependencies & NPM Packages

* `express`: Web server framework.
* `mongoose`: MongoDB object modeling.
* `jsonwebtoken`: Token-based stateless authentication.
* `bcryptjs`: Password hashing and cryptographic validation.
* `stripe`: Payment processing and webhook verification.
* `pdfkit`: Dynamic server-side PDF invoice generation.
* `cors`: Cross-origin resource sharing middleware.
* `dotenv`: Environment variable loader.

---

## 3. Running Locally

```bash
npm install
npm run seed          # Wipes and reseeds every collection
npm run seed:catalog  # Adds the extra services, technician and reviewed jobs
npm start             # Starts server on port 5000
npm test              # Runs the integration suites against MONGODB_URI
```

`npm run seed` and `npm test` write to whatever database `MONGODB_URI` points at. Locally, always use a separate database name (for example `fixmate_dev`), never the production one.

## 4. Environment Variables

| Variable | Purpose |
| :--- | :--- |
| `MONGODB_URI` | MongoDB connection string. Use a separate database for local work. |
| `JWT_SECRET` | Signs the session token kept in the HttpOnly `token` cookie. |
| `CLIENT_URL` | The site origin, used for CORS and Stripe return links. |
| `STRIPE_SECRET_KEY` | Required. Checkout returns an error when it is missing. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the Stripe webhook pointed at `/api/payments/webhook`. Unsigned webhook calls are rejected, and the webhook answers 503 when this is not set. |
| `NODE_ENV` | `production` makes the session cookie `Secure`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional. When set, every in-app notification (new request, status changes, payment, review, report outcome) is also sent by email. Without them, notifications stay in the dashboard bell. |

Rules enforced by the API: roles are read from the database on every request, bookings must fall on one of the technician's working days, categories are managed by admins and can be hidden but not deleted while services use them, a technician can bill at most three times the starting price, new services wait for admin approval, and service images must be public `https` links (a category photo is used when none is given).
