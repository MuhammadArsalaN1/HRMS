# GitHub Actions → cPanel Deployment Guide

**Goal**: Automatically build and deploy to `hrms.itcorpinc.com` whenever you push to GitHub

---

## 📋 Prerequisites

- ✅ GitHub repository (git push/pull working)
- ✅ cPanel hosting account
- ✅ SSH access to cPanel server
- ✅ Node.js installed on cPanel server
- ✅ Git installed on cPanel server
- ✅ Domain pointed to public_html folder

---

## Step 1: Prepare Your cPanel Server

### 1.1 SSH into Your cPanel Server

```bash
ssh username@hrms.itcorpinc.com
# or
ssh username@yourdomain.com
```

### 1.2 Create Deployment Directory

```bash
# Navigate to public_html
cd ~/public_html

# Create HRMS folder if it doesn't exist
mkdir -p hrms.itcorpinc.com
cd hrms.itcorpinc.com

# Initialize or clone your repo
git clone https://github.com/yourusername/itcorp-hrms-web.git .
# OR if already cloned:
git init
git remote add origin https://github.com/yourusername/itcorp-hrms-web.git
```

### 1.3 Install Node.js Dependencies

```bash
npm install
npm run build
```

### 1.4 Generate SSH Key for GitHub Actions

On your cPanel server, generate an SSH key:

```bash
ssh-keygen -t rsa -b 4096 -f ~/.ssh/github_deploy -N ""
# Leave passphrase empty (just press Enter twice)
```

### 1.5 Add Public Key to Server's Authorized Keys

```bash
cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### 1.6 Get Private Key for GitHub

```bash
cat ~/.ssh/github_deploy
# Copy the entire output (including -----BEGIN RSA PRIVATE KEY----- and -----END RSA PRIVATE KEY-----)
```

---

## Step 2: Set Up GitHub Secrets

### 2.1 Navigate to GitHub Repository Settings

1. Go to: `https://github.com/yourusername/itcorp-hrms-web`
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**

### 2.2 Add the Following Secrets

| Secret Name | Value | Instructions |
|---|---|---|
| `CPANEL_HOST` | `hrms.itcorpinc.com` | Your domain or IP |
| `CPANEL_USER` | `yourusername` | cPanel SSH username |
| `CPANEL_REMOTE_PATH` | `/home/yourusername/public_html/hrms.itcorpinc.com/` | Full path to deployment folder |
| `CPANEL_SSH_KEY` | (see Step 1.6) | Private SSH key (multiline) |
| `VITE_FIREBASE_API_KEY` | Your Firebase API Key | From Firebase Console |
| `VITE_FIREBASE_AUTH_DOMAIN` | Your Firebase Auth Domain | From Firebase Console |
| `VITE_FIREBASE_PROJECT_ID` | Your Firebase Project ID | From Firebase Console |
| `VITE_FIREBASE_STORAGE_BUCKET` | Your Firebase Storage Bucket | From Firebase Console |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Your Firebase Messaging Sender ID | From Firebase Console |
| `VITE_FIREBASE_APP_ID` | Your Firebase App ID | From Firebase Console |
| `VITE_JIRA_API_URL` | (Optional) Your Jira URL | Leave blank if not using Jira |
| `VITE_JIRA_EMAIL` | (Optional) Your Jira Email | Leave blank if not using Jira |

**⚠️ IMPORTANT**: Keep all secrets private. Never commit them to your repo.

---

## Step 3: Push Your Code

### 3.1 Ensure GitHub Workflow File Exists

The file `.github/workflows/deploy.yml` should already be in your repo from this session.

### 3.2 Make a Test Commit

```bash
cd C:\Users\arsal\OneDrive\Desktop\itcorp-hrms-web

# Make a small change
echo "# Deployment test" >> README.md

# Stage and commit
git add README.md
git commit -m "Test: Trigger GitHub Actions deployment"

# Push to GitHub
git push origin main
# or
git push origin master
```

### 3.3 Monitor the Deployment

1. Go to: `https://github.com/yourusername/itcorp-hrms-web/actions`
2. Watch the workflow run:
   - 🔨 **Build** step (installs dependencies, runs type-check, builds app)
   - 🚀 **Deploy** step (sends files to cPanel via RSYNC)
3. Once complete, visit `https://hrms.itcorpinc.com` to see your app live!

---

## Step 4: Configure cPanel Specifics

### 4.1 Update Node.js Version (if needed)

On your cPanel server, check your Node version:

```bash
node --version
```

If you need Node 18+, install via cPanel:
1. **WHM/cPanel Control Panel** → **EasyApache (Apache Update)**
2. Select Node.js version 18+
3. Rebuild Apache

### 4.2 Set Up SSL Certificate (HTTPS)

In cPanel:
1. Go to **AutoSSL** or **Let's Encrypt for cPanel**
2. Select your domain `hrms.itcorpinc.com`
3. Click **Issue**
4. Verify HTTPS works: `https://hrms.itcorpinc.com`

### 4.3 Point Subdomain to Correct Directory (if needed)

In cPanel:
1. Go to **Addon Domains** or **Parked Domains**
2. Add `hrms.itcorpinc.com` pointing to `public_html/hrms.itcorpinc.com`

---

## Step 5: Set Up Error Monitoring (Optional)

### Add Sentry for Error Tracking

1. Sign up at [sentry.io](https://sentry.io)
2. Create a new project (React)
3. Add Sentry to your app:

```bash
npm install @sentry/react @sentry/tracing
```

4. Update your `.env` with Sentry DSN:

```
VITE_SENTRY_DSN=https://your@sentry.io/12345
```

5. Add to GitHub secrets: `VITE_SENTRY_DSN`

---

## 🔄 Workflow Automation Details

### When Does Deployment Happen?

✅ **Deployment triggers on**:
- `git push` to `main` branch
- `git push` to `master` branch

❌ **Deployment does NOT trigger on**:
- Pull requests (only runs tests)
- Pushes to other branches

### What Happens During Deployment?

```
1. GitHub Actions Runner starts (Ubuntu Linux)
   ↓
2. Clone your repo
   ↓
3. Install Node.js v18
   ↓
4. Run: npm install
   ↓
5. Run: npm run type-check (verify TypeScript)
   ↓
6. Run: npm run lint (check code style)
   ↓
7. Run: npm run build (create dist/ folder)
   ↓
8. RSYNC dist/ → cPanel server (/home/user/public_html/hrms.itcorpinc.com/)
   ↓
9. Deployment complete! 🎉
```

---

## 🐛 Troubleshooting

### Deployment Fails: "Permission denied (publickey)"

**Solution**:
1. Check SSH key in GitHub Secrets
2. Verify cPanel SSH user and host are correct
3. Test SSH manually:
   ```bash
   ssh -i ~/.ssh/github_deploy username@hrms.itcorpinc.com ls
   ```

### Build Fails: "Firebase API Key not found"

**Solution**:
1. Go to GitHub → Settings → Secrets → Actions
2. Verify all `VITE_FIREBASE_*` secrets are set
3. Check they match your `.env.example`

### Deploy Succeeds but Site Still Shows Old Code

**Solution**:
1. Clear browser cache (Ctrl+Shift+Del)
2. Clear cPanel cache if using Cloudflare:
   - Cloudflare Dashboard → Purge Cache → Purge Everything
3. SSH into server and verify files updated:
   ```bash
   ls -la ~/public_html/hrms.itcorpinc.com/dist/
   ```

### "RSYNC: command not found" on server

**Solution**:
1. SSH into server
2. Install rsync:
   ```bash
   apt-get install rsync  # Debian/Ubuntu
   yum install rsync      # CentOS/RHEL
   ```
3. Or contact cPanel support to install it

---

## 📊 Monitoring Deployments

### View GitHub Actions History

1. Go to: `https://github.com/yourusername/itcorp-hrms-web/actions`
2. Click on any workflow run to see:
   - ✅ Successful deploys (green checkmark)
   - ❌ Failed deploys (red X)
   - Detailed logs for each step

### View cPanel Logs

SSH into your server:

```bash
# View recent deployments
tail -50 ~/deploy.log

# View Node.js errors
tail -50 ~/public_html/hrms.itcorpinc.com/error.log

# View npm errors
tail -50 ~/public_html/hrms.itcorpinc.com/npm-error.log
```

---

## 🔐 Security Best Practices

- ✅ Never commit `.env` or secrets to GitHub
- ✅ Use GitHub Secrets for all sensitive data
- ✅ Rotate SSH keys every 6 months
- ✅ Use HTTPS only (no HTTP)
- ✅ Enable GitHub branch protection:
  - Settings → Branches → Add rule → Require status checks before merging
- ✅ Keep dependencies updated:
  ```bash
  npm audit fix
  npm outdated
  ```

---

## 📝 Quick Reference

### Push to Deploy (Most Common)

```bash
# On your local machine
git add .
git commit -m "Feature: Add new task management"
git push origin main
# → Automatically builds and deploys to cPanel! 🚀
```

### Manual Deployment (If Needed)

SSH to server and run:

```bash
cd ~/public_html/hrms.itcorpinc.com
bash scripts/deploy.sh
```

### Check Deployment Status

1. GitHub: `github.com/yourusername/itcorp-hrms-web/actions`
2. Browser: `https://hrms.itcorpinc.com`
3. Server: `ssh username@hrms.itcorpinc.com && tail ~/deploy.log`

---

## ✅ Final Checklist

- [ ] SSH key generated and added to GitHub Secrets
- [ ] All Firebase secrets added to GitHub
- [ ] Deployment directory created on cPanel (`~/public_html/hrms.itcorpinc.com/`)
- [ ] `.github/workflows/deploy.yml` exists in repo
- [ ] Test commit pushed to main/master branch
- [ ] GitHub Actions workflow completed successfully
- [ ] Site loads at `https://hrms.itcorpinc.com`
- [ ] SSL certificate installed (HTTPS working)
- [ ] Error monitoring set up (optional Sentry)

---

**You're all set!** 🎉 Every time you `git push` to main, your HRMS app will automatically build and deploy to production.

For help: Check GitHub Actions logs or SSH to your server to debug.
