"use strict";
// src/chat/chat.gateway.ts
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const socket_io_1 = require("socket.io");
const chat_service_1 = require("./chat.service");
// Map to track which user is in which socket
const userSockets = new Map(); // userId -> socketId
const socketUsers = new Map(); // socketId -> userId
let ChatGateway = class ChatGateway {
    constructor(chatService) {
        this.chatService = chatService;
    }
    // ========== CONNECTION HANDLING ==========
    handleConnection(client) {
        console.log(`Chat client connected: ${client.id}`);
    }
    handleDisconnect(client) {
        const userId = socketUsers.get(client.id);
        if (userId) {
            userSockets.delete(userId);
            socketUsers.delete(client.id);
            console.log(`User ${userId} disconnected from chat`);
        }
    }
    // ========== USER AUTHENTICATION ==========
    async handleAuthenticate(client, data) {
        const { userId } = data;
        // Store mapping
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
    async handleCreateChannel(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId) {
                client.emit('error', { message: 'Not authenticated' });
                return;
            }
            const channel = await this.chatService.createChannel({
                ...data,
                type: data.type,
                ownerId: userId,
            });
            client.join(`channel_${channel.id}`);
            client.emit('channelCreated', channel);
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    async handleJoinChannel(client, data) {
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
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    async handleLeaveChannel(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId)
                return;
            await this.chatService.leaveChannel(data.channelId, userId);
            client.leave(`channel_${data.channelId}`);
            // Notify channel members
            this.server.to(`channel_${data.channelId}`).emit('userLeft', {
                channelId: data.channelId,
                userId,
            });
            client.emit('channelLeft', { channelId: data.channelId });
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    async handleGetChannels(client) {
        try {
            const channels = await this.chatService.getChannels();
            client.emit('channelsList', channels);
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    // ========== MESSAGING ==========
    async handleSendMessage(client, data) {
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
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    async handleGetMessages(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId) {
                client.emit('error', { message: 'Not authenticated' });
                return;
            }
            const messages = await this.chatService.getMessages(data.channelId, userId, data.limit);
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
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    // ========== TYPING INDICATOR ==========
    handleTyping(client, data) {
        const userId = socketUsers.get(client.id);
        if (!userId)
            return;
        // Broadcast to others in the channel (not to sender)
        client.to(`channel_${data.channelId}`).emit('userTyping', {
            channelId: data.channelId,
            userId,
            isTyping: data.isTyping,
        });
    }
    // ========== DIRECT MESSAGES ==========
    async handleCreateDM(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId) {
                client.emit('error', { message: 'Not authenticated' });
                return;
            }
            const dmChannel = await this.chatService.createDirectMessage(userId, data.targetUserId);
            // Join both users to the DM channel
            client.join(`channel_${dmChannel.id}`);
            const targetSocketId = userSockets.get(data.targetUserId);
            if (targetSocketId) {
                this.server.sockets.sockets.get(targetSocketId)?.join(`channel_${dmChannel.id}`);
                this.server.to(targetSocketId).emit('dmCreated', dmChannel);
            }
            client.emit('dmCreated', dmChannel);
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    // ========== USER BLOCKING ==========
    async handleBlockUser(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId)
                return;
            await this.chatService.blockUser(userId, data.blockedUserId);
            client.emit('userBlocked', { blockedUserId: data.blockedUserId });
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
    async handleUnblockUser(client, data) {
        try {
            const userId = socketUsers.get(client.id);
            if (!userId)
                return;
            await this.chatService.unblockUser(userId, data.blockedUserId);
            client.emit('userUnblocked', { blockedUserId: data.blockedUserId });
        }
        catch (error) {
            client.emit('error', { message: error.message });
        }
    }
};
exports.ChatGateway = ChatGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", socket_io_1.Server)
], ChatGateway.prototype, "server", void 0);
__decorate([
    (0, websockets_1.SubscribeMessage)('authenticate'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleAuthenticate", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('createChannel'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleCreateChannel", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('joinChannel'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleJoinChannel", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('leaveChannel'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleLeaveChannel", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('getChannels'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleGetChannels", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('sendMessage'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleSendMessage", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('getMessages'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleGetMessages", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('typing'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], ChatGateway.prototype, "handleTyping", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('createDM'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleCreateDM", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('blockUser'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleBlockUser", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('unblockUser'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], ChatGateway.prototype, "handleUnblockUser", null);
exports.ChatGateway = ChatGateway = __decorate([
    (0, websockets_1.WebSocketGateway)({ cors: true, namespace: '/chat' }),
    __metadata("design:paramtypes", [chat_service_1.ChatService])
], ChatGateway);
