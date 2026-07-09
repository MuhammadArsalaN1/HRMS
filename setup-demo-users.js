/**
 * Firebase Demo Users Setup Script
 * Run: node setup-demo-users.js
 *
 * This script creates 4 demo users in Firebase Authentication and Firestore
 * with all required employee information
 */

require('dotenv').config();
const admin = require('firebase-admin');

// Initialize Firebase Admin
const serviceAccount = {
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  clientEmail: 'firebase-adminsdk@' + process.env.VITE_FIREBASE_PROJECT_ID + '.iam.gserviceaccount.com',
  privateKey: process.env.FIREBASE_ADMIN_KEY?.replace(/\\n/g, '\n') || undefined,
};

// Alternative: Use Firebase config if service account not available
if (!serviceAccount.privateKey) {
  console.log('⚠️  Firebase Admin Key not found in environment variables.');
  console.log('Please follow these steps:');
  console.log('1. Go to Firebase Console → Project Settings → Service Accounts');
  console.log('2. Click "Generate New Private Key"');
  console.log('3. Add to .env: FIREBASE_ADMIN_KEY="<contents_of_json_key>"');
  console.log('\nAlternatively, use the web UI:');
  console.log('1. Go to http://localhost:3000/demo-users (after login)');
  console.log('2. Click "Generate Demo Users" button');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  databaseURL: `https://${process.env.VITE_FIREBASE_PROJECT_ID}.firebaseio.com`,
});

const auth = admin.auth();
const db = admin.firestore();

const demoUsers = [
  {
    fullName: 'Muhammad Ali',
    fatherName: 'Ahmad Ali',
    cnic: '4210112345671',
    email: 'ali@itcorp.com',
    password: 'Employee@123',
    phone: '+92-300-1234567',
    gender: 'Male',
    dateOfBirth: '1995-05-15',
    department: 'Software Development',
    role: 'Employee',
    joiningDate: '2024-01-15',
    emergencyContact: 'Fatima Ali',
    emergencyPhone: '+92-321-9876543',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Ayesha Khan',
    fatherName: 'Khan Muhammad',
    cnic: '4210187654321',
    email: 'ayesha@itcorp.com',
    password: 'Employee@456',
    phone: '+92-300-2345678',
    gender: 'Female',
    dateOfBirth: '1993-08-22',
    department: 'Web Development',
    role: 'Employee',
    joiningDate: '2024-02-20',
    emergencyContact: 'Sarah Khan',
    emergencyPhone: '+92-321-8765432',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Hassan Raza',
    fatherName: 'Raza Muhammad',
    cnic: '4210145678901',
    email: 'hassan@itcorp.com',
    password: 'TeamLead@789',
    phone: '+92-300-3456789',
    gender: 'Male',
    dateOfBirth: '1990-03-10',
    department: 'Mobile Development',
    role: 'Team Lead',
    joiningDate: '2023-06-01',
    emergencyContact: 'Amina Raza',
    emergencyPhone: '+92-321-7654321',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Zainab Ahmed',
    fatherName: 'Ahmed Hassan',
    cnic: '4210156789012',
    email: 'admin@itcorp.com',
    password: 'Admin@2024',
    phone: '+92-300-4567890',
    gender: 'Female',
    dateOfBirth: '1988-12-05',
    department: 'HR',
    role: 'Admin',
    joiningDate: '2022-01-01',
    emergencyContact: 'Hasan Ahmed',
    emergencyPhone: '+92-321-6543210',
    employmentType: 'Permanent',
  },
];

async function generateEmployeeId() {
  const counterRef = db.collection('employeeCounter').doc('currentNumber');
  const counterDoc = await counterRef.get();

  let currentNumber = 1000;
  if (counterDoc.exists) {
    currentNumber = counterDoc.data().currentNumber;
  }

  const nextNumber = currentNumber + 1;
  await counterRef.set({ currentNumber: nextNumber });

  return `ITC-${String(nextNumber).padStart(6, '0')}`;
}

async function createDemoUsers() {
  try {
    console.log('\n🚀 Starting Demo Users Creation...\n');

    const results = [];

    for (const user of demoUsers) {
      try {
        console.log(`📝 Creating user: ${user.fullName} (${user.email})...`);

        // Create Firebase Auth user
        const authUser = await auth.createUser({
          email: user.email,
          password: user.password,
          displayName: user.fullName,
        });

        console.log(`   ✅ Auth user created: ${authUser.uid}`);

        // Generate Employee ID
        const employeeId = await generateEmployeeId();
        console.log(`   ✅ Employee ID generated: ${employeeId}`);

        // Create Firestore user document
        const userDoc = {
          uid: authUser.uid,
          email: user.email,
          fullName: user.fullName,
          fatherName: user.fatherName,
          cnic: user.cnic.replace(/\D/g, ''), // Store without dashes
          employeeId,
          phone: user.phone,
          gender: user.gender,
          dateOfBirth: user.dateOfBirth,
          department: user.department,
          role: user.role,
          joiningDate: user.joiningDate,
          emergencyContact: user.emergencyContact,
          emergencyPhone: user.emergencyPhone,
          employmentType: user.employmentType,
          avatar: null,
          status: 'Active',
          permissions: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        await db.collection('users').doc(authUser.uid).set(userDoc);
        console.log(`   ✅ Firestore document created\n`);

        results.push({
          name: user.fullName,
          email: user.email,
          password: user.password,
          employeeId,
          role: user.role,
          department: user.department,
        });
      } catch (error) {
        if (error.code === 'auth/email-already-exists') {
          console.log(`   ⚠️  User already exists: ${user.email}\n`);
          results.push({
            name: user.fullName,
            email: user.email,
            password: user.password,
            employeeId: 'EXISTS',
            role: user.role,
            department: user.department,
          });
        } else {
          console.error(`   ❌ Error creating user: ${error.message}\n`);
        }
      }
    }

    console.log('\n✅ Demo Users Creation Complete!\n');
    console.log('📋 Created/Verified Users:\n');
    console.log(
      '┌─────────────┬──────────────────────┬────────────────┬──────────────┬────────────────────┐'
    );
    console.log(
      '│ Name        │ Email                │ Password       │ Employee ID  │ Role               │'
    );
    console.log(
      '├─────────────┼──────────────────────┼────────────────┼──────────────┼────────────────────┤'
    );

    results.forEach((user) => {
      const name = user.name.padEnd(11);
      const email = user.email.padEnd(20);
      const password = user.password.padEnd(14);
      const empId = (user.employeeId || 'ERROR').padEnd(12);
      const role = user.role.padEnd(18);

      console.log(`│ ${name} │ ${email} │ ${password} │ ${empId} │ ${role} │`);
    });

    console.log(
      '└─────────────┴──────────────────────┴────────────────┴──────────────┴────────────────────┘'
    );

    console.log('\n🔐 Login Credentials:\n');
    console.log('👤 Employee 1:   ali@itcorp.com / Employee@123');
    console.log('👤 Employee 2:   ayesha@itcorp.com / Employee@456');
    console.log('👨‍💼 Team Lead:    hassan@itcorp.com / TeamLead@789');
    console.log('👑 Admin:        admin@itcorp.com / Admin@2024');

    console.log('\n🚀 Next Steps:');
    console.log('1. Go to http://localhost:3000/login');
    console.log('2. Login with any of the credentials above');
    console.log('3. Test the HRMS system with different roles\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Fatal Error:', error);
    process.exit(1);
  }
}

// Run the script
createDemoUsers();
