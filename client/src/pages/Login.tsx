import type { Account } from '@shared/api';
import { PASSWORD, USERS } from '@shared/demoData';
import { Field } from '../components/ui';
import { api, DEMO } from '../lib/api';
import { setUser } from '../lib/session';
import { toast } from '../lib/toast';
import AccountForm from './AccountForm';

/** One tap into the live demo, as someone who already has a shelf and a profile. */
function DemoAccount() {
  const username = USERS[0]?.[0] ?? '';
  const signIn = async () => {
    try {
      const body = { username, password: PASSWORD };
      setUser(await api<Account>('/auth/login', { method: 'POST', body }));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
    }
  };
  return (
    <div className="panel">
      <p>Just looking around? {username} already has builds, stamps and notifications.</p>
      <div className="actions">
        <button type="button" className="button" onClick={signIn}>
          Continue as {username}
        </button>
      </div>
    </div>
  );
}

export function Component() {
  return (
    <AccountForm
      title="Sign in"
      path="/auth/login"
      names={['username', 'password']}
      other={{ question: 'New here?', label: 'Create an account', to: '/signup' }}
      intro={DEMO && <DemoAccount />}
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
