'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface AnalyticsData {
  period: string;
  totalChats: number;
  dailyChats: Array<{
    date: string;
    count: number;
    staff_count: number;
    guest_count: number;
  }>;
  successRate: {
    positive: number;
    negative: number;
    total: number;
    percentage: number;
  };
  topQueries: Array<{
    query: string;
    frequency: number;
    user_type: string;
  }>;
}

interface FeedbackBreakdown {
  tag: string;
  count: number;
  percentage: number;
}

interface KnowledgeGap {
  query: string;
  frequency: number;
  user_type: string;
  created_at?: string;
  feedback_tag?: string;
  feedback_note?: string;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [feedbackData, setFeedbackData] = useState<FeedbackBreakdown[]>([]);
  const [gapsData, setGapsData] = useState<{ unansweredQueries: KnowledgeGap[]; flaggedMessages: KnowledgeGap[] } | null>(null);
  const [period, setPeriod] = useState('7d');
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const router = useRouter();

  const fetchAnalytics = async (period: string, type: string = 'overview') => {
    try {
      setLoading(true);
      const response = await fetch(`/api/analytics?period=${period}&type=${type}`);
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return await response.json();
    } catch (error) {
      console.error('Error fetching analytics:', error);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check authentication
    const sessionId = localStorage.getItem('sessionId');
    const storedUser = localStorage.getItem('user');

    if (!sessionId || !storedUser) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(storedUser);
    if (userData.role !== 'staff') {
      router.push('/login');
      return;
    }

    setUser(userData);
    setAuthLoading(false);
  }, [router]);

  useEffect(() => {
    if (!authLoading && user) {
      const loadData = async () => {
        const [overview, success, gaps] = await Promise.all([
          fetchAnalytics(period, 'overview'),
          fetchAnalytics(period, 'success'),
          fetchAnalytics(period, 'gaps')
        ]);
        
        if (overview) setData(overview);
        if (success) setFeedbackData(success.feedbackBreakdown);
        if (gaps) setGapsData(gaps);
      };

      loadData();
    }
  }, [period, authLoading, user]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getSuccessColor = (percentage: number) => {
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getFeedbackColor = (tag: string) => {
    switch (tag) {
      case 'Perfect': return 'bg-green-100 text-green-800';
      case 'Helpful': return 'bg-blue-100 text-blue-800';
      case 'Needs Fix': return 'bg-red-100 text-red-800';
      case 'Missed Intent': return 'bg-orange-100 text-orange-800';
      case 'Inaccurate': return 'bg-red-100 text-red-800';
      case 'Unhelpful': return 'bg-gray-100 text-gray-800';
      case 'Off-topic': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">Cooper Cricket AI</h1>
              <span className="ml-3 px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                Analytics Dashboard
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/dashboard')}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Dashboard
              </button>
              <span className="text-sm text-gray-600">
                Welcome, {user?.name || 'Staff Member'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Conversation Analytics</h1>
            <p className="text-gray-600">Monitor chat performance and identify knowledge gaps</p>
          </div>
          <select 
            value={period} 
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
        </div>

        <div className="space-y-6">
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button 
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'overview' 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </button>
            <button 
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'success' 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              onClick={() => setActiveTab('success')}
            >
              Success Rate
            </button>
            <button 
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'gaps' 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              onClick={() => setActiveTab('gaps')}
            >
              Knowledge Gaps
            </button>
          </div>

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Chats</p>
                      <p className="text-2xl font-bold">{data?.totalChats || 0}</p>
                      <p className="text-xs text-gray-500">
                        {period === '7d' ? 'Last 7 days' : period === '30d' ? 'Last 30 days' : 'Last 90 days'}
                      </p>
                    </div>
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="text-blue-600">💬</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Success Rate</p>
                      <p className={`text-2xl font-bold ${getSuccessColor(data?.successRate.percentage || 0)}`}>
                        {data?.successRate.percentage || 0}%
                      </p>
                      <p className="text-xs text-gray-500">
                        {data?.successRate.positive || 0} positive / {data?.successRate.total || 0} total
                      </p>
                    </div>
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <span className="text-green-600">📈</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Staff Chats</p>
                      <p className="text-2xl font-bold">
                        {data?.dailyChats.reduce((sum, day) => sum + day.staff_count, 0) || 0}
                      </p>
                      <p className="text-xs text-gray-500">Internal usage</p>
                    </div>
                    <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                      <span className="text-purple-600">👥</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Guest Chats</p>
                      <p className="text-2xl font-bold">
                        {data?.dailyChats.reduce((sum, day) => sum + day.guest_count, 0) || 0}
                      </p>
                      <p className="text-xs text-gray-500">Customer usage</p>
                    </div>
                    <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                      <span className="text-orange-600">👤</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold mb-4">Daily Chat Activity</h3>
                <p className="text-sm text-gray-600 mb-4">Chat volume over time</p>
                <div className="space-y-3">
                  {data?.dailyChats.map((day, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <span className="text-gray-500">🕐</span>
                        <span className="font-medium">{formatDate(day.date)}</span>
                      </div>
                      <div className="flex items-center space-x-4">
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                          {day.staff_count} staff
                        </span>
                        <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs rounded-full">
                          {day.guest_count} guest
                        </span>
                        <span className="font-bold">{day.count} total</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold mb-4">Common Unanswered Queries</h3>
                <p className="text-sm text-gray-600 mb-4">Questions that appear frequently without positive feedback</p>
                <div className="space-y-3">
                  {data?.topQueries.slice(0, 5).map((query, index) => (
                    <div key={index} className="flex items-start justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{query.query}</p>
                        <span className="inline-block px-2 py-1 bg-gray-100 text-gray-800 text-xs rounded-full mt-1">
                          {query.user_type} • {query.frequency} times
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'success' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold mb-4">Feedback Breakdown</h3>
                <p className="text-sm text-gray-600 mb-4">Distribution of feedback tags</p>
                <div className="space-y-4">
                  {feedbackData.map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <span className={`px-2 py-1 text-xs rounded-full ${getFeedbackColor(item.tag)}`}>
                          {item.tag}
                        </span>
                        <span className="font-medium">{item.count} responses</span>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold">{item.percentage}%</div>
                        <div className="w-32 bg-gray-200 rounded-full h-2 mt-1">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ width: `${item.percentage}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'gaps' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Unanswered Queries</h3>
                  <p className="text-sm text-gray-600 mb-4">Questions that need better answers</p>
                  <div className="space-y-3">
                    {gapsData?.unansweredQueries.slice(0, 10).map((query, index) => (
                      <div key={index} className="p-3 border rounded-lg">
                        <p className="text-sm font-medium mb-2">{query.query}</p>
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs rounded-full">
                            {query.user_type}
                          </span>
                          <span className="text-xs text-gray-500">
                            {query.frequency} times
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4">Flagged Messages</h3>
                  <p className="text-sm text-gray-600 mb-4">Messages that received negative feedback</p>
                  <div className="space-y-3">
                    {gapsData?.flaggedMessages.slice(0, 10).map((message, index) => (
                      <div key={index} className="p-3 border rounded-lg">
                        <p className="text-sm font-medium mb-2">{message.query}</p>
                        <div className="flex items-center justify-between">
                          <span className={`px-2 py-1 text-xs rounded-full ${getFeedbackColor(message.feedback_tag || '')}`}>
                            {message.feedback_tag}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(message.created_at || '')}
                          </span>
                        </div>
                        {message.feedback_note && (
                          <p className="text-xs text-gray-600 mt-2 italic">
                            Note: {message.feedback_note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}