import type { Account, Lookups, Named } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar, Field, Pending, Select, TextArea } from '../components/ui';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { useObjectUrls } from '../lib/objectUrls';
import { queries } from '../lib/queries';
import { setUser, useUser } from '../lib/session';
import { toast } from '../lib/toast';

const Options = ({ list }: { list: Named[] }) => (
  <>
    <option value="">Not set</option>
    {list.map((o) => (
      <option key={o.id} value={o.id}>
        {o.name}
      </option>
    ))}
  </>
);

function ProfileForm({ user, lookups }: { user: Account; lookups: Lookups }) {
  const [images, setImages] = useState<File[]>([]);
  const [preview] = useObjectUrls(images);
  const { field, submit, busy } = useForm(
    {
      bio: user.bio ?? '',
      githubUrl: user.githubUrl ?? '',
      occupationId: String(user.occupationId ?? ''),
      genderId: String(user.genderId ?? ''),
      birthdate: user.birthdate ?? '',
    },
    async (values) => {
      const body = new FormData();
      for (const [name, value] of Object.entries(values)) body.append(name, value);
      if (images[0]) body.append('profileImg', images[0]);
      setUser(await api<Account>('/me', { method: 'PUT', body }));
      setImages([]);
      toast('Profile saved');
    },
  );
  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Profile</h2>
      <div className="avatar-row">
        {preview ? <img className="avatar" src={preview} alt="" /> : <Avatar person={user} size={72} />}
        <label className="button button-small button-ghost file-button">
          Change picture
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.gif"
            onChange={(e) => {
              setImages([...(e.target.files ?? [])].slice(0, 1));
              e.target.value = '';
            }}
          />
        </label>
      </div>
      <TextArea label="About you" rows={3} maxLength={300} {...field('bio')} />
      <Field label="GitHub link" type="url" placeholder="https://github.com/…" {...field('githubUrl')} />
      <Select label="Occupation" {...field('occupationId')}>
        <Options list={lookups.occupations} />
      </Select>
      <h3>Only you can see these</h3>
      <Select label="Gender" {...field('genderId')}>
        <Options list={lookups.genders} />
      </Select>
      <Field label="Birthdate" type="date" {...field('birthdate')} />
      <button type="submit" className="button" disabled={busy}>
        Save profile
      </button>
    </form>
  );
}

function PasswordForm({ username }: { username: string }) {
  const empty = { currentPassword: '', newPassword: '' };
  const { field, submit, busy } = useForm(empty, async (values, set) => {
    await api('/auth/password', { method: 'PUT', body: values });
    set(empty);
    toast('Password changed. Other devices were signed out.');
  });
  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Password</h2>
      {/* Tells password managers which account this is. */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <Field
        label="Current password"
        type="password"
        autoComplete="current-password"
        {...field('currentPassword')}
      />
      <Field
        label="New password"
        hint="At least 8 characters, with a letter and a number."
        type="password"
        autoComplete="new-password"
        {...field('newPassword')}
      />
      <button type="submit" className="button" disabled={busy}>
        Change password
      </button>
    </form>
  );
}

export function Component() {
  const user = useUser();
  const { data: lookups, error, refetch } = useQuery(queries.lookups());
  if (!lookups || !user) return <Pending error={error} onRetry={refetch} />;
  return (
    <div className="page page-narrow">
      <title>Settings | Full Snack</title>
      <h1>Settings</h1>
      <ProfileForm user={user} lookups={lookups} />
      <PasswordForm username={user.username} />
    </div>
  );
}
