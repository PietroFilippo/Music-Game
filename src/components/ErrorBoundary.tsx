import { Component, type ReactNode } from 'react';
import { t } from '../i18n';
import { loadSettings } from '../SettingsContext';

interface Props {
  children: ReactNode;
  /** What the message is about: when it changes (another screen), the children get a new try. */
  screen?: string;
  /** Offers a way back besides reloading. */
  onHome?: () => void;
}

/**
 * Shows a message instead of a blank page when a screen fails to draw or its
 * code cannot be downloaded (offline, or a newer version was published). It
 * reads the language from storage, since the settings provider may be what
 * failed. Reload is the main way out: a failed download is not tried again
 * until the page loads anew.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.screen !== this.props.screen) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { language } = loadSettings();
    const { onHome } = this.props;
    return (
      <div className="page">
        <main className="page-main error-screen">
          <section className="card" role="alert">
            <h2>{t('error.title', language)}</h2>
            <p className="muted">{t('error.text', language)}</p>
          </section>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>{t('error.reload', language)}</button>
            {onHome && <button type="button" className="btn btn-secondary" onClick={onHome}>{t('results.backToCourse', language)}</button>}
          </div>
        </main>
      </div>
    );
  }
}
