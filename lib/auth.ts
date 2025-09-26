// Enhanced authentication system with role-based access control
export type UserRole = 'guest' | 'trainer' | 'admin';

export interface User {
  id: string;
  role: UserRole;
  name?: string;
  email?: string;
}

// Simple in-memory session store (in production, use proper session management)
const sessions = new Map<string, User>();

// In production, we'll use a simple JWT-like approach with localStorage
// This is not cryptographically secure but sufficient for this use case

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
    name: name || getDefaultName(role)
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

// Helper function to get default name based on role
function getDefaultName(role: UserRole): string {
  switch (role) {
    case 'admin': return 'Admin User';
    case 'trainer': return 'Trainer';
    case 'guest': return 'Guest User';
    default: return 'User';
  }
}

// Role-based permission checks
export function canUpload(user: User | null): boolean {
  return user?.role === 'admin';
}

export function canDelete(user: User | null): boolean {
  return user?.role === 'admin';
}

export function canAccessAnalytics(user: User | null): boolean {
  return user?.role === 'admin';
}

export function canReviewFeedback(user: User | null): boolean {
  return user?.role === 'admin' || user?.role === 'trainer';
}

export function canAccessDashboard(user: User | null): boolean {
  return user?.role === 'admin' || user?.role === 'trainer';
}

export function canManageUsers(user: User | null): boolean {
  return user?.role === 'admin';
}

// Legacy function for backward compatibility
export function canAccessStaffDashboard(user: User | null): boolean {
  return canAccessDashboard(user);
}

// User credentials (in production, use proper authentication with database)
const USER_CREDENTIALS = {
  admin: {
    username: 'admin',
    password: 'cooper2024'
  },
  trainer: {
    username: 'trainer', 
    password: 'trainer2024'
  }
};

export function validateUserCredentials(username: string, password: string): { valid: boolean; role?: UserRole } {
  if (username === USER_CREDENTIALS.admin.username && password === USER_CREDENTIALS.admin.password) {
    return { valid: true, role: 'admin' };
  }
  if (username === USER_CREDENTIALS.trainer.username && password === USER_CREDENTIALS.trainer.password) {
    return { valid: true, role: 'trainer' };
  }
  return { valid: false };
}

// Legacy function for backward compatibility
export function validateStaffCredentials(username: string, password: string): boolean {
  return validateUserCredentials(username, password).valid;
}

// Production-ready session validation (for serverless environments)
export function validateSessionFromToken(sessionToken: string): User | null {
  try {
    // In production, decode the session token
    // For now, we'll use a simple base64 approach
    const decoded = JSON.parse(Buffer.from(sessionToken, 'base64').toString());
    
    // Validate the token structure and expiration
    if (decoded.role && decoded.id && decoded.expires > Date.now()) {
      return {
        id: decoded.id,
        role: decoded.role,
        name: decoded.name
      };
    }
  } catch (e) {
    // Invalid token
  }
  
  return null;
}

// Create a production-ready session token
export function createSessionToken(role: UserRole, name?: string): string {
  const sessionData = {
    id: generateSessionId(),
    role,
    name: name || getDefaultName(role),
    expires: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
  };
  
  return Buffer.from(JSON.stringify(sessionData)).toString('base64');
}

