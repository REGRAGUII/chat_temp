
import { Controller, Get, Post, Body, Param, Query, ParseIntPipe } from '@nestjs/common';
import { ChatService } from './chat.service';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  //  CHANNELS 

  @Get('channels')
  async getChannels() {
    return this.chatService.getChannels();
  }

  @Get('channels/:id')
  async getChannel(
    @Param('id', ParseIntPipe) channelId: number,
    @Query('userId', ParseIntPipe) userId: number,
  ) {
    return this.chatService.getChannelById(channelId, userId);
  }

  @Post('channels')
  async createChannel(@Body() dto: any) {
    return this.chatService.createChannel(dto);
  }

  @Post('channels/:id/join')
  async joinChannel(
    @Param('id', ParseIntPipe) channelId: number,
    @Body() dto: { userId: number; password?: string },
  ) {
    return this.chatService.joinChannel({
      channelId,
      ...dto,
    });
  }

  @Post('channels/:id/leave')
  async leaveChannel(
    @Param('id', ParseIntPipe) channelId: number,
    @Body() dto: { userId: number },
  ) {
    return this.chatService.leaveChannel(channelId, dto.userId);
  }


  @Get('channels/:id/messages')
  async getMessages(
    @Param('id', ParseIntPipe) channelId: number,
    @Query('userId', ParseIntPipe) userId: number,
    @Query('limit', ParseIntPipe) limit: number = 50,
  ) {
    return this.chatService.getMessages(channelId, userId, limit);
  }

  @Post('messages')
  async sendMessage(@Body() dto: any) {
    return this.chatService.sendMessage(dto);
  }


  @Post('dm')
  async createDM(@Body() dto: { user1Id: number; user2Id: number }) {
    return this.chatService.createDirectMessage(dto.user1Id, dto.user2Id);
  }

  @Get('users/:id/channels')
  async getUserChannels(@Param('id', ParseIntPipe) userId: number) {
    return this.chatService.getUserChannels(userId);
  }

  @Post('block')
  async blockUser(@Body() dto: { blockerId: number; blockedId: number }) {
    return this.chatService.blockUser(dto.blockerId, dto.blockedId);
  }

  @Post('unblock')
  async unblockUser(@Body() dto: { blockerId: number; blockedId: number }) {
    return this.chatService.unblockUser(dto.blockerId, dto.blockedId);
  }

  @Post('mute')
  async muteUser(
    @Body() dto: { channelId: number; userId: number; duration: number },
  ) {
    return this.chatService.muteUser(dto.channelId, dto.userId, dto.duration);
  }
}