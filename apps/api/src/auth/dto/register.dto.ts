import { IsEmail, IsString, MinLength } from 'class-validator';

/**
 * Data Transfer Object for user registration
 */
export class RegisterDto {
  @IsEmail({}, { message: 'Invalid email format' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password!: string;
}
