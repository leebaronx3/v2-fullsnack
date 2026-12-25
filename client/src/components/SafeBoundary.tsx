import { Component, type ReactNode } from 'react';

/** Hides an extra that failed, instead of taking the whole page down with it. */
export class SafeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
