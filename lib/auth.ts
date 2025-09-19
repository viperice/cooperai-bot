// Simple authentication system for guest/staff separation
export type UserRole = 'guest' | 'staff';

export interface User {
  id: string;
  role: UserRole;
  name?: string;
}

// Simple in-memory session store (in production, use proper session management)
const sessions = new Map<string, User>();

// Generate a simple session ID
function generateSessionId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// Create a new session
export function createSession(role: UserRole, name?: string): { sessionId: string; user: User } {
  const sessionId = generateSessionId();
  const user: User = {
    id: sessionId,
    role,
    name: name || (role === 'staff' ? 'Staff Member' : 'Guest User')
  };
  
  sessions.set(sessionId, user);
  return { sessionId, user };
}

// Get user from session - with fallback for development
export function getUserFromSession(sessionId: string): User | null {
  // First try in-memory store
  const user = sessions.get(sessionId);
  if (user) {
    return user;
  }
  
  // For development: if session not found in memory, create a temporary session
  // This handles the case where the server restarts and loses in-memory sessions
  if (process.env.NODE_ENV === 'development') {
    // In development, we'll trust the client-side session data
    // The client should have the session data in localStorage
    return null; // Let the client handle re-authentication
  }
  
  return null;
}

// Check if user has permission for upload
export function canUpload(user: User | null): boolean {
  return user?.role === 'staff';
}

// Check if user can access staff dashboard
export function canAccessStaffDashboard(user: User | null): boolean {
  return user?.role === 'staff';
}

// Simple staff credentials (in production, use proper authentication)
const STAFF_CREDENTIALS = {
  username: 'staff',
  password: 'cooper2024' // Change this in production!
};

export function validateStaffCredentials(username: string, password: string): boolean {
  return username === STAFF_CREDENTIALS.username && password === STAFF_CREDENTIALS.password;
}

