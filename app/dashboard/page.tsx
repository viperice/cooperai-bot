'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import FileDrop from '@/components/FileDrop';

interface User {
  id: string;
  role: string;
  name?: string;
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check if user is logged in and is staff
    const sessionId = localStorage.getItem('sessionId');
    const storedUser = localStorage.getItem('user');

    if (!sessionId || !storedUser) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(storedUser);
    if (userData.role !== 'admin' && userData.role !== 'trainer') {
      router.push('/login');
      return;
    }

    // In development, verify and potentially restore session
    if (process.env.NODE_ENV === 'development') {
      fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, userData })
      })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          if (data.sessionId && data.sessionId !== sessionId) {
            // Session was restored with new ID
            localStorage.setItem('sessionId', data.sessionId);
          }
          setUser(data.user);
        } else {
          router.push('/login');
        }
        setLoading(false);
      })
      .catch(() => {
        // If verification fails, still allow access in development
        setUser(userData);
        setLoading(false);
      });
    } else {
      setUser(userData);
      setLoading(false);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('sessionId');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">Cooper Cricket AI</h1>
              <span className={`ml-3 px-2 py-1 text-xs font-medium rounded-full ${
                user?.role === 'admin' 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-orange-100 text-orange-800'
              }`}>
                {user?.role === 'admin' ? 'Admin Dashboard' : 'Trainer Dashboard'}
              </span>
            </div>
            <div className="flex items-center space-x-4">
              {user?.role === 'admin' && (
                <button
                  onClick={() => router.push('/analytics')}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Analytics
                </button>
              )}
              <span className="text-sm text-gray-600">
                Welcome, {user?.name || 'Staff Member'}
              </span>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Upload Section - Admin Only */}
          {user?.role === 'admin' && (
            <div className="bg-white rounded-lg shadow-sm border p-6 lg:col-span-3">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                📄 Upload Documents
              </h2>
              <p className="text-gray-600 mb-6">
                Upload Cooper Cricket documents to train the AI. Supported formats: PDF, TXT, MD, DOCX, RTF
              </p>
              <FileDrop />
            </div>
          )}
          
          {/* Trainer Info Section */}
          {user?.role === 'trainer' && (
            <div className="bg-white rounded-lg shadow-sm border p-6 lg:col-span-3">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                👨‍🏫 Trainer Dashboard
              </h2>
              <p className="text-gray-600 mb-6">
                As a trainer, you can review chat feedback and help improve the AI's responses. 
                You don't have access to upload documents or view analytics.
              </p>
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <h3 className="font-medium text-orange-900 mb-2">Your Permissions:</h3>
                <ul className="text-sm text-orange-800 space-y-1">
                  <li>✅ Review chat conversations and feedback</li>
                  <li>✅ Tag messages for improvement</li>
                  <li>✅ Access dashboard and chat interface</li>
                  <li>❌ Upload or delete documents</li>
                  <li>❌ View analytics and system metrics</li>
                </ul>
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-sm border p-6 lg:col-span-2">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              🚀 Quick Actions
            </h2>
            <div className="space-y-4">
              <button
                onClick={() => router.push('/chat')}
                className="w-full p-4 text-left bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <div className="flex items-center">
                  <div className="text-2xl mr-3">💬</div>
                  <div>
                    <div className="font-medium text-blue-900">Test Chat Interface</div>
                    <div className="text-sm text-blue-700">Try the AI with uploaded documents</div>
                  </div>
                </div>
              </button>
              
              {user?.role === 'admin' && (
                <button
                  onClick={() => router.push('/documents')}
                  className="w-full p-4 text-left bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">📚</div>
                    <div>
                      <div className="font-medium text-orange-900">Document Management</div>
                      <div className="text-sm text-orange-700">View, edit, and organize uploaded documents</div>
                    </div>
                  </div>
                </button>
              )}
              
              <button
                onClick={() => router.push('/chat-review')}
                className="w-full p-4 text-left bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors"
              >
                <div className="flex items-center">
                  <div className="text-2xl mr-3">📝</div>
                  <div>
                    <div className="font-medium text-purple-900">Chat Review & Feedback</div>
                    <div className="text-sm text-purple-700">Review conversations and tag feedback</div>
                  </div>
                </div>
              </button>
              
              {user?.role === 'admin' && (
                <>
                  <button
                    onClick={() => router.push('/users')}
                    className="w-full p-4 text-left bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                  >
                    <div className="flex items-center">
                      <div className="text-2xl mr-3">👥</div>
                      <div>
                        <div className="font-medium text-indigo-900">User Management</div>
                        <div className="text-sm text-indigo-700">Manage admin and trainer accounts</div>
                      </div>
                    </div>
                  </button>
                  
                  <button
                    onClick={() => window.open('/api/health', '_blank')}
                    className="w-full p-4 text-left bg-green-50 hover:bg-green-100 rounded-lg transition-colors"
                  >
                    <div className="flex items-center">
                      <div className="text-2xl mr-3">🔧</div>
                      <div>
                        <div className="font-medium text-green-900">System Health</div>
                        <div className="text-sm text-green-700">Check API status and database</div>
                      </div>
                    </div>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">
            📋 {user?.role === 'admin' ? 'Admin' : 'Trainer'} Instructions
          </h3>
          <div className="text-blue-800 space-y-2">
            {user?.role === 'admin' ? (
              <>
                <p>• Upload Cooper Cricket product specifications, FAQs, and documentation</p>
                <p>• The AI will learn from these documents to help customers</p>
                <p>• Test the chat interface to ensure documents are properly indexed</p>
                <p>• Monitor analytics to track system performance</p>
                <p>• Guests can only chat - they cannot upload documents</p>
              </>
            ) : (
              <>
                <p>• Review chat conversations and provide feedback on AI responses</p>
                <p>• Tag messages that need improvement or are inaccurate</p>
                <p>• Help train the AI by marking helpful and unhelpful responses</p>
                <p>• Focus on conversation quality and customer satisfaction</p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

