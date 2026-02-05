import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
export declare class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private chatService;
    server: Server;
    constructor(chatService: ChatService);
    handleConnection(client: Socket): void;
    handleDisconnect(client: Socket): void;
    handleAuthenticate(client: Socket, data: {
        userId: number;
    }): Promise<void>;
    handleCreateChannel(client: Socket, data: {
        name: string;
        type: string;
        password?: string;
    }): Promise<void>;
    handleJoinChannel(client: Socket, data: {
        channelId: number;
        password?: string;
    }): Promise<void>;
    handleLeaveChannel(client: Socket, data: {
        channelId: number;
    }): Promise<void>;
    handleGetChannels(client: Socket): Promise<void>;
    handleSendMessage(client: Socket, data: {
        channelId: number;
        content: string;
    }): Promise<void>;
    handleGetMessages(client: Socket, data: {
        channelId: number;
        limit?: number;
    }): Promise<void>;
    handleTyping(client: Socket, data: {
        channelId: number;
        isTyping: boolean;
    }): void;
    handleCreateDM(client: Socket, data: {
        targetUserId: number;
    }): Promise<void>;
    handleBlockUser(client: Socket, data: {
        blockedUserId: number;
    }): Promise<void>;
    handleUnblockUser(client: Socket, data: {
        blockedUserId: number;
    }): Promise<void>;
}
