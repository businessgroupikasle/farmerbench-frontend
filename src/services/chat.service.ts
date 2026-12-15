import { apiClient } from './api';
import { Product } from '@formerbench/shared';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: Product[];
  timestamp: string;
  isError?: boolean;
}

export interface ChatApiResponse {
  reply: string;
  products: Product[];
  success?: boolean;
  providerUsed?: string;
}

export const chatService = {
  async sendMessage(
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = []
  ): Promise<ChatApiResponse> {
    // AI replies can take longer than ordinary API calls; the server falls back to a
    // rule-based answer after ~12s, so 30s leaves room without hanging the chat.
    const res: any = await apiClient.post(
      '/chat',
      {
        message,
        history,
      },
      { timeout: 30000 }
    );

    return {
      reply: res.reply || res.data?.reply || '',
      products: res.products || res.data?.products || [],
      providerUsed: res.providerUsed || res.data?.providerUsed,
    };
  },
};
