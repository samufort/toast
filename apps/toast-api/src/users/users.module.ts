import { Module } from '@nestjs/common';
import { UsersController } from './ui/http/users.controller';
import { UsersService } from './application/users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
