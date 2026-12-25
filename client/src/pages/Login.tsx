import { Field } from '../components/ui';
import AccountForm from './AccountForm';

export function Component() {
  return (
    <AccountForm
      title="Sign in"
      path="/auth/login"
      names={['username', 'password']}
      other={{ question: 'New here?', label: 'Create an account', to: '/signup' }}
    >
      {(field) => (
        <>
          <Field label="Username" autoComplete="username" autoCapitalize="none" {...field('username')} />
          <Field label="Password" type="password" autoComplete="current-password" {...field('password')} />
        </>
      )}
    </AccountForm>
  );
}
