import { PrismaService } from '../prisma/prisma.service';
import { CreateChannelDto, SendMessageDto, JoinChannelDto } from './chat.types';
export declare class ChatService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    createChannel(dto: CreateChannelDto): Promise<{
        name: string;
        type: string;
        password: string | null;
        createdAt: Date;
        id: number;
        ownerId: number;
    }>;
    getChannels(): Promise<{
        id: number;
        name: string;
        type: string;
        memberCount: number;
        hasPassword: boolean;
    }[]>;
    getChannelById(channelId: number, userId: number): Promise<{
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
    joinChannel(dto: JoinChannelDto): Promise<{
        role: string;
        joinedAt: Date;
        userId: number;
        channelId: number;
    }>;
    leaveChannel(channelId: number, userId: number): Promise<{
        role: string;
        joinedAt: Date;
        userId: number;
        channelId: number;
    }>;
    sendMessage(dto: SendMessageDto): Promise<{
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
    blockUser(blockerId: number, blockedId: number): Promise<{
        blockerId: number;
        blockedId: number;
    }>;
    unblockUser(blockerId: number, blockedId: number): Promise<{
        blockerId: number;
        blockedId: number;
    }>;
    muteUser(channelId: number, userId: number, duration: number): Promise<{
        userId: number;
        channelId: number;
        mutedUntil: Date;
    }>;
    createDirectMessage(user1Id: number, user2Id: number): Promise<{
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
}
