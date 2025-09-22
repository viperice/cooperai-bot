'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Conversation {
  id: string;
  title: string;
  user_type: string;
  created_at: string;
  is_reviewed: boolean;
  message_count: number;
  pending_messages: number;
  flagged_messages: number;
}

interface Message {
  id: string;
  role: string;
  content: string;
  created_at: string;
  is_flagged?: boolean;
  review_status?: string;
  feedback_tag?: string;
  feedback_note?: string;
  staff_reviewer?: string;
}

export default function ChatReviewPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const router = useRouter();

  useEffect(() => {
    fetchConversations();
  }, [statusFilter]);

  const fetchConversations = async () => {
    try {
      const response = await fetch(`/api/chat-review?status=${statusFilter}`);
      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (error) {
      console.error('Failed to fetch conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConversationDetails = async (conversationId: string) => {
    try {
      // Try the simple endpoint first
      let response = await fetch(`/api/chat-review/simple?id=${conversationId}`);
      let data = await response.json();
      
      // If no messages, try the test-db endpoint as fallback
      if (!data.messages || data.messages.length === 0) {
        console.log('Trying fallback endpoint...');
        response = await fetch(`/api/test-db`);
        data = await response.json();
        
        // Filter messages for this conversation
        const conversationMessages = (data.messages || []).filter((msg: any) => 
          msg.conversation_id === conversationId
        );
        
        data.messages = conversationMessages;
      }
      
      console.log('Conversation details:', data); // Debug log
      
      // Ensure messages have default values for status and feedback
      const messagesWithDefaults = (data.messages || []).map((msg: any) => {
        // Check localStorage for any saved feedback
        const feedbackKey = `feedback_${msg.id}`;
        const savedFeedback = localStorage.getItem(feedbackKey);
        let feedbackData = null;
        
        if (savedFeedback) {
          try {
            feedbackData = JSON.parse(savedFeedback);
          } catch (e) {
            console.warn('Failed to parse saved feedback:', e);
          }
        }

        return {
          ...msg,
          review_status: msg.review_status || (statusFilter === 'reviewed' ? 'approved' : 'pending'),
          is_flagged: msg.is_flagged || false,
          feedback_tag: msg.feedback_tag || feedbackData?.tag || null,
          feedback_note: msg.feedback_note || feedbackData?.note || null,
          staff_reviewer: msg.staff_reviewer || null
        };
      });
      
      setMessages(messagesWithDefaults);
      setSelectedConversation(conversationId);
    } catch (error) {
      console.error('Failed to fetch conversation details:', error);
    }
  };

  const addFeedback = async (messageId: string, tag: string, note: string) => {
    try {
      console.log('Adding feedback:', { messageId, tag, note }); // Debug log
      
      // Update local state immediately for better UX
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { ...msg, feedback_tag: tag, feedback_note: note }
            : msg
        )
      );

      // Store in localStorage as backup
      const feedbackKey = `feedback_${messageId}`;
      localStorage.setItem(feedbackKey, JSON.stringify({ tag, note, timestamp: Date.now() }));

      // Try to update the database
      try {
        const response = await fetch('/api/chat-review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_feedback',
            feedback: {
              messageId,
              tag,
              note,
              staffReviewer: 'Staff Member' // In production, get from session
            }
          })
        });
        
        if (response.ok) {
          const result = await response.json();
          console.log('Feedback saved successfully:', result);
          // Clear localStorage backup since it's now saved to database
          localStorage.removeItem(feedbackKey);
        } else {
          const error = await response.json();
          console.warn('Feedback API failed:', error);
          // Still keep the local state even if API fails
        }
      } catch (apiError) {
        console.warn('Feedback API error:', apiError);
        // Keep the local state even if API fails
      }
      
    } catch (error) {
      console.error('Failed to add feedback:', error);
    }
  };

  const updateMessageStatus = async (messageId: string, status: string) => {
    try {
      // Update local state immediately for better UX
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { ...msg, review_status: status }
            : msg
        )
      );

      // Try to update the database (but don't refresh if it fails)
      try {
        await fetch('/api/chat-review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_message_status',
            feedback: { messageId, status }
          })
        });
      } catch (apiError) {
        console.warn('Status API error, but keeping local state:', apiError);
        // Don't revert the local state - keep the status visible
      }
      
    } catch (error) {
      console.error('Failed to update message status:', error);
      // Don't revert the local state - keep the status visible
    }
  };

  const markConversationReviewed = async (conversationId: string) => {
    try {
      // Mark conversation as reviewed
      await fetch('/api/chat-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_reviewed',
          conversationId
        })
      });
      
      // Update all messages in this conversation to "approved" status
      const messageIds = messages.map(msg => msg.id);
      for (const messageId of messageIds) {
        await fetch('/api/chat-review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_message_status',
            feedback: { messageId, status: 'approved' }
          })
        });
      }
      
      // Update local state to reflect the changes
      setMessages(prevMessages => 
        prevMessages.map(msg => ({ ...msg, review_status: 'approved' }))
      );
      
      fetchConversations();
    } catch (error) {
      console.error('Failed to mark conversation as reviewed:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading conversations...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Chat Review & Feedback</h1>
              <span className="ml-3 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                Staff Dashboard
              </span>
            </div>
            <button
              onClick={() => router.push('/dashboard')}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Conversations List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Conversations</h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setStatusFilter('pending')}
                    className={`px-3 py-1 text-xs rounded-full ${
                      statusFilter === 'pending' 
                        ? 'bg-yellow-100 text-yellow-800' 
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    Pending
                  </button>
                  <button
                    onClick={() => setStatusFilter('reviewed')}
                    className={`px-3 py-1 text-xs rounded-full ${
                      statusFilter === 'reviewed' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    Reviewed
                  </button>
                </div>
              </div>
              
              <div className="space-y-3">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => fetchConversationDetails(conv.id)}
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      selectedConversation === conv.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-medium text-gray-900 truncate">
                        {conv.title || 'Untitled Conversation'}
                      </h3>
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        conv.user_type === 'staff' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {conv.user_type}
                      </span>
                    </div>
                    <div className="text-sm text-gray-500 mb-2">
                      {new Date(conv.created_at).toLocaleDateString()}
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{conv.message_count} messages</span>
                      {conv.pending_messages > 0 && (
                        <span className="text-yellow-600">{conv.pending_messages} pending</span>
                      )}
                      {conv.flagged_messages > 0 && (
                        <span className="text-red-600">{conv.flagged_messages} flagged</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Messages Review */}
          <div className="lg:col-span-2">
            {selectedConversation ? (
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-lg font-semibold text-gray-900">Message Review</h2>
                  <button
                    onClick={() => markConversationReviewed(selectedConversation)}
                    className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Mark as Reviewed
                  </button>
                </div>
                
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`p-6 border rounded-lg mb-4 ${
                        message.role === 'user' 
                          ? 'bg-blue-50 border-blue-200' 
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          message.role === 'user' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {message.role}
                        </span>
                        <div className="flex space-x-2">
                          <select
                            value={message.review_status || 'pending'}
                            onChange={(e) => updateMessageStatus(message.id, e.target.value)}
                            className="text-xs border rounded px-2 py-1"
                          >
                            <option value="pending">Pending</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="approved">Approved</option>
                            <option value="needs_attention">Needs Attention</option>
                          </select>
                        </div>
                      </div>
                      
                      <div className="text-gray-900 mb-3 whitespace-pre-wrap prose prose-sm max-w-none">
                        {message.role === 'assistant' ? (
                          <div dangerouslySetInnerHTML={{ 
                            __html: message.content
                              .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                              .replace(/\*(.*?)\*/g, '<em>$1</em>')
                              .replace(/\n/g, '<br/>')
                          }} />
                        ) : (
                          message.content
                        )}
                      </div>
                      
                      <div className="text-xs text-gray-500 mb-3">
                        {new Date(message.created_at).toLocaleString()}
                      </div>
                      
                      {/* Feedback Section */}
                      <div className="border-t pt-4 mt-4">
                        <div className="flex flex-wrap gap-2 mb-3">
                          {['Perfect', 'Needs Fix', 'Inaccurate', 'Helpful', 'Unhelpful', 'Off-topic'].map((tag) => (
                            <button
                              key={tag}
                              onClick={() => addFeedback(message.id, tag, '')}
                              className={`px-3 py-1 text-xs rounded-full transition-colors font-medium ${
                                message.feedback_tag === tag
                                  ? 'bg-blue-500 text-white border border-blue-600 shadow-md'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-300'
                              }`}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                        
                        {message.feedback_tag && (
                          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-green-900">✅ Feedback Applied:</span>
                              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full font-medium">
                                {message.feedback_tag}
                              </span>
                            </div>
                            {message.feedback_note && (
                              <div className="text-green-800 text-sm">
                                {message.feedback_note}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-sm border p-6 text-center">
                <div className="text-gray-500">
                  <div className="text-4xl mb-4">💬</div>
                  <p>Select a conversation to review messages and add feedback</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
