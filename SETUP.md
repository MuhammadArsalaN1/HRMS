# ITCORP HRMS - Quick Setup Guide

## ⚡ 5-Minute Quick Start

### Prerequisites
- Node.js 16+ installed
- npm or yarn
- Firebase account (free tier OK)
- Git

### Step 1: Clone & Install

```bash
cd itcorp-hrms-web
npm install
```

### Step 2: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create new project: **itcorp-hrms**
3. Enable Authentication (Email/Password)
4. Create Cloud Firestore database (Production mode)
5. Copy your config credentials

### Step 3: Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env with your Firebase credentials
# VITE_FIREBASE_API_KEY=your_key
# VITE_FIREBASE_AUTH_DOMAIN=your_domain.firebaseapp.com
# etc.
```

### Step 4: Start Development

```bash
npm run dev
```

Visit `http://localhost:3000` and see the login page! ✅

---

## 📁 Folder Structure Created

```
itcorp-hrms-web/
├── src/
│   ├── components/      # UI components
│   ├── pages/          # Page components (Login, Signup, Dashboard)
│   ├── services/       # Firebase services
│   ├── context/        # React Context (AuthContext)
│   ├── firebase/       # Firebase config
│   ├── types/          # TypeScript types
│   ├── styles/         # Theme & styles
│   ├── App.tsx         # Root component
│   └── main.tsx        # Entry point
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
├── .env.example
├── README.md           # Full documentation
├── SOP.md              # Development standards
└── SETUP.md            # This file
```

---

## 🎨 Modern UI Features

### Login Page
- Gradient background (Pink → Purple)
- Modern card design
- Email/password validation
- Password visibility toggle
- Error handling
- Responsive design

### Signup Page
- Full registration form
- Password strength indicator
- Confirm password validation
- Phone number field
- Terms & conditions link
- Employee ID auto-generation

---

## 📦 What's Included

### Authentication
- ✅ Firebase Auth (Email/Password)
- ✅ AuthContext for global state
- ✅ Protected routes
- ✅ Automatic user detection

### UI/Design System
- ✅ Material-UI (MUI) components
- ✅ Modern color scheme (Pink #E91E63, Purple #7C3AED)
- ✅ Responsive design
- ✅ Custom theme configuration

### Services
- ✅ Auth service (login, signup, user creation)
- ✅ Attendance service (clock in/out, records)
- ✅ Firestore optimization patterns

### Type Safety
- ✅ Complete TypeScript types
- ✅ Strict mode enabled
- ✅ Type definitions for all modules

---

## 🔧 Configuration Files

### Environment Variables (.env)
```env
VITE_FIREBASE_API_KEY=xxx
VITE_FIREBASE_AUTH_DOMAIN=xxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=xxx
VITE_FIREBASE_STORAGE_BUCKET=xxx.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=xxx
VITE_FIREBASE_APP_ID=xxx
VITE_JIRA_API_URL=https://your-domain.atlassian.net
VITE_JIRA_EMAIL=your_email@company.com
```

### Vite Config (vite.config.ts)
- Port: 3000
- Hot reload enabled
- Path alias: @/ for src/
- Production build optimized

### TypeScript (tsconfig.json)
- Strict mode: enabled
- Target: ES2020
- Module resolution: bundler
- Path aliases configured

---

## 🚀 Next Steps

### 1. Complete Firebase Setup

Create these Firestore collections:

```
collections/
├── users/                    # Employee profiles
├── departments/              # Department list
├── roles/                    # Role definitions
├── permissions/              # Permission matrix
├── attendance/               # Attendance records
├── tasks/                    # Task management
├── chatRooms/               # Chat rooms
├── messages/                # Chat messages
├── leaveRequests/           # Leave requests
├── salary/                  # Salary data
├── payslips/                # Payslips
├── notifications/           # Notifications
├── auditLogs/               # Audit logs
└── employeeCounter/         # Employee ID counter
```

### 2. Deploy Firestore Security Rules

Update security rules in Firebase Console:

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own data
    match /users/{uid} {
      allow read: if request.auth.uid == uid;
      allow write: if request.auth.uid == uid;
    }
    
    // Admins have full access
    match /{document=**} {
      allow read, write: if isAdmin(request.auth.uid);
    }
    
    function isAdmin(uid) {
      return get(/databases/$(database)/documents/users/$(uid)).data.role == 'Admin';
    }
  }
}
```

### 3. Build Core Modules

Priority order for development:

**Phase 1 (Week 1)**
- [ ] Dashboard
- [ ] Attendance (Clock in/out)
- [ ] Employee Directory
- [ ] User Profile

**Phase 2 (Week 2)**
- [ ] Task Management
- [ ] Chat System
- [ ] Leave Requests
- [ ] Notifications

**Phase 3 (Week 3)**
- [ ] Salary Management
- [ ] Payslips
- [ ] Reports
- [ ] Admin Panel

**Phase 4 (Week 4)**
- [ ] Jira Integration
- [ ] Advanced Analytics
- [ ] Email Notifications
- [ ] Performance Optimization

### 4. Development Commands

```bash
# Development
npm run dev          # Start dev server (http://localhost:3000)

# Building
npm run build        # Build for production
npm run preview      # Preview production build

# Code Quality
npm run lint         # Run ESLint
npm run format       # Format with Prettier
npm run type-check   # TypeScript strict check

# Deployment
firebase deploy      # Deploy to Firebase Hosting
firebase functions:deploy  # Deploy Cloud Functions
```

---

## 📝 Coding Standards

See `SOP.md` for detailed standards including:
- TypeScript conventions
- React component structure
- Naming conventions
- Git workflow
- Code review process
- Firestore optimization
- Security protocols
- Performance guidelines

---

## 🔒 Security Checklist

- [ ] Firebase credentials in .env (never committed)
- [ ] Security rules deployed to Firestore
- [ ] Email validation on signup
- [ ] Password strength requirements enforced
- [ ] Rate limiting configured
- [ ] Audit logs enabled
- [ ] HTTPS only (Firebase Hosting default)
- [ ] No hardcoded secrets in code

---

## 🐛 Troubleshooting

### Firebase Connection Error
```
Error: Failed to initialize Firebase
Solution: Check .env file has correct credentials
```

### Port 3000 Already in Use
```bash
# Use different port
npm run dev -- --port 3001
```

### TypeScript Errors
```bash
# Rebuild types
npm run type-check
```

### Module Not Found
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

---

## 📞 Support

- **Documentation**: See README.md
- **Standards**: See SOP.md
- **Issues**: Create issue with details
- **Questions**: Team Slack channel

---

## ✅ Verification

After setup, verify everything works:

```bash
# 1. Start dev server
npm run dev

# 2. Test Login page loads
# Visit: http://localhost:3000/login

# 3. Test form validation
# Try invalid email/password

# 4. Check console (F12)
# Should see no errors, only Firebase logs

# 5. Test navigation
# Click "Sign Up" link
```

---

## 🎉 You're Ready!

Your ITCORP HRMS web application is ready for development.

**Key Files to Review:**
- `src/App.tsx` - Root component
- `src/pages/Login.tsx` - Modern login UI
- `src/context/AuthContext.tsx` - Authentication logic
- `src/firebase/config.ts` - Firebase setup
- `src/types/index.ts` - TypeScript types

**Remember:**
- Follow SOP.md for coding standards
- Check README.md for full documentation
- Use git workflow from SOP.md
- Keep .env secure (never commit)
- Test locally before deployment

Happy coding! 🚀
