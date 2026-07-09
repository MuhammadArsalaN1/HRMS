# 🚀 GitHub → cPanel Deployment: Quick Start

**TL;DR**: Set up 3 things, then every `git push` = automatic deploy to production.

---

## ⚡ 3-Minute Setup

### Step 1: SSH Key Setup (5 min on cPanel server)

```bash
# SSH to your cPanel server
ssh username@hrms.itcorpinc.com

# Generate SSH key
ssh-keygen -t rsa -b 4096 -f ~/.ssh/github_deploy -N ""

# Copy private key to clipboard (macOS/Linux)
cat ~/.ssh/github_deploy

# On Windows PowerShell:
type $env:USERPROFILE\.ssh\github_deploy
```

### Step 2: Add GitHub Secrets (3 min)

Go to: `https://github.com/yourusername/itcorp-hrms-web/settings/secrets/actions`

Add these 3 secrets (minimum):
```
CPANEL_HOST = hrms.itcorpinc.com
CPANEL_USER = yourusername
CPANEL_REMOTE_PATH = /home/yourusername/public_html/hrms.itcorpinc.com/
CPANEL_SSH_KEY = (paste the private key from Step 1)
```

Add Firebase secrets (get from Firebase Console):
```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

### Step 3: Deploy! (1 min)

```bash
git add .
git commit -m "Ready to deploy!"
git push origin main
```

Then watch: `https://github.com/yourusername/itcorp-hrms-web/actions`

---

## ✅ Success Indicators

- ✅ GitHub Actions workflow shows **green checkmark**
- ✅ Browser shows your app at **https://hrms.itcorpinc.com**
- ✅ You see changes immediately after pushing

---

## 📦 What Gets Deployed

```
dist/
├── index.html
├── assets/
│   ├── *.js
│   ├── *.css
│   └── *.woff2 (fonts)
└── favicon.svg
```

Everything is optimized and minified. Old code is replaced automatically.

---

## 🔄 Workflow in Action

```
┌─────────────────┐
│  You: git push  │
└────────┬────────┘
         │
         ↓
┌─────────────────────────────────┐
│  GitHub Actions (Ubuntu)        │
│  1. npm install                 │
│  2. npm run build               │
│  3. RSYNC → cPanel server       │
└────────┬────────────────────────┘
         │
         ↓
┌─────────────────────────────────┐
│  cPanel (Your Server)           │
│  Files deployed to:             │
│  ~/public_html/hrms.itcorpinc.../dist/
└────────┬────────────────────────┘
         │
         ↓
┌─────────────────────────────────┐
│  User visits:                   │
│  https://hrms.itcorpinc.com     │
│  ✅ Sees new app!               │
└─────────────────────────────────┘
```

---

## 🐛 Quick Fixes

**"Deployment failed: Permission denied"**
→ Check SSH key in GitHub Secrets (must include `-----BEGIN` and `-----END` lines)

**"Build failed: Firebase key not found"**
→ Add `VITE_FIREBASE_*` secrets to GitHub

**"Site shows old code"**
→ Clear browser cache (Ctrl+Shift+Delete) or Cloudflare cache

**"Can't SSH to server"**
→ Use: `ssh -v username@hrms.itcorpinc.com` to debug

---

## 📊 Files Created This Session

```
.github/workflows/deploy.yml          ← GitHub Actions workflow
scripts/deploy.sh                      ← Server deployment script
.env.example                           ← Environment variables template
GITHUB_DEPLOYMENT_SETUP.md             ← Full setup guide
DEPLOYMENT_QUICKSTART.md               ← This file
```

---

## 🎯 Next Pushes

Every time you:

```bash
git push origin main
```

Automatically:
1. ✅ Builds app (3-5 min)
2. ✅ Deploys to cPanel (1-2 min)
3. ✅ Site updates live in <10 minutes total

No manual deployments ever again! 🎉

---

## 📞 Support

If something breaks:

1. Check GitHub Actions logs: `https://github.com/yourusername/itcorp-hrms-web/actions`
2. SSH to server and check: `tail -50 ~/deploy.log`
3. Verify secrets are set: GitHub Settings → Secrets → Actions

---

**You're live!** Push your code and watch it deploy. 🚀
