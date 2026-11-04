import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
} from 'firebase/auth';

import { auth } from './firebase';
import {
  syncLoggedInUser,
  syncRegisteredUser,
} from './auth-api';

export async function registerUser(
  displayName: string,
  email: string,
  password: string,
) {
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );

  if (displayName.trim()) {
    await updateProfile(credential.user, {
      displayName: displayName.trim(),
    });
  }

  await sendEmailVerification(credential.user);

  const idToken = await credential.user.getIdToken(true);
  return syncRegisteredUser(idToken);
}

export async function loginUser(email: string, password: string) {
  try {
    // console.log('Step 1: Signing in to Firebase');

    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );

                // console.log('Step 2: Firebase login successful');

    const idToken = await credential.user.getIdToken();
    // console.log('Step 3: Firebase ID token obtained');

    const result = await syncLoggedInUser(idToken);
    // console.log('Step 4: Backend synchronization successful', result);

    return result;
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
}

export async function logoutUser() {
  await signOut(auth);
}

export async function sendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please sign in before requesting verification.');
  }

  if (user.emailVerified) {
    return;
  }

  await sendEmailVerification(user);
}

export async function resendVerificationEmail(): Promise<void> {
  await sendVerificationEmail();
}

export async function requestPasswordReset(
  email: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error('Enter your email address.');
  }

  await sendPasswordResetEmail(auth, normalizedEmail);
}

export async function refreshEmailVerificationStatus(): Promise<boolean> {
  const user = auth.currentUser;

  if (!user) {
    return false;
  }

  await reload(user);

  return auth.currentUser?.emailVerified ?? false;
}