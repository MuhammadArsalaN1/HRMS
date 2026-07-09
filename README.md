# ITCORP HRMS - Enterprise Resource Management System

A modern, production-ready HRMS web application built with React, TypeScript, and Firebase. Optimized for Firebase Spark (free) plan.

## 📋 Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Firebase Setup](#firebase-setup)
- [Environment Variables](#environment-variables)
- [Development](#development)
- [Deployment](#deployment)
- [Firestore Database Schema](#firestore-database-schema)
- [Security Rules](#security-rules)
- [Best Practices](#best-practices)

## 🎯 Project Overview

ITCORP HRMS is an enterprise-grade Human Resource Management System designed for small to medium organizations. It provides comprehensive employee management, attendance tracking, leave management, task assignment, payroll, and reporting capabilities.

### Key Features

- **Employee Management** - Complete employee profiles, directory, and search
- **Attendance Tracking** - Clock in/out, shift management, attendance reports
- **Leave Management** - Leave requests, approvals, leave balance tracking
- **Task Management** - Task assignment, progress tracking, Jira integration
- **Payroll & Salary** - Salary management, payslips, deductions/additions
- **Chat System** - Team communication and announcements
- **Reports & Analytics** - Department performance, attendance trends, payroll reports
- **Role-Based Access Control** - Admin, Manager, Team Lead, Employee roles
- **Audit Logs** - Track all critical actions for compliance

## 🛠️ Tech Stack

### Frontend

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Material-UI (MUI)** - Component library
- **React Router DOM** - Routing
- **React Hook Form** - Form management
- **React Query** - Data fetching and caching

### Backend & Services

- **Firebase Authentication** - User authentication
- **Cloud Firestore** - NoSQL database
- **Firebase Cloud Functions** - Serverless functions (for Jira sync, etc.)
- **Firebase Hosting** - Deployment

### Development Tools

- **ESLint** - Code linting
- **Prettier** - Code formatting
- **TypeScript** - Static type checking

## 📁 Project Structure

```
itcorp-hrms-web/
├── src/
│   ├── components/          # Reusable React components
│   ├── pages/              # Page components (Login, Dashboard, etc.)
│   ├── layouts/            # Layout components (Header, Sidebar, etc.)
│   ├── hooks/              # Custom React hooks
│   ├── services/           # Firebase services (auth, firestore queries)
│   ├── firebase/           # Firebase configuration
│   ├── context/            # React Context providers (Auth, Theme, etc.)
│   ├── utils/              # Utility functions
│   ├── constants/          # App constants and configurations
│   ├── types/              # TypeScript types and interfaces
│   ├── routes/             # Route configuration
│   ├── assets/             # Images, icons, fonts
│   ├── styles/             # Global styles and theme
│   ├── App.tsx             # Root component
│   └── main.tsx            # Application entry point
├── index.html              # HTML template
├── vite.config.ts          # Vite configuration
├── tsconfig.json           # TypeScript configuration
├── package.json            # Dependencies
├── .env.example            # Environment variables template
├── .gitignore              # Git ignore rules
└── README.md               # This file
```

## 🚀 Getting Started

### Prerequisites

- Node.js 16+ and npm/yarn
- Firebase project (Spark or higher)
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd itcorp-hrms-web
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your Firebase credentials
   ```

4. **Start development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

   The app will open at `http://localhost:3000`

## 🔥 Firebase Setup

### Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable Authentication (Email/Password)
4. Enable Cloud Firestore
5. Copy your Firebase config credentials

### Enable Firebase Services

1. **Authentication**
   - Go to Authentication > Sign-in method
   - Enable "Email/Password"

2. **Cloud Firestore**
   - Create a new database in Firestore
   - Start in Production mode
   - Apply security rules (see Security Rules section)

3. **Cloud Functions** (Optional, for Jira integration)
   - Enable Cloud Functions API
   - Deploy functions for Jira webhook handling

## 🔐 Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Jira Integration
VITE_JIRA_API_URL=https://your-domain.atlassian.net
VITE_JIRA_EMAIL=your_email@company.com

# App Configuration
VITE_APP_NAME=ITCORP HRMS
VITE_APP_VERSION=1.0.0
VITE_API_TIMEOUT=30000
```

## 💻 Development

### Available Scripts

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint

# Format code
npm run format

# Type check
npm run type-check
```

### Code Style

- **ESLint** - Enforces code quality
- **Prettier** - Code formatting
- **TypeScript** - Static type checking

Run before committing:
```bash
npm run lint
npm run format
npm run type-check
```

## 📊 Firestore Database Schema

### Collections Structure

```
users/
  {uid}
    - email: string
    - fullName: string
    - employeeId: string (auto-generated)
    - phone: string
    - role: UserRole
    - department: string
    - designation: string
    - avatar: string (SVG URL)
    - status: string
    - permissions: Permission[]
    - createdAt: timestamp
    - updatedAt: timestamp

departments/
  {deptId}
    - name: string
    - manager: string (uid)
    - parentDept: string (for hierarchy)
    - createdAt: timestamp

attendance/
  {uid}_{date}
    - uid: string
    - date: string
    - clockIn: timestamp
    - clockOut: timestamp
    - breakStart: timestamp
    - breakEnd: timestamp
    - shift: ShiftType
    - status: string
    - workingHours: number
    - createdAt: timestamp

tasks/
  {taskId}
    - title: string
    - description: string
    - assignedTo: string (uid)
    - assignedBy: string (uid)
    - project: string
    - status: string
    - priority: string
    - dueDate: string
    - createdAt: timestamp

leaveRequests/
  {requestId}
    - uid: string
    - startDate: string
    - endDate: string
    - reason: string
    - type: string
    - approvedBy: string (uid)
    - status: string
    - createdAt: timestamp

salary/
  {uid}_{month}_{year}
    - uid: string
    - baseSalary: number
    - deductions: object
    - additions: object
    - netSalary: number
    - updatedAt: timestamp

chatRooms/
  {roomId}
    - name: string
    - participants: string[] (uids)
    - lastMessage: string
    - lastMessageTime: timestamp
    - createdBy: string (uid)
    - createdAt: timestamp

messages/
  {roomId}/messages/{messageId}
    - senderId: string (uid)
    - text: string
    - timestamp: timestamp
    - reactions: object

notifications/
  {uid}/{notificationId}
    - type: string
    - title: string
    - body: string
    - link: string
    - read: boolean
    - createdAt: timestamp

auditLogs/
  {logId}
    - uid: string (who performed action)
    - action: string
    - details: string
    - timestamp: timestamp
    - ipAddress: string
```

## 🔒 Security Rules

Firestore Security Rules ensure proper access control:

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Users can only read/write their own data
    match /users/{uid} {
      allow read: if request.auth.uid == uid;
      allow write: if request.auth.uid == uid;
    }
    
    // Managers can read their department employees
    match /users/{uid} {
      allow read: if isManager(request.auth.uid);
    }
    
    // Admins have full access
    match /{document=**} {
      allow read, write: if isAdmin(request.auth.uid);
    }
    
    // Helper functions
    function isAdmin(uid) {
      return get(/databases/$(database)/documents/users/$(uid)).data.role == 'Admin';
    }
    
    function isManager(uid) {
      let userRole = get(/databases/$(database)/documents/users/$(uid)).data.role;
      return userRole == 'Manager' || userRole == 'Admin';
    }
  }
}
```

## 🚀 Deployment

### Deploy to Firebase Hosting

1. **Install Firebase CLI**
   ```bash
   npm install -g firebase-tools
   ```

2. **Login to Firebase**
   ```bash
   firebase login
   ```

3. **Initialize Firebase**
   ```bash
   firebase init
   ```

4. **Build and Deploy**
   ```bash
   npm run build
   firebase deploy
   ```

### Production Checklist

- [ ] Environment variables configured
- [ ] Firebase security rules deployed
- [ ] All tests passing
- [ ] No console errors in production build
- [ ] Performance optimized (lazy loading, code splitting)
- [ ] Monitoring and error tracking set up
- [ ] Backup strategy in place

## 📝 Best Practices

### Firestore Optimization

- ✅ Always use pagination for large collections
- ✅ Index fields used in queries
- ✅ Keep documents small and flat
- ✅ Avoid nested collections (use doc references)
- ✅ Calculate complex data in the app, not in Firestore

### Security

- ✅ Never expose Jira tokens in client code
- ✅ Use Cloud Functions for sensitive operations
- ✅ Validate all user inputs
- ✅ Implement proper security rules
- ✅ Use HTTPS only
- ✅ Audit log all critical actions

### Performance

- ✅ Lazy load pages and components
- ✅ Use React Query for caching
- ✅ Minimize re-renders with proper memoization
- ✅ Compress images and assets
- ✅ Use CDN for static files

### Code Quality

- ✅ Keep functions small and focused
- ✅ Use meaningful variable names
- ✅ Add comments for complex logic
- ✅ Write unit tests for services
- ✅ Follow TypeScript strict mode

## 📞 Support

For issues and questions:
- Email: support@itcorp.com
- Documentation: [docs](./docs)
- Issue tracker: [GitHub Issues]

## 📄 License

This project is proprietary and confidential to ITCORP Inc.

---

**Version**: 1.0.0  
**Last Updated**: 2024  
**Maintainer**: ITCORP Development Team
