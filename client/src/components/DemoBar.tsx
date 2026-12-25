import { api } from '../lib/api';
import { setUser } from '../lib/session';
import { ConfirmButton, OutLink } from './ui';

/** Tells visitors of the live demo that nothing they do here reaches anyone else. */
export default function DemoBar() {
  const startOver = async () => {
    const { resetDemo } = await import('../demo/state');
    resetDemo();
    setUser(await api('/auth/me'));
  };
  return (
    <div className="demo-bar">
      <p>This is a demo. Everything you do stays in this browser.</p>
      <OutLink href="https://github.com/leebaronx3/v2-fullsnack">See the code</OutLink>
      <ConfirmButton
        title="Start the demo over?"
        detail="Accounts, projects and builds you made here will be deleted, and the demo data comes back."
        confirmLabel="Start over"
        onConfirm={startOver}
      >
        Start over
      </ConfirmButton>
    </div>
  );
}
