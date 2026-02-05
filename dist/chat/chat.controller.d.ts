import { ChatService } from './chat.service';
export declare class ChatController {
    private readonly chatService;
    constructor(chatService: ChatService);
    getChannels(): Promise<{
        id: number;
        name: string;
        type: string;
        memberCount: number;
        hasPassword: boolean;
    }[]>;
    getChannel(channelId: number, userId: number): Promise<{
        members: ({
            user: {
                id: number;
                username: string;
                avatar: string | null;
            };
        } & {
            role: string;
            joinedAt: Date;
            userId: number;
            channelId: number;
        })[];
    } & {
        name: string;
        type: string;
        password: string | null;
        createdAt: Date;
        id: number;
        ownerId: number;
    }>;
    createChannel(dto: any): Promise<{
        name: string;
        type: string;
        password: string | null;
        createdAt: Date;
        id: number;
        ownerId: number;
    }>;
    joinChannel(channelId: number, dto: {
        userId: number;
        password?: string;
    }): Promise<{
        role: string;
        joinedAt: Date;
        userId: number;
        channelId: number;
    }>;
    leaveChannel(channelId: number, dto: {
        userId: number;
    }): Promise<{
        role: string;
        joinedAt: Date;
        userId: number;
        channelId: number;
    }>;
    getMessages(channelId: number, userId: number, limit?: number): Promise<({
        sender: {
            id: number;
            username: string;
            avatar: string | null;
        };
    } & {
        createdAt: Date;
        id: number;
        channelId: number;
        content: string;
        senderId: number;
    })[]>;
    sendMessage(dto: any): Promise<{
        sender: {
            id: number;
            username: string;
            avatar: string | null;
        };
    } & {
        createdAt: Date;
        id: number;
        channelId: number;
        content: string;
        senderId: number;
    }>;
    createDM(dto: {
        user1Id: number;
        user2Id: number;
    }): Promise<{
        name: string;
        type: string;
        password: string | null;
        createdAt: Date;
        id: number;
        ownerId: number;
    }>;
    getUserChannels(userId: number): Promise<({
        members: ({
            user: {
                id: number;
                username: string;
                avatar: string | null;
            };
        } & {
            role: string;
            joinedAt: Date;
            userId: number;
            channelId: number;
        })[];
    } & {
        name: string;
        type: string;
        password: string | null;
        createdAt: Date;
        id: number;
        ownerId: number;
    })[]>;
    blockUser(dto: {
        blockerId: number;
        blockedId: number;
    }): Promise<{
        blockerId: number;
        blockedId: number;
    }>;
    unblockUser(dto: {
        blockerId: number;
        blockedId: number;
    }): Promise<{
        blockerId: number;
        blockedId: number;
    }>;
    muteUser(dto: {
        channelId: number;
        userId: number;
        duration: number;
    }): Promise<{
        userId: number;
        channelId: number;
        mutedUntil: Date;
    }>;
}
