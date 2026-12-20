# OUTIN Invoicing — setup guide (free, ~30 minutes, one time)

What you get:

- **A web app at your own link**, for example `https://outin-facade.github.io/outin-invoicing/`. It works on PC and Mac, and you can install it on your phone's home screen.
- **One shared OUTIN login** for Charbel, Najib and the accountant. All three can use it at the same time, and changes show up live on everyone's screen.
- **Email reminders.** Every weekday morning, a digest is sent from **info@outin-facade.com** listing invoices due within 5 days and all overdue invoices. On Mondays the email also carries a backup of all data.

Everything below runs on free plans: **Supabase** (database and login) and **GitHub** (hosting and the daily reminder job). You don't need a credit card.

---

## Folder contents

| Folder | What it is |
|---|---|
| `docs/` | The app itself. GitHub Pages serves this folder. |
| `supabase/setup.sql` | Creates the database table and its security rules. You run it once. |
| `reminders/` + `.github/workflows/` | The daily reminder email job. |

---

## Step 1 — Database and login (Supabase)

1. Go to **supabase.com** and sign up for free, for example with info@outin-facade.com.
2. Click **New project**:
   - Name it `outin-invoicing`.
   - Set a strong database password and save it somewhere safe.
   - Pick the region closest to you (for example *Canada Central*).
3. Open **SQL Editor → New query**, paste the whole contents of `supabase/setup.sql`, then click **Run**. It should finish with "Success". This also creates the private **files** storage, where uploaded quotations and emails are kept.
4. Go to **Authentication → Sign In / Providers** and turn **OFF** "Allow new users to sign up". Only the account you create in the next step will be able to log in.
5. Go to **Authentication → Users → Add user → Create new user**:
   - Email: the shared login, for example `invoicing@outin-facade.com`
   - Password: choose one and share it only with Najib and the accountant
   - Tick **Auto Confirm User**
6. Go to **Project Settings → API** (or **Data API** / **API Keys**) and copy three values:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon / public** key
   - **service_role / secret** key. **Keep this one private.** It is only used for the reminder job.

## Step 2 — Put the app online (GitHub Pages)

1. Go to **github.com** and sign up for free. A company account name like `outin-facade` makes a cleaner link.
2. Click **New repository**:
   - Name: `outin-invoicing`
   - Visibility: **Public**. Free Pages hosting requires this. Your *data* is not in the code: it stays in Supabase behind the login.
   - Click **Create**.
3. Click **uploading an existing file** and drag in **everything in this folder**, including the hidden `.github` folder. On a Mac, press Cmd+Shift+. in Finder to show hidden folders. Then click **Commit changes**.
   - If the `.github` folder will not upload: click **Add file → Create new file**, type `.github/workflows/payment-reminders.yml` as the name, and paste in that file's contents.
4. Open `docs/config.js` in GitHub and click the pencil icon. Paste in your **Project URL** and **anon key** between the quotes, then click **Commit**.
5. Go to **Settings → Pages**. Set Source to **Deploy from a branch**, Branch to **main**, and Folder to **/docs**, then click **Save**.
6. After 1–2 minutes your link appears at the top of that page, for example `https://outin-facade.github.io/outin-invoicing/`. Open it and sign in with the shared login.

## Step 3 — Reminder emails from info@outin-facade.com

In the GitHub repository, go to **Settings → Secrets and variables → Actions → New repository secret** and add each of these:

| Secret | Value |
|---|---|
| `SUPABASE_URL` | Project URL from Step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key from Step 1 |
| `SMTP_HOST` | your mail server (see the list below) |
| `SMTP_PORT` | `587` (or `465`) |
| `SMTP_USER` | `info@outin-facade.com` |
| `SMTP_PASS` | that mailbox's password or app password |
| `MAIL_FROM` | `OUTIN Invoicing <info@outin-facade.com>` |
| `NOTIFY_TO` | `charbel@…, najib@…` (comma-separated) |
| `APP_URL` | your app link from Step 2 |

SMTP settings depend on who hosts the outin-facade.com mailbox:

- **Microsoft 365 / Outlook:**
  - Host `smtp.office365.com`, port `587`.
  - In the Microsoft 365 admin, open the info@ mailbox → **Mail → Manage email apps** and tick **Authenticated SMTP**.
- **Google Workspace:**
  - Host `smtp.gmail.com`, port `587`.
  - SMTP_PASS must be an **App Password** (Google Account → Security → 2-Step Verification → App passwords).
- **cPanel / web host / Zoho Mail:** use the outgoing (SMTP) server shown in your host's email settings, for example `mail.outin-facade.com` or `smtp.zoho.com`.

**Test it:** go to **Actions → Payment reminders → Run workflow**. The test sends an email even when nothing is due. After that, it runs automatically every weekday at about 7 am Toronto time:

- It emails only when something is overdue or due within the warning window (set in app **Settings**, default 5 days).
- On Mondays it always sends a summary with the backup attached.

To change the time, edit the `cron` line in `.github/workflows/payment-reminders.yml`. It uses UTC time.

> On your phone, enable notifications for the mailbox that receives these emails. That gives you the pop-up alert without opening the platform.

## Step 4 — Install on phones

- **iPhone:** open the link in **Safari**, tap **Share → Add to Home Screen**.
- **Android:** open the link in **Chrome**, tap **⋮ → Install app** (or "Add to Home screen").
- **PC:** in Chrome or Edge, click the install icon in the address bar to get a desktop window.

## Step 5 — First use (in the app)

1. **Settings:** set the company name, address, tax number, **bank details**, logo, invoice number format (`OUT-{YYYY}-{###}`), next number, default payment terms, the month your fiscal year starts, and the reminder emails. Click **Save settings**.
2. **Clients:** add each client once, with billing address, attention line and accounts email.
3. **Projects → New project:** enter the client, currency, tax rate (HST, VAT…) and **lump-sum contract value**.
4. In the project, build the **payment breakdown**. Click the suggestion chips (Shop drawings – submission, Fabrication drawings…) and type each item's agreed %. A green check confirms the items total 100%.
5. **+ Change order:** enter the CO value. By default the CO is one item at 100%, or you can split it into several items.
6. **+ New invoice:** type the % of each item you are billing now, or tap **Rest** to bill everything that remains. Then click **Save & mark as sent**, which sets the sent date and due date and starts the countdown.
7. When money arrives, open the invoice and click **Record payment**. Partial payments are supported. The average days to get paid updates automatically.
8. Use **Print / PDF** on any invoice to save it as a PDF and email it to the client.

### Quotations

1. **Quotes → + New quotation:** enter the client, project and price, then attach the PDF, Word file or Outlook email (.msg / .eml) you sent. You can also paste the email text. Set a follow-up date (default 7 days).
2. **Log follow-up:** record each call or email with a short note and set the next follow-up date. Overdue follow-ups appear on the dashboard and in the daily email.
3. **+ New revision:** Rev 01, 02… becomes the current price. Earlier revisions stay on file, marked as superseded.
4. **Change status:** choose Under review, Awarded, Not awarded or Project on hold. When you mark a quotation **Awarded**, the app offers to create the project with the client, currency and price already filled in, so you can start invoicing right away.
5. The **Quotes** page shows how many quotations were sent in the last 3, 6 or 12 months, how many were awarded or not, the win rate, and the value in each currency.

---

## Good to know

- **Free-tier limits.** Supabase's free database (500 MB) holds decades of invoices. File storage is 1 GB free, with a maximum of 50 MB per file, which is roughly 500–2,000 quotation PDFs. Free projects pause after 7 days with no activity, but the weekday reminder job keeps yours active.
- **Backups.** Every Monday email carries a full backup of the data. Uploaded files are not in that backup; they stay in Supabase Storage, and you can download them there if needed. You can also use **Settings → Download backup** at any time, and **Restore from backup** if ever needed.
- **Changing the shared password:** Supabase → Authentication → Users → the user → Reset / update password.
- **Updating the app:** replace `docs/index.html` in GitHub. Your data is never touched.
- **Voiding an invoice** releases its amounts back to "left to invoice". Drafts count as committed, so the same item can't be billed twice.
