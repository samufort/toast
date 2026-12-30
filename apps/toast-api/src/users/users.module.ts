import { Module } from '@nestjs/common';
import { PrismaModule } from '../shared/shared.module';
import { UsersController } from './ui/http/users.controller';
import { UsersService } from './application/users.service';

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
