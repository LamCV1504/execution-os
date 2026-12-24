import { Form, FormActions } from '@execution-os/design-system';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createClient,
  type SupabaseClient,
  type Session,
} from '@supabase/supabase-js';
import { baseApi, setAccessToken } from '@execution-os/api-client';
import {
  Alert,
  Field,
  Button,
  Card,
  Heading,
  Input,
  Text,
} from '@execution-os/design-system';
import { store } from './store/store';
import { AppearanceProvider } from './appearance/Appearance';
import { Dashboard } from './Dashboard';
import styles from './App.module.scss';

async function connect() {
  const response = await fetch('/api/config');
  if (!response.ok) throw new Error('Configuration unavailable');
  const { url, key } = await response.json();
  return createClient(url, key);
}

let client: Promise<SupabaseClient> | undefined;

export function Workspace() {
  const [auth, setAuth] = useState<SupabaseClient['auth']>();
  const [session, setSession] = useState<Session | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    let unsubscribe: (() => void) | undefined;
    client ??= connect();
    client
      .then(({ auth }) => {
        if (!live) return;
        setAuth(auth);
        let currentUser: string | undefined;
        const { data } = auth.onAuthStateChange((_, next) => {
          setAccessToken(next?.access_token);
          if (next?.user.id !== currentUser) {
            store.dispatch(baseApi.util.resetApiState());
            currentUser = next?.user.id;
          }
          setSession(next);
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => {
        client = undefined;
        if (live) setError('Cannot connect to the API. Reload to retry.');
      });
    return () => {
      live = false;
      unsubscribe?.();
    };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { error } = await auth.signInWithPassword({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      });
      if (error) setError('Sign-in failed. Check your email and password.');
    } catch {
      setError('Connection failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      {!session && (
        <Heading as="h1" size="xl">
          Execution OS
        </Heading>
      )}
      {error && <Alert variant="danger">{error}</Alert>}
      {session === undefined && !error && (
        <Text role="status">Connecting…</Text>
      )}
      {session === null && (
        <section className={styles.login}>
          <Card surface="frost">
            <Heading as="h2" size="md">
              Sign in to your workspace
            </Heading>
            <Form className={styles.form} onSubmit={login}>
              <Field label="Email">
                <Input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
              </Field>
              <Field label="Password">
                <Input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              <FormActions>
                <Button disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </Button>
              </FormActions>
            </Form>
          </Card>
        </section>
      )}
      {session && (
        <AppearanceProvider key={session.user.id} scope={session.user.id}>
          <Dashboard
            email={session.user.email}
            signOut={async () => {
              const result = await auth?.signOut({ scope: 'local' });
              setError(result?.error ? 'Could not sign out. Retry.' : '');
            }}
          />
        </AppearanceProvider>
      )}
    </main>
  );
}
