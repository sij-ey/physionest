const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export interface OrthoFlexUser {
  id: string;
  firebaseUid: string;
  email: string | null;
  displayName: string | null;
  status: string;
}

interface AuthResponse {
  message: string;
  user: OrthoFlexUser;
}

export async function syncRegisteredUser(
  idToken: string,
): Promise<AuthResponse> {
  return authRequest('/auth/register', idToken);
}

export async function syncLoggedInUser(
  idToken: string,
): Promise<AuthResponse> {
  return authRequest('/auth/login', idToken);
}

async function authRequest(
  path: string,
  idToken: string,
): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Authentication failed (${response.status})`);
  }

  return response.json() as Promise<AuthResponse>;
}