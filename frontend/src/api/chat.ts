import api from './client';
import { appConfig } from '../config';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
}

export const chatApi = {
  listConversations: async (): Promise<ChatConversation[]> => {
    const { data: response } = await api.get('/chat/conversations');
    return response.data;
  },

  getMessages: async (conversationId: string): Promise<ChatMessage[]> => {
    const { data: response } = await api.get(`/chat/conversations/${conversationId}/messages`);
    return response.data;
  },

  send: async (
    content: string,
    conversationId?: string
  ): Promise<{ conversationId: string; userMessage: ChatMessage; reply: ChatMessage }> => {
    const { data: response } = await api.post(
      '/chat/messages',
      { content, conversationId },
      { timeout: appConfig.chatTimeoutMs }
    );
    return response.data;
  },

  deleteConversation: async (id: string): Promise<void> => {
    await api.delete(`/chat/conversations/${id}`);
  },

  clearAll: async (): Promise<void> => {
    await api.delete('/chat/conversations');
  },
};