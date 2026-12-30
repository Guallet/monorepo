import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { EmailService } from './email.service';
import { EmailEventListener } from './email-event.listener';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [EmailService, EmailEventListener],
  exports: [EmailService],
})
export class EmailModule {}
