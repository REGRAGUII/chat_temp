import { Injectable, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { CreateChannelDto, SendMessageDto, JoinChannelDto } from './chat.types';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  // CHANNEL MANAGEMENT 

  async createChannel(dto: CreateChannelDto) {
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

  async getChannelById(channelId: number, userId: number) {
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

    if (!channel) throw new NotFoundException('Channel not found');

    // Check if user is a member
    const isMember = channel.members.some(m => m.userId === userId);
    if (!isMember && channel.type === 'PRIVATE') {
      throw new ForbiddenException('You are not a member of this channel');
    }

    return channel;
  }

  async joinChannel(dto: JoinChannelDto) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: dto.channelId },
    });

    if (!channel) throw new NotFoundException('Channel not found');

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
      throw new BadRequestException('Already a member of this channel');
    }

    // Check password for PROTECTED channels
    if (channel.type === 'PROTECTED' && channel.password) {
      if (!dto.password) {
        throw new BadRequestException('Password required');
      }
      const isValid = await bcrypt.compare(dto.password, channel.password);
      if (!isValid) {
        throw new ForbiddenException('Invalid password');
      }
    }

    // PRIVATE channels require invitation (not implemented here)
    if (channel.type === 'PRIVATE') {
      throw new ForbiddenException('Cannot join private channel without invitation');
    }

    return await this.prisma.channelMember.create({
      data: {
        userId: dto.userId,
        channelId: dto.channelId,
        role: 'MEMBER',
      },
    });
  }

  async leaveChannel(channelId: number, userId: number) {
    const member = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId,
          channelId,
        },
      },
    });

    if (!member) throw new NotFoundException('Not a member of this channel');

    if (member.role === 'OWNER') {
      throw new BadRequestException('Owner cannot leave. Transfer ownership or delete channel.');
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

  async sendMessage(dto: SendMessageDto) {
    // Check if user is a member
    const member = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId: dto.senderId,
          channelId: dto.channelId,
        },
      },
    });

    if (!member) throw new ForbiddenException('Not a member of this channel');

    // Check if user is muted
    const muted = await this.prisma.mutedChannel.findFirst({
      where: {
        userId: dto.senderId,
        channelId: dto.channelId,
        mutedUntil: { gt: new Date() },
      },
    });

    if (muted) throw new ForbiddenException('You are muted in this channel');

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

  async getMessages(channelId: number, userId: number, limit = 50) {
    // Check if user is a member
    const member = await this.prisma.channelMember.findUnique({
      where: {
        userId_channelId: {
          userId,
          channelId,
        },
      },
    });

    if (!member) throw new ForbiddenException('Not a member of this channel');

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

  async blockUser(blockerId: number, blockedId: number) {
    if (blockerId === blockedId) {
      throw new BadRequestException('Cannot block yourself');
    }

    return await this.prisma.blockedUser.create({
      data: {
        blockerId,
        blockedId,
      },
    });
  }

  async unblockUser(blockerId: number, blockedId: number) {
    return await this.prisma.blockedUser.delete({
      where: {
        blockerId_blockedId: {
          blockerId,
          blockedId,
        },
      },
    });
  }

  async muteUser(channelId: number, userId: number, duration: number) {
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

  async createDirectMessage(user1Id: number, user2Id: number) {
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

  async getUserChannels(userId: number) {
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
}