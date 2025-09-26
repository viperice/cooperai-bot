import { NextRequest, NextResponse } from 'next/server';
import { 
  getUserFromSession, 
  validateSessionFromToken, 
  createSession,
  User,
  canUpload,
  canDelete,
  canAccessAnalytics,
  canReviewFeedback,
  canAccessDashboard,
  canManageUsers
} from '@/lib/auth';

export interface AuthenticatedRequest extends NextRequest {
  user: User | null;
}

// Helper function to get user from request
export async function getUserFromRequest(req: NextRequest): Promise<User | null> {
  const sessionId = req.headers.get('x-session-id');
  if (!sessionId) return null;

  let user = getUserFromSession(sessionId);
  
  // In production, try to validate session from token
  if (!user && process.env.NODE_ENV === 'production') {
    user = validateSessionFromToken(sessionId);
  }
  
  // In development, if session not found, try to restore from client data
  if (!user && process.env.NODE_ENV === 'development') {
    try {
      // Try to get userData from various sources
      const contentType = req.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        const body = await req.clone().json();
        if (body.userData) {
          const { sessionId: newSessionId, user: restoredUser } = createSession(body.userData.role, body.userData.name);
          user = restoredUser;
        }
      } else if (contentType?.includes('multipart/form-data')) {
        const form = await req.clone().formData();
        const userDataStr = form.get('userData') as string;
        if (userDataStr) {
          const userData = JSON.parse(userDataStr);
          const { sessionId: newSessionId, user: restoredUser } = createSession(userData.role, userData.name);
          user = restoredUser;
        }
      }
    } catch (e) {
      // If we can't parse the data, continue with normal flow
    }
  }
  
  return user;
}

// Role-based access control middleware
export function requireAuth(handler: (req: AuthenticatedRequest) => Promise<NextResponse>) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const user = await getUserFromRequest(req);
    
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const authenticatedReq = req as AuthenticatedRequest;
    authenticatedReq.user = user;
    
    return handler(authenticatedReq);
  };
}

// Role-based permission middleware
export function requireRole(
  requiredRoles: string[], 
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const user = await getUserFromRequest(req);
    
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!requiredRoles.includes(user.role)) {
      return NextResponse.json({ 
        error: `Access denied. Required roles: ${requiredRoles.join(', ')}` 
      }, { status: 403 });
    }

    const authenticatedReq = req as AuthenticatedRequest;
    authenticatedReq.user = user;
    
    return handler(authenticatedReq);
  };
}

// Specific permission middleware
export function requirePermission(
  permission: (user: User | null) => boolean,
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const user = await getUserFromRequest(req);
    
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!permission(user)) {
      return NextResponse.json({ 
        error: 'Insufficient permissions for this action' 
      }, { status: 403 });
    }

    const authenticatedReq = req as AuthenticatedRequest;
    authenticatedReq.user = user;
    
    return handler(authenticatedReq);
  };
}

// Predefined permission middleware
export const requireUpload = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canUpload, handler);

export const requireDelete = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canDelete, handler);

export const requireAnalytics = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canAccessAnalytics, handler);

export const requireFeedbackReview = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canReviewFeedback, handler);

export const requireDashboard = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canAccessDashboard, handler);

export const requireUserManagement = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requirePermission(canManageUsers, handler);

// Admin-only middleware
export const requireAdmin = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requireRole(['admin'], handler);

// Staff middleware (admin + trainer)
export const requireStaff = (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => 
  requireRole(['admin', 'trainer'], handler);

