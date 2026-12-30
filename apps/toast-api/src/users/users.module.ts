import { Module } from '@nestjs/common';

import { UsersService } from './application/users.service';
import { UsersController } from './ui/http/users.controller';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
