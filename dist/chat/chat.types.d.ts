export interface CreateChannelDto {
    name: string;
    type: 'PUBLIC' | 'PRIVATE' | 'PROTECTED' | 'DIRECT';
    password?: string;
    ownerId: number;
}
export interface SendMessageDto {
    content: string;
    channelId: number;
    senderId: number;
}
export interface JoinChannelDto {
    channelId: number;
    userId: number;
    password?: string;
}
export interface MessageResponse {
    id: number;
    content: string;
    senderId: number;
    senderUsername: string;
    channelId: number;
    createdAt: Date;
}
export interface ChannelResponse {
    id: number;
    name: string;
    type: string;
    memberCount: number;
    hasPassword: boolean;
}
export interface TypingIndicator {
    channelId: number;
    userId: number;
    username: string;
}
