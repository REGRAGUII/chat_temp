
import {
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  SubscribeMessage,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

const userSockets = new Map<number, string>(); // userId -> socketId
const socketUsers = new Map<string, number>(); // socketId -> userId

@WebSocketGateway({ cors: true, namespace: '/chat' })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(private chatService: ChatService) {}


  handleConnection(client: Socket) {
    console.log(`Chat client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    const userId = socketUsers.get(client.id);
    if (userId) {
      userSockets.delete(userId);
      socketUsers.delete(client.id);
      console.log(`User ${userId} disconnected from chat`);
    }
  }


  @SubscribeMessage('authenticate')
  async handleAuthenticate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: number },
  ) {
    const { userId } = data;

    userSockets.set(userId, client.id);
    socketUsers.set(client.id, userId);

    // Get user's channels and join them
    const channels = await this.chatService.getUserChannels(userId);
    channels.forEach(channel => {
      client.join(`channel_${channel.id}`);
    });

    client.emit('authenticated', { success: true });
    console.log(`User ${userId} authenticated in chat`);
  }

  // ========== CHANNEL EVENTS ==========

  @SubscribeMessage('createChannel')
  async handleCreateChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { name: string; type: string; password?: string },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      const channel = await this.chatService.createChannel({
        ...data,
        type: data.type as any,
        ownerId: userId,
      });

      client.join(`channel_${channel.id}`);
      client.emit('channelCreated', channel);
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  @SubscribeMessage('joinChannel')
  async handleJoinChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: number; password?: string },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      await this.chatService.joinChannel({
        channelId: data.channelId,
        userId,
        password: data.password,
      });

      client.join(`channel_${data.channelId}`);

      // Notify channel members
      this.server.to(`channel_${data.channelId}`).emit('userJoined', {
        channelId: data.channelId,
        userId,
      });

      client.emit('channelJoined', { channelId: data.channelId });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  @SubscribeMessage('leaveChannel')
  async handleLeaveChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: number },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) return;

      await this.chatService.leaveChannel(data.channelId, userId);

      client.leave(`channel_${data.channelId}`);

      // Notify channel members
      this.server.to(`channel_${data.channelId}`).emit('userLeft', {
        channelId: data.channelId,
        userId,
      });

      client.emit('channelLeft', { channelId: data.channelId });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  @SubscribeMessage('getChannels')
  async handleGetChannels(@ConnectedSocket() client: Socket) {
    try {
      const channels = await this.chatService.getChannels();
      client.emit('channelsList', channels);
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  // MESSAGING 

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: number; content: string },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      const message = await this.chatService.sendMessage({
        content: data.content,
        channelId: data.channelId,
        senderId: userId,
      });

      // Broadcast to all channel members
      this.server.to(`channel_${data.channelId}`).emit('newMessage', {
        id: message.id,
        content: message.content,
        senderId: message.senderId,
        senderUsername: message.sender.username,
        senderAvatar: message.sender.avatar,
        channelId: message.channelId,
        createdAt: message.createdAt,
      });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  @SubscribeMessage('getMessages')
  async handleGetMessages(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: number; limit?: number },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      const messages = await this.chatService.getMessages(
        data.channelId,
        userId,
        data.limit,
      );

      client.emit('messageHistory', {
        channelId: data.channelId,
        messages: messages.map(msg => ({
          id: msg.id,
          content: msg.content,
          senderId: msg.senderId,
          senderUsername: msg.sender.username,
          senderAvatar: msg.sender.avatar,
          createdAt: msg.createdAt,
        })),
      });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }


  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: number; isTyping: boolean },
  ) {
    const userId = socketUsers.get(client.id);
    if (!userId) return;

    // Broadcast to others in the channel (not to sender)
    client.to(`channel_${data.channelId}`).emit('userTyping', {
      channelId: data.channelId,
      userId,
      isTyping: data.isTyping,
    });
  }

  // DIRECT MESSAGES 

  @SubscribeMessage('createDM')
  async handleCreateDM(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { targetUserId: number },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      const dmChannel = await this.chatService.createDirectMessage(
        userId,
        data.targetUserId,
      );

      // Join both users to the DM channel
      client.join(`channel_${dmChannel.id}`);

      const targetSocketId = userSockets.get(data.targetUserId);
      if (targetSocketId) {
        this.server.sockets.sockets.get(targetSocketId)?.join(`channel_${dmChannel.id}`);
        this.server.to(targetSocketId).emit('dmCreated', dmChannel);
      }

      client.emit('dmCreated', dmChannel);
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  // USER BLOCKING 

  @SubscribeMessage('blockUser')
  async handleBlockUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { blockedUserId: number },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) return;

      await this.chatService.blockUser(userId, data.blockedUserId);
      client.emit('userBlocked', { blockedUserId: data.blockedUserId });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }

  @SubscribeMessage('unblockUser')
  async handleUnblockUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { blockedUserId: number },
  ) {
    try {
      const userId = socketUsers.get(client.id);
      if (!userId) return;

      await this.chatService.unblockUser(userId, data.blockedUserId);
      client.emit('userUnblocked', { blockedUserId: data.blockedUserId });
    } catch (error) {
      client.emit('error', { message: (error as Error).message });
    }
  }
}