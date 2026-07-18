/**
 * CNIC Security Utilities
 *
 * NOTE: This is a temporary masking solution.
 * For production, implement full encryption using Firebase Cloud Functions
 * to encrypt CNIC on write and decrypt on read server-side.
 */

/**
 * Mask CNIC for display (shows only last 4 digits)
 * Example: 12345-1234567-1 → ****-*******-1
 */
export const maskCNIC = (cnic: string): string => {
  if (!cnic || cnic.length < 5) return cnic;
  const parts = cnic.split('-');
  if (parts.length === 3) {
    return `****-*******-${parts[2]}`;
  }
  return '*'.repeat(Math.max(0, cnic.length - 4)) + cnic.slice(-4);
};

/**
 * Display CNIC safely (masked for most users)
 * TODO: In future, only admin should see unmasked CNIC from secure backend endpoint
 */
export const displayCNIC = (cnic: string, isAdmin: boolean = false): string => {
  return isAdmin ? cnic : maskCNIC(cnic);
};

/**
 * Validate CNIC format
 * Pakistan CNIC format: 12345-1234567-1 or 123451234567-1
 */
export const validateCNICFormat = (cnic: string): boolean => {
  // Remove hyphens for validation
  const cleanCNIC = cnic.replace(/-/g, '');
  // Should be 13 digits
  return /^\d{13}$/.test(cleanCNIC);
};

/**
 * FUTURE: Server-side encryption/decryption
 * Implement this as a Firebase Cloud Function
 *
 * Cloud Function should:
 * 1. Use a server-side encryption key (not exposed to client)
 * 2. Encrypt CNIC before storing in Firestore (via function trigger)
 * 3. Decrypt CNIC only when needed (via secure endpoint)
 * 4. Maintain audit log of who accesses CNIC
 *
 * Example implementation (pseudo-code):
 *
 * export const encryptCNICOnUserCreate = functions.firestore
 *   .document('users/{uid}')
 *   .onCreate(async (snap) => {
 *     const userData = snap.data();
 *     if (userData.cnic) {
 *       const encrypted = encryptAES256(userData.cnic, SERVER_KEY);
 *       await snap.ref.update({ cnic: encrypted, cnicEncrypted: true });
 *     }
 *   });
 *
 * export const decryptCNIC = functions.https.onCall(
 *   async (data: { uid: string }, context) => {
 *     // Check user is admin or accessing own record
 *     // Log access for audit
 *     const userData = await admin.firestore().collection('users').doc(data.uid).get();
 *     if (userData.data()?.cnicEncrypted) {
 *       return decryptAES256(userData.data().cnic, SERVER_KEY);
 *     }
 *     return userData.data()?.cnic;
 *   }
 * );
 */
