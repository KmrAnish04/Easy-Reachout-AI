import { IsEmail, IsString } from 'class-validator';

/**
 * Data Transfer Object for user login
 */
export class LoginDto {
  @IsEmail({}, { message: 'Invalid email format' })
  email!: string;

  @IsString()
  password!: string;
}
