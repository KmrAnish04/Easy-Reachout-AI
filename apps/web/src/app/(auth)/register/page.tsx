'use client';

import { useState, useEffect, FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerSchema } from '@easy-reachout-ai/shared';
import { useAuth } from '@/contexts/AuthContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const { register, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();

  // Redirect to /jobs if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/jobs');
    }
  }, [isAuthenticated, router]);

  // Clear error on input change
  const handleInputChange = () => {
    if (error) {
      setError('');
    }
  };

  const handleTogglePassword = () => {
    setShowPassword((current) => !current);
  };

  const handleToggleConfirmPassword = () => {
    setShowConfirmPassword((current) => !current);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    // Client-side validation: check if passwords match
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    // Client-side validation: the same rules as the API
    const input = registerSchema.safeParse({ email, password });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }

    try {
      await register(email, password);
      // Router push to /login is handled in AuthContext
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      // Map error messages
      if (err.response?.status === 409) {
        setError(err.response.data.message || 'Email already registered');
      } else if (err.response?.status === 400) {
        setError(err.response.data.message || 'Please check your input');
      } else if (err.response?.status === 429) {
        setError(
          err.response.data.message ||
            'Too many attempts. Please try again later.',
        );
      } else if (err.response?.status === 500) {
        setError('An unexpected error occurred. Please try again.');
      } else if (err.message === 'Network Error' || !err.response) {
        setError('Network error. Please check your connection.');
      } else {
        setError('An error occurred. Please try again.');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create an Account</CardTitle>
          <CardDescription>
            Enter your details to create your account
          </CardDescription>
        </CardHeader>
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => void handleSubmit(e)}
        >
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  handleInputChange();
                }}
                required
                disabled={isLoading}
                autoComplete="email"
              />
            </div>

            <Field className="w-full">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="password"
                  placeholder="••••••••"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    handleInputChange();
                  }}
                  required
                  disabled={isLoading}
                  autoComplete="new-password"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    onClick={handleTogglePassword}
                    size="icon-xs"
                    type="button"
                  >
                    {showPassword ? (
                      <EyeOffIcon aria-hidden="true" />
                    ) : (
                      <EyeIcon aria-hidden="true" />
                    )}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              <p className="text-xs text-muted-foreground">
                Minimum 8 characters
              </p>
            </Field>

            <Field className="w-full">
              <FieldLabel htmlFor="confirmPassword">
                Confirm Password
              </FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="confirmPassword"
                  placeholder="••••••••"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    handleInputChange();
                  }}
                  required
                  disabled={isLoading}
                  autoComplete="new-password"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label={
                      showConfirmPassword ? 'Hide password' : 'Show password'
                    }
                    onClick={handleToggleConfirmPassword}
                    size="icon-xs"
                    type="button"
                  >
                    {showConfirmPassword ? (
                      <EyeOffIcon aria-hidden="true" />
                    ) : (
                      <EyeIcon aria-hidden="true" />
                    )}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Creating account...' : 'Register'}
            </Button>

            <p className="text-sm text-center text-muted-foreground">
              Already have an account?{' '}
              <Link
                href="/login"
                className="text-foreground underline underline-offset-4"
              >
                Login
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
