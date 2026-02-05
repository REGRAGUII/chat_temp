"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const bcrypt = __importStar(require("bcryptjs"));
let ChatService = class ChatService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    // ========== CHANNEL MANAGEMENT ==========
    async createChannel(dto) {
        // Hash password if it's a protected channel
        let hashedPassword = null;
        if (dto.type === 'PROTECTED' && dto.password) {
            hashedPassword = await bcrypt.hash(dto.password, 10);
        }
        const channel = await this.prisma.channel.create({
            data: {
                name: dto.name,
                type: dto.type,
                password: hashedPassword,
                ownerId: dto.ownerId,
            },
        });
        // Automatically add owner as OWNER member
        await this.prisma.channelMember.create({
            data: {
                userId: dto.ownerId,
                channelId: channel.id,
                role: 'OWNER',
            },
        });
        return channel;
    }
    async getChannels() {
        const channels = await this.prisma.channel.findMany({
            where: {
                type: { in: ['PUBLIC', 'PROTECTED'] }, // Don't show PRIVATE or DIRECT in list
            },
            include: {
                members: true,
            },
        });
        return channels.map(channel => ({
            id: channel.id,
            name: channel.name,
            type: channel.type,
            memberCount: channel.members.length,
            hasPassword: !!channel.password,
        }));
    }
    async getChannelById(channelId, userId) {
        const channel = await this.prisma.channel.findUnique({
            where: { id: channelId },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                                avatar: true,
                            },
                        },
                    },
                },
            },
        });
        if (!channel)
            throw new common_1.NotFoundException('Channel not found');
        // Check if user is a member
        const isMember = channel.members.some(m => m.userId === userId);
        if (!isMember && channel.type === 'PRIVATE') {
            throw new common_1.ForbiddenException('You are not a member of this channel');
        }
        return channel;
    }
    async joinChannel(dto) {
        const channel = await this.prisma.channel.findUnique({
            where: { id: dto.channelId },
        });
        if (!channel)
            throw new common_1.NotFoundException('Channel not found');
        // Check if already a member
        const existingMember = await this.prisma.channelMember.findUnique({
            where: {
                userId_channelId: {
                    userId: dto.userId,
                    channelId: dto.channelId,
                },
            },
        });
        if (existingMember) {
            throw new common_1.BadRequestException('Already a member of this channel');
        }
        // Check password for PROTECTED channels
        if (channel.type === 'PROTECTED' && channel.password) {
            if (!dto.password) {
                throw new common_1.BadRequestException('Password required');
            }
            const isValid = await bcrypt.compare(dto.password, channel.password);
            if (!isValid) {
                throw new common_1.ForbiddenException('Invalid password');
            }
        }
        // PRIVATE channels require invitation (not implemented here)
        if (channel.type === 'PRIVATE') {
            throw new common_1.ForbiddenException('Cannot join private channel without invitation');
        }
        return await this.prisma.channelMember.create({
            data: {
                userId: dto.userId,
                channelId: dto.channelId,
                role: 'MEMBER',
            },
        });
    }
    async leaveChannel(channelId, userId) {
        const member = await this.prisma.channelMember.findUnique({
            where: {
                userId_channelId: {
                    userId,
                    channelId,
                },
            },
        });
        if (!member)
            throw new common_1.NotFoundException('Not a member of this channel');
        if (member.role === 'OWNER') {
            throw new common_1.BadRequestException('Owner cannot leave. Transfer ownership or delete channel.');
        }
        return await this.prisma.channelMember.delete({
            where: {
                userId_channelId: {
                    userId,
                    channelId,
                },
            },
        });
    }
    // ========== MESSAGING ==========
    async sendMessage(dto) {
        // Check if user is a member
        const member = await this.prisma.channelMember.findUnique({
            where: {
                userId_channelId: {
                    userId: dto.senderId,
                    channelId: dto.channelId,
                },
            },
        });
        if (!member)
            throw new common_1.ForbiddenException('Not a member of this channel');
        // Check if user is muted
        const muted = await this.prisma.mutedChannel.findFirst({
            where: {
                userId: dto.senderId,
                channelId: dto.channelId,
                mutedUntil: { gt: new Date() },
            },
        });
        if (muted)
            throw new common_1.ForbiddenException('You are muted in this channel');
        return await this.prisma.message.create({
            data: {
                content: dto.content,
                senderId: dto.senderId,
                channelId: dto.channelId,
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatar: true,
                    },
                },
            },
        });
    }
    async getMessages(channelId, userId, limit = 50) {
        // Check if user is a member
        const member = await this.prisma.channelMember.findUnique({
            where: {
                userId_channelId: {
                    userId,
                    channelId,
                },
            },
        });
        if (!member)
            throw new common_1.ForbiddenException('Not a member of this channel');
        // Get blocked users to filter their messages
        const blockedUsers = await this.prisma.blockedUser.findMany({
            where: { blockerId: userId },
            select: { blockedId: true },
        });
        const blockedIds = blockedUsers.map(b => b.blockedId);
        return await this.prisma.message.findMany({
            where: {
                channelId,
                senderId: { notIn: blockedIds },
            },
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatar: true,
                    },
                },
            },
        });
    }
    // ========== USER MANAGEMENT ==========
    async blockUser(blockerId, blockedId) {
        if (blockerId === blockedId) {
            throw new common_1.BadRequestException('Cannot block yourself');
        }
        return await this.prisma.blockedUser.create({
            data: {
                blockerId,
                blockedId,
            },
        });
    }
    async unblockUser(blockerId, blockedId) {
        return await this.prisma.blockedUser.delete({
            where: {
                blockerId_blockedId: {
                    blockerId,
                    blockedId,
                },
            },
        });
    }
    async muteUser(channelId, userId, duration) {
        const mutedUntil = new Date(Date.now() + duration * 60 * 1000); // duration in minutes
        return await this.prisma.mutedChannel.upsert({
            where: {
                userId_channelId: {
                    userId,
                    channelId,
                },
            },
            create: {
                userId,
                channelId,
                mutedUntil,
            },
            update: {
                mutedUntil,
            },
        });
    }
    // ========== DIRECT MESSAGES ==========
    async createDirectMessage(user1Id, user2Id) {
        // Check if DM already exists
        const existingDM = await this.prisma.channel.findFirst({
            where: {
                type: 'DIRECT',
                members: {
                    every: {
                        userId: { in: [user1Id, user2Id] },
                    },
                },
            },
            include: {
                members: true,
            },
        });
        if (existingDM && existingDM.members.length === 2) {
            return existingDM;
        }
        // Create new DM channel
        const dmChannel = await this.prisma.channel.create({
            data: {
                name: `DM_${user1Id}_${user2Id}`,
                type: 'DIRECT',
                ownerId: user1Id,
            },
        });
        // Add both users as members
        await this.prisma.channelMember.createMany({
            data: [
                { userId: user1Id, channelId: dmChannel.id, role: 'MEMBER' },
                { userId: user2Id, channelId: dmChannel.id, role: 'MEMBER' },
            ],
        });
        return dmChannel;
    }
    async getUserChannels(userId) {
        const memberships = await this.prisma.channelMember.findMany({
            where: { userId },
            include: {
                channel: {
                    include: {
                        members: {
                            include: {
                                user: {
                                    select: {
                                        id: true,
                                        username: true,
                                        avatar: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        return memberships.map(m => m.channel);
    }
};
exports.ChatService = ChatService;
exports.ChatService = ChatService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ChatService);
