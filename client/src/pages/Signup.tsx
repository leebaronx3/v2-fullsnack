import { Field } from '../components/ui';
import AccountForm from './AccountForm';

export function Component() {
  return (
    <AccountForm
      title="Create account"
      path="/auth/signup"
      names={['username', 'email', 'password']}
      other={{ question: 'Already have an account?', label: 'Sign in', to: '/login' }}
    >
      {(field) => (
        <>
          <Field
            label="Username"
            hint="4 to 12 letters and numbers. Everyone can see it."
            autoComplete="username"
            autoCapitalize="none"
            maxLength={12}
            {...field('username')}
          />
          <Field label="Email" type="email" autoComplete="email" {...field('email')} />
          <Field
            label="Password"
            hint="At least 8 characters, with a letter and a number."
            type="password"
            autoComplete="new-password"
            {...field('password')}
          />
        </>
      )}
    </AccountForm>
  );
}
