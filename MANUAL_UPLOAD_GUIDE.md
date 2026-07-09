# Manual Upload Guide to cPanel
**For HRMS Application**

---

## 📦 Files to Upload

You have **2 .htaccess files** in your project:

| File | Location | Purpose |
|------|----------|---------|
| `/.htaccess` | Root of project | Main Apache configuration |
| `/public/.htaccess` | Public folder | Additional security (optional) |

---

## 🔨 Step 1: Build the App

```bash
cd C:\Users\arsal\OneDrive\Desktop\itcorp-hrms-web

# Install dependencies (if first time)
npm install

# Build the app
npm run build
```

**Result**: A `dist/` folder with all production files

---

## 📤 Step 2: Prepare Files for Upload

After building, you'll have:

```
dist/
├── index.html
├── favicon.svg
└── assets/
    ├── *.js
    ├── *.css
    └── [images/fonts]
```

**ALSO UPLOAD**:
- `.htaccess` (from root of your project)

---

## 🌐 Step 3: Upload to cPanel

### Option A: cPanel File Manager (Easiest)

**Steps:**
1. Log into cPanel: `https://yourdomain.com:2083`
2. Go to **File Manager**
3. Navigate to: `public_html/hrms.itcorpinc.com/`
4. **Delete all old files** (if directory exists):
   - Select all files
   - Right-click → Delete
5. **Upload new files**:
   - Drag & drop all files from your local `dist/` folder
   - Also upload `.htaccess` file
6. **Wait for upload to complete** (show progress bar)

---

### Option B: SFTP Upload (Better for large files)

**Download an SFTP client**:
- **FileZilla** (free): https://filezilla-project.org/
- **WinSCP** (free): https://winscp.net/
- **Cyberduck** (free): https://cyberduck.io/

**Connect to your server**:
```
Host: hrms.itcorpinc.com
Port: 22
Username: question
Password: [your cPanel password]
```

**Upload steps**:
1. Navigate to: `/home/question/public_html/hrms.itcorpinc.com/`
2. Delete all old files
3. Drag & drop all files from `dist/` folder
4. Upload `.htaccess` file

---

### Option C: Command Line (Fastest - Windows PowerShell)

**Install WinSCP CLI** (first time only):
```powershell
choco install winscp -y
# OR download from: https://winscp.net/download/WinSCP-6.3.exe
```

**Upload script**:
```powershell
$localDist = "C:\Users\arsal\OneDrive\Desktop\itcorp-hrms-web\dist"
$htaccess = "C:\Users\arsal\OneDrive\Desktop\itcorp-hrms-web\.htaccess"
$remotePath = "/home/question/public_html/hrms.itcorpinc.com"
$host = "hrms.itcorpinc.com"
$user = "question"
$password = "[your-cpanel-password]"

# Generate WinSCP script
$script = @"
open sftp://$user`:$password@$host
cd $remotePath
delete *
put "$localDist\*" .
put "$htaccess"
close
exit
"@

# Run WinSCP
& "C:\Program Files (x86)\WinSCP\WinSCP.com" /ini=nul /script=- <<< $script
```

---

## ✅ Step 4: Verify Upload

### Check via cPanel File Manager:

1. Go to **File Manager**
2. Navigate to `public_html/hrms.itcorpinc.com/`
3. You should see:
   - `index.html`
   - `favicon.svg`
   - `assets/` folder
   - `.htaccess` file ⭐
   - `package.json` (optional)

### Check via SSH:

```bash
ssh question@hrms.itcorpinc.com
cd ~/public_html/hrms.itcorpinc.com
ls -la
```

Should show:
```
-rw-r--r-- .htaccess
-rw-r--r-- index.html
-rw-r--r-- favicon.svg
drwxr-xr-x assets/
```

---

## 🌐 Step 5: Test the App

### Visit your site:
```
https://hrms.itcorpinc.com
```

You should see:
- ✅ Your HRMS app loaded
- ✅ All assets loaded (no 404 errors)
- ✅ React Router working (can navigate without page refresh)

### If you get a 404:

**The .htaccess file is not working.** Here's how to fix it:

1. **Check .htaccess exists**:
   - SSH: `ls -la ~/.../hrms.itcorpinc.com/.htaccess`
   - Should show the file

2. **Check if mod_rewrite is enabled**:
   ```bash
   ssh question@hrms.itcorpinc.com
   apache2ctl -M | grep rewrite
   ```
   Should show: `rewrite_module (shared)`

3. **If mod_rewrite not enabled**:
   - Contact your cPanel provider to enable it
   - OR request via cPanel → EasyApache → Rewrite Module

4. **Check .htaccess content**:
   ```bash
   cat ~/.../hrms.itcorpinc.com/.htaccess
   ```
   Should show the rewrite rules

---

## 🔄 Step 6: Update in Future

Every time you want to deploy new changes:

1. **Build locally**:
   ```bash
   npm run build
   ```

2. **Upload new `dist/` contents**:
   - Delete old `dist/` folder contents on cPanel
   - Upload new files from local `dist/`
   - Keep `.htaccess` file (don't delete it!)

3. **Visit site to test**:
   - Clear browser cache (Ctrl+Shift+Delete)
   - Visit `https://hrms.itcorpinc.com`

---

## 📝 .htaccess Explained

Your `.htaccess` file does:

| Feature | What It Does | Why |
|---------|---|---|
| **URL Rewriting** | Routes all URLs to `index.html` | Allows React Router to work |
| **GZIP Compression** | Compresses CSS, JS, fonts | Makes app load faster |
| **Browser Caching** | Caches assets for 1 year | Faster repeat visits |
| **Security Headers** | Prevents browser exploits | Protects against XSS, clickjacking |
| **MIME Types** | Correct file type handling | Fonts and SVGs load correctly |

---

## 🚨 Troubleshooting

| Problem | Solution |
|---------|----------|
| App loads but shows 404 | Check `.htaccess` exists and rewrite module enabled |
| Assets (JS/CSS) not loading | Check file permissions (644 for files, 755 for folders) |
| Styles look wrong | Clear browser cache (Ctrl+Shift+Delete) |
| Fonts not displaying | Check font MIME types in `.htaccess` |
| Site slow | Verify GZIP compression is working (DevTools → Network → Content-Encoding: gzip) |

---

## 📋 Upload Checklist

- [ ] Run `npm run build` locally
- [ ] Verify `dist/` folder created with files
- [ ] Copy `.htaccess` file
- [ ] Log into cPanel File Manager
- [ ] Navigate to `public_html/hrms.itcorpinc.com/`
- [ ] Delete old files
- [ ] Upload all `dist/` contents
- [ ] Upload `.htaccess` file ⭐ (most important!)
- [ ] Visit `https://hrms.itcorpinc.com`
- [ ] See app loaded ✅
- [ ] Test routing (click links, should work without page refresh)
- [ ] Check browser console (F12) for errors
- [ ] Check DevTools → Network for asset loads

---

## ✨ After Upload

Your site should now have:

✅ **Fast Loading**: GZIP compression enabled  
✅ **Proper Caching**: Assets cached for fast repeat visits  
✅ **Client Routing**: React Router works without page refresh  
✅ **Security**: Headers protect against common attacks  
✅ **Production Ready**: Minified and optimized build

**You're live!** 🎉

---

## 📞 cPanel Support

If you need help with cPanel itself:
- **cPanel Support**: Contact your hosting provider
- **File Manager Help**: cPanel has built-in help (? icon)
- **FTP/SFTP Issues**: cPanel → FTP Accounts

---

**Questions?** Check the troubleshooting section or contact your hosting provider.
