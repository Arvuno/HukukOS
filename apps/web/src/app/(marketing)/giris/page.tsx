import { LoginForm } from './login-form';

export const metadata = { title: 'Giriş' };

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <LoginForm />
    </div>
  );
}
