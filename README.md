# TeamDesk HR

A simple HR system for small offices, with two roles: **admin** and **employee**.

> **Status: work in progress.** The income tax calculation has open points that still need to be resolved, so don't rely on tax or payslip figures yet.

## What it does

### Employees

- **Dashboard**: announcements, a calendar of holidays, weekly off days and their own leave (pending, approved, rejected), who is out today, and check in/out with a late-entry and early-out bar (red when late or early, green when fine).
- **Leave**: balance per leave type, history, and an apply popup.
- **Payslip**: current salary breakdown, monthly payslips (view and PDF), and challan copies uploaded by admin.
- **Attendance**: manual and device entries.
- **Profile** and **Job**: personal details, joining date, salary breakdown, increments, promotions, devices and facilities.
- **Employees**: a searchable list.

### Admins

- **HR dashboard**: a company calendar showing who is on leave, daily lunch counts, holidays, reminders and birthdays, with a popup per day to approve leave, mark holidays and add reminders.
- **Employees**: add and edit people with their salary breakdown, increments, promotions, assets and manual attendance.
- **Leave types**: fully dynamic. Set a yearly total (or unlimited), paid or unpaid, caps per month, quarter or half-year, medical documents after N days, overflow to unpaid, Team Lead clearance, and pro-rating for people who join mid-year.
- **Payslips and tax**: publish monthly payslips, upload challans, set income tax rules per fiscal year, and manage each employee's rebate figures, advance tax and manual tax.
- **Facilities**: add any office facility as a tab. Lunch is counted daily from who is working; shared subscriptions (such as one seat for two people) are counted monthly, with pastel-coloured locked pairs.
- **Holidays and weekend**, **announcements**.

## Stack

Laravel 13, Inertia, React (TypeScript), Tailwind and shadcn/ui, Pest tests, PDF payslips with `barryvdh/laravel-dompdf`. Uses SQLite out of the box; MySQL should work by changing the `DB_*` settings.

## Getting started

Requirements: PHP 8.3+, Composer, Node and npm.

```bash
git clone <your-repo-url> teamdesk-hr
cd teamdesk-hr

composer install
npm install

cp .env.example .env
php artisan key:generate
touch database/database.sqlite   # skip if you use MySQL
php artisan migrate --seed

composer run dev
```

Open http://localhost:8000.

Demo accounts (created by the seeder, local environment only; password `password`):

| Role     | Email                  |
| -------- | ---------------------- |
| Admin    | `admin@example.com`    |
| Employee | `employee@example.com` |

**Change these before using the app for real.** Registration is disabled: admins create accounts.

## Configuration

Set in `.env`:

| Key                     | Default      | Meaning                                                                                                 |
| ----------------------- | ------------ | ------------------------------------------------------------------------------------------------------- |
| `APP_TIMEZONE`          | `Asia/Dhaka` | Timezone for attendance and dates                                                                       |
| `HR_WEEKEND_DAYS`       | `5,6`        | Fallback weekly off days (1 = Mon … 7 = Sun). Admins change this in the app under _Holidays & Weekend_. |
| `HR_LATE_GRACE_MINUTES` | `10`         | Minutes after shift start before a check-in counts as late                                              |
| `HR_DEVICE_KEY`         | `change-me`  | Shared secret for attendance devices                                                                    |

### Attendance devices

Devices can push punches to `POST /api/device/attendance` with the header `X-Device-Key: <HR_DEVICE_KEY>` and a JSON body:

```json
{ "employee_code": "EMP002", "timestamp": "2026-10-26 09:05:00", "type": "in" }
```

`type` is `in` or `out`.

## Development

```bash
php artisan test        # backend tests
npx tsc --noEmit        # type check
npm run build           # production assets
vendor/bin/pint         # PHP code style
```

## License

No license has been chosen yet. Add one before sharing the code publicly.
