# FoundrMatch — Deployment Guide

## 🚀 Deploy to Netlify (5 minutes)

### Step 1: Prerequisites
- GitHub account
- Netlify account (free at netlify.com)

### Step 2: Push to GitHub
```bash
cd foundrmatch
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/YOUR_USERNAME/foundrmatch.git
git push -u origin main
```

### Step 3: Deploy on Netlify
1. Go to **app.netlify.com**
2. Click **"Add new site" → "Import an existing project"**
3. Connect your GitHub repo
4. Build settings (leave defaults, they're already in `netlify.toml`):
   - Build command: (empty)
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
5. Click **"Deploy site"**

### Step 4: Enable Netlify Blobs (Database)
1. In Netlify dashboard → your site → **Settings → Environment variables**
2. Add these variables:
   ```
   ADMIN_KEY = your-secret-admin-password-here
   ```
3. Netlify Blobs is automatically enabled when you use `@netlify/blobs` — no extra setup!

### Step 5: Install Dependencies (for local dev only)
```bash
npm install
npm run dev   # starts local dev server with functions
```

---

## 🔐 Admin Panel
- URL: `https://yoursite.netlify.app/admin/`
- Password: whatever you set as `ADMIN_KEY` in environment variables
- Default fallback key (change this!): `foundrmatch-admin-2024`

**Admin features:**
- View all profiles with stats
- Filter by status (pending / matched / introduced)
- Search by name, email, skills
- Update profile status + add notes
- Mark matched pairs
- Export CSV of profiles or waitlist
- View waitlist emails

---

## 📁 Project Structure
```
foundrmatch/
├── public/
│   ├── index.html          ← main landing page
│   └── admin/
│       └── index.html      ← admin panel
├── netlify/
│   └── functions/
│       ├── submit-profile.js   ← POST /api/submit-profile
│       ├── join-waitlist.js    ← POST /api/join-waitlist
│       └── admin-profiles.js  ← GET/PUT/DELETE /api/admin-profiles
├── netlify.toml            ← netlify config + redirects
└── package.json
```

---

## 🔧 Customization

### Change admin password
Set `ADMIN_KEY` environment variable in Netlify dashboard.

### Custom domain
In Netlify: **Domain management → Add custom domain**

### Email notifications (optional upgrade)
Add Resend or SendGrid integration to the serverless functions to email yourself when a new profile is submitted.

---

## 🗄️ Database
Data is stored in **Netlify Blobs** — Netlify's built-in key-value store.
- `profiles` store: all founder profiles
- `waitlist` store: waitlist emails
- No external database needed
- Data persists across deploys

---

## ✅ Go-live checklist
- [ ] Set strong `ADMIN_KEY` environment variable
- [ ] Deploy and test profile submission
- [ ] Test admin panel login
- [ ] Test waitlist signup
- [ ] Add custom domain (optional)
- [ ] Share the link!
