# Demo Users Guide

## 🎯 Overview

Pre-configured 4 dummy users for testing the HRMS application with all required fields.

---

## 📋 Demo Users

### 1️⃣ **Employee #1: Muhammad Ali**
```
Name:              Muhammad Ali
Email:             ali@itcorp.com
Password:          Employee@123
Employee ID:       ITC-000001 (auto-generated)
Role:              Employee
Department:        Software Development
Phone:             +92-300-1234567
Gender:            Male
Date of Birth:     1995-05-15
Father Name:       Ahmad Ali
CNIC:              42101-1234567-1
Joining Date:      2024-01-15
Employment Type:   Permanent
Emergency Contact: Fatima Ali
Emergency Phone:   +92-321-9876543
```

---

### 2️⃣ **Employee #2: Ayesha Khan**
```
Name:              Ayesha Khan
Email:             ayesha@itcorp.com
Password:          Employee@456
Employee ID:       ITC-000002 (auto-generated)
Role:              Employee
Department:        Web Development
Phone:             +92-300-2345678
Gender:            Female
Date of Birth:     1993-08-22
Father Name:       Khan Muhammad
CNIC:              42101-8765432-1
Joining Date:      2024-02-20
Employment Type:   Permanent
Emergency Contact: Sarah Khan
Emergency Phone:   +92-321-8765432
```

---

### 3️⃣ **Team Lead: Hassan Raza**
```
Name:              Hassan Raza
Email:             hassan@itcorp.com
Password:          TeamLead@789
Employee ID:       ITC-000003 (auto-generated)
Role:              Team Lead
Department:        Mobile Development
Phone:             +92-300-3456789
Gender:            Male
Date of Birth:     1990-03-10
Father Name:       Raza Muhammad
CNIC:              42101-4567890-1
Joining Date:      2023-06-01
Employment Type:   Permanent
Emergency Contact: Amina Raza
Emergency Phone:   +92-321-7654321
```

---

### 4️⃣ **Admin: Zainab Ahmed**
```
Name:              Zainab Ahmed
Email:             admin@itcorp.com
Password:          Admin@2024
Employee ID:       ITC-000004 (auto-generated)
Role:              Admin
Department:        HR
Phone:             +92-300-4567890
Gender:            Female
Date of Birth:     1988-12-05
Father Name:       Ahmed Hassan
CNIC:              42101-5678901-2
Joining Date:      2022-01-01
Employment Type:   Permanent
Emergency Contact: Hasan Ahmed
Emergency Phone:   +92-321-6543210
```

---

## 🚀 How to Create Demo Users

### Step 1: Navigate to Demo Users Page
```
URL: http://localhost:3000/demo-users
```

### Step 2: Click "Generate Demo Users" Button
- System will create all 4 users
- Auto-generates unique Employee IDs
- Stores complete profiles in Firestore

### Step 3: View Credentials
- Table shows all 4 users
- Click eye icon to show/hide passwords
- Click copy icon to copy email/password

---

## 👁️ Password Visibility Feature

Each password can be toggled to show/hide:

```
Visible:   Employee@123    👁️
Hidden:    ••••••••••       👁️‍🗨️
```

Click the eye icon to toggle visibility and copy button to copy to clipboard.

---

## 🔐 Login with Demo Users

### Login as Employee
```
Email:     ali@itcorp.com
Password:  Employee@123

Then:
- See Employee Dashboard
- View tasks, attendance, leave balance
- Clock in/out functionality
```

### Login as Team Lead
```
Email:     hassan@itcorp.com
Password:  TeamLead@789

Then:
- See Team Lead/Manager Dashboard
- Approve leave requests
- Manage team
- View team performance
```

### Login as Admin
```
Email:     admin@itcorp.com
Password:  Admin@2024

Then:
- See Admin Dashboard
- Register employees
- Manage departments & roles
- View all employees
- System settings
```

---

## 📊 What Each User Can Do

### Employee Dashboard
- ✅ Clock in/out
- ✅ View attendance
- ✅ Request leave
- ✅ View assigned tasks
- ✅ Check leave balance
- ✅ View performance score
- ✅ Update profile

### Team Lead Dashboard
- ✅ See team members
- ✅ Approve/reject leave
- ✅ Assign tasks
- ✅ View team performance
- ✅ Manage attendance
- ✅ Generate team reports

### Admin Dashboard
- ✅ Register new employees
- ✅ View all employees
- ✅ Manage departments
- ✅ Manage roles & permissions
- ✅ View audit logs
- ✅ System settings
- ✅ Generate system reports

---

## 🔑 Quick Reference

| Role | Email | Password | Employee ID |
|------|-------|----------|-------------|
| Employee | ali@itcorp.com | Employee@123 | ITC-000001 |
| Employee | ayesha@itcorp.com | Employee@456 | ITC-000002 |
| Team Lead | hassan@itcorp.com | TeamLead@789 | ITC-000003 |
| Admin | admin@itcorp.com | Admin@2024 | ITC-000004 |

---

## 🧪 Testing Scenarios

### Test Employee Journey
1. Login as ali@itcorp.com
2. Clock in
3. View tasks
4. Request leave
5. Check performance score

### Test Manager Workflow
1. Login as hassan@itcorp.com
2. Review team members
3. Approve leave request from Employee
4. Assign task
5. View team performance

### Test Admin Functions
1. Login as admin@itcorp.com
2. Register new employee
3. Create department
4. Assign roles
5. View audit logs

---

## 📝 All Required Fields Included

Each demo user has all 13 required fields:
```
✓ Full Name
✓ Father Name
✓ CNIC (auto-formatted)
✓ Email
✓ Password
✓ Phone Number
✓ Gender
✓ Date of Birth
✓ Department
✓ Role
✓ Joining Date
✓ Emergency Contact
✓ Employment Type
```

---

## 🔄 Reset Demo Users

To reset and create new demo users:

1. Delete existing demo users from Firestore
2. Go to `/demo-users`
3. Click "Generate Demo Users" again

Or manually delete from Firestore:
```
Collections to clear:
- users/ (entries for demo emails)
- employeeCounter/ (reset currentNumber to 1000)
```

---

## 💾 Firestore Collections

When demo users are created:

```
users/
  {uid-1}  → Muhammad Ali profile
  {uid-2}  → Ayesha Khan profile
  {uid-3}  → Hassan Raza profile
  {uid-4}  → Zainab Ahmed profile

employeeCounter/
  currentNumber: 1004 (after creating 4 users)
```

---

## ⚠️ Important Notes

1. **Passwords are visible** - Use eye icon to show/hide
2. **Credentials are copyable** - Use copy icon to duplicate
3. **All fields auto-filled** - Complete profiles created
4. **Employee IDs auto-generated** - Starting from ITC-000001
5. **CNIC auto-formatted** - Format: 12345-1234567-1
6. **Duplicates prevented** - Won't create if user exists

---

## 🎨 UI Features

### Credentials Table
- Name
- Employee ID (highlighted in pink)
- Email (with copy button)
- Password (toggle visibility + copy)
- Role (color-coded)
- Department
- Details button

### Password Visibility
- Click eye icon to toggle
- Stars (••••••••••) when hidden
- Full password when visible
- Copy button for convenience

### User Details Dialog
- Full profile information
- All 13 fields displayed
- Copyable values
- Password toggle

---

## 🚀 Next Steps

After creating demo users:

1. ✅ Test login with each role
2. ✅ Explore different dashboards
3. ✅ Test core features
4. ✅ Create tasks and assignments
5. ✅ Test leave workflow
6. ✅ Review audit logs

---

## 📞 Troubleshooting

### Users Already Exist
- Error: "email-already-in-use"
- Solution: Delete from Firestore and recreate

### Can't See Password
- Solution: Click the eye icon to toggle visibility
- Or click details button to see full profile

### Employee ID Not Generated
- Solution: Check Firestore employeeCounter collection
- Ensure currentNumber field exists

### Firestore Errors
- Check Firebase rules
- Ensure Firestore is enabled
- Check database exists

---

**Status**: ✅ Ready to Use  
**Last Updated**: 2024-07-02  
**ITCORP Development Team**
