export interface ChatMetadata {
  userId: string;
  aiAgentId: string;
  status: 'active' | 'ended';
  createdAt: number;
  lastMessageAt: number;
}

export interface ChatMessage {
  sender: 'user' | 'ai';
  message: string;
  timestamp: number;
}

export interface ActiveChatMetadata {
  chatId: string;
  userId: string;
  lastMessageAt: number;
  status: 'active' | 'ended';
}
