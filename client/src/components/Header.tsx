import type { Notifications as NotificationData } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { Bell, Dices, Layers, Moon, PackageOpen, Search, Store, Sun } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import { queries, queryClient } from '../lib/queries';
import { useSignOut, useUser } from '../lib/session';
import { setTheme, useTheme } from '../lib/theme';
import Logo from './Logo';
import Menu from './Menu';
import { Avatar } from './ui';

const SECTIONS = [
  { to: '/explore', label: 'Explore', icon: Store },
  { to: '/combos', label: 'Combos', icon: Layers },
  { to: '/mix', label: 'Mix an idea', icon: Dices },
  { to: '/shelf', label: 'My shelf', icon: PackageOpen },
];

function ThemeButton() {
  const dark = useTheme() === 'dark';
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={dark ? 'Turn the lights on' : 'Turn the lights off'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  );
}

function markAllRead(data: NotificationData | undefined) {
  if (!data?.unread) return;
  api('/me/notifications/read', { method: 'POST' }).then(
    // The items keep their unread look until the next load, so it's clear what is new.
    () => queryClient.setQueryData(queries.notifications().queryKey, { ...data, unread: 0 }),
    () => {},
  );
}

function Notifications({ username }: { username: string }) {
  const { data } = useQuery(queries.notifications());
  const unread = data?.unread ?? 0;
  return (
    <Menu
      label={unread ? `Notifications, ${unread} new` : 'Notifications'}
      onOpen={() => markAllRead(data)}
      button={
        <>
          <Bell size={21} />
          {unread > 0 && <span className="badge">{unread}</span>}
        </>
      }
    >
      {!data?.items.length && (
        <p className="menu-empty">
          When someone likes, builds or asks about your projects, you will see it here.
        </p>
      )}
      <ul className="notifications">
        {data?.items.map((n) => {
          const content = (
            <>
              <Avatar person={n.actor} size={32} />
              <span>
                <strong>{n.actor.username}</strong> {n.text}, <em dir="auto">{n.project.name}</em>
                <small>{timeAgo(n.createdAt)}</small>
              </span>
            </>
          );
          const page = `/projects/${n.project.id}${n.type === 'cheer' ? `/builds/${username}` : ''}`;
          return (
            <li key={n.id} className={n.read ? undefined : 'unread'}>
              {n.project.available ? <Link to={page}>{content}</Link> : <div>{content}</div>}
            </li>
          );
        })}
      </ul>
    </Menu>
  );
}

export function Header({ onSearch }: { onSearch: () => void }) {
  const user = useUser();
  const signOut = useSignOut();
  return (
    <header className="header">
      <Link to="/" className="brand">
        <Logo />
        <span>Full Snack</span>
      </Link>
      <nav aria-label="Main" className="top-nav">
        {SECTIONS.map(({ to, label }) => (
          <NavLink key={to} to={to}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="header-tools">
        <button type="button" className="icon-button" aria-label="Search everything" onClick={onSearch}>
          <Search size={21} />
        </button>
        <ThemeButton />
        {user === null && (
          <>
            <Link to="/login" className="button button-ghost button-small">
              Sign in
            </Link>
            <Link to="/signup" className="button button-small wide-only">
              Create account
            </Link>
          </>
        )}
        {user && (
          <>
            <Notifications username={user.username} />
            <Menu label="Your account" button={<Avatar person={user} size={34} />}>
              <ul className="menu-links">
                <li>
                  <Link to={`/people/${user.username}`}>Your profile</Link>
                </li>
                <li>
                  <Link to="/projects/new">Publish a project</Link>
                </li>
                <li>
                  <Link to="/settings">Settings</Link>
                </li>
                <li>
                  <button type="button" onClick={() => signOut.mutate()}>
                    Sign out
                  </button>
                </li>
              </ul>
            </Menu>
          </>
        )}
      </div>
    </header>
  );
}

/** On a phone the sections sit at the bottom, within reach of a thumb. */
export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {SECTIONS.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to}>
          <Icon size={22} aria-hidden="true" />
          {label === 'Mix an idea' ? 'Mix' : label}
        </NavLink>
      ))}
    </nav>
  );
}
