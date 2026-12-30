import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { UpdateUserDto } from './update-user.dto';

describe('Profile edits', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const profile = {
    name: 'Alice',
    profile_src: 'https://example.com/photo.jpg',
  };
  const validate = (body: unknown) =>
    pipe.transform(body, { type: 'body', metatype: UpdateUserDto });

  it('accepts ordinary name and image changes', async () => {
    await expect(validate(profile)).resolves.toEqual(profile);
  });

  it('rejects email even alongside valid profile fields', async () => {
    await expect(
      validate({ ...profile, email: 'other@example.com' }),
    ).rejects.toThrow(BadRequestException);
  });
});
