'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [role, setRole] = useState<'guest' | 'trainer' | 'admin'>('guest');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          username: role !== 'guest' ? username : undefined,
          password: role !== 'guest' ? password : undefined,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Store session in localStorage
        localStorage.setItem('sessionId', data.sessionId);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        // Redirect based on role
        if (data.user.role === 'admin' || data.user.role === 'trainer') {
          router.push('/dashboard');
        } else {
          router.push('/chat');
        }
      } else {
        setError(data.error || 'Login failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Cooper Cricket AI</h1>
          <p className="text-gray-600">Choose your access level</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          {/* Role Selection */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-700">Access Level</label>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setRole('guest')}
                className={`p-3 rounded-lg border-2 transition-colors ${
                  role === 'guest'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-center">
                  <div className="text-lg font-semibold">Guest</div>
                  <div className="text-xs text-gray-500">Chat only</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setRole('trainer')}
                className={`p-3 rounded-lg border-2 transition-colors ${
                  role === 'trainer'
                    ? 'border-orange-500 bg-orange-50 text-orange-700'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-center">
                  <div className="text-lg font-semibold">Trainer</div>
                  <div className="text-xs text-gray-500">Review feedback, no upload</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`p-3 rounded-lg border-2 transition-colors ${
                  role === 'admin'
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-center">
                  <div className="text-lg font-semibold">Admin</div>
                  <div className="text-xs text-gray-500">Full access</div>
                </div>
              </button>
            </div>
          </div>

          {/* Authenticated User Credentials */}
          {role !== 'guest' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:border-transparent ${
                    role === 'admin' ? 'focus:ring-green-500' : 'focus:ring-orange-500'
                  }`}
                  placeholder="Enter username"
                  required
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:border-transparent ${
                    role === 'admin' ? 'focus:ring-green-500' : 'focus:ring-orange-500'
                  }`}
                  placeholder="Enter password"
                  required
                />
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-colors ${
              role === 'admin'
                ? 'bg-green-600 hover:bg-green-700 disabled:bg-green-400'
                : role === 'trainer'
                ? 'bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400'
                : 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400'
            }`}
          >
            {loading 
              ? 'Signing in...' 
              : role === 'admin' 
                ? 'Admin Login' 
                : role === 'trainer'
                ? 'Trainer Login'
                : 'Continue as Guest'
            }
          </button>
        </form>

        {/* Demo Credentials */}
        {role !== 'guest' && (
          <div className="mt-6 p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-600 text-center">
              <strong>Demo Credentials:</strong><br />
              {role === 'admin' && (
                <>Username: <code>admin</code><br />Password: <code>cooper2024</code></>
              )}
              {role === 'trainer' && (
                <>Username: <code>trainer</code><br />Password: <code>trainer2024</code></>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

