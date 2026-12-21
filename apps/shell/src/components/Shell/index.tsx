import { useState, type ReactNode } from 'react';

import { Header } from '../Header';
import { Sidebar } from '../Sidebar';

import styles from './Shell.module.scss';
import type { IconName } from '@execution-os/design-system';
import type { INavigationSection } from '@execution-os/contracts';

interface IAppShellProps {
  title: string;
  navigation: INavigationSection<IconName>[];
  children: ReactNode;
}

export function AppShell({ title, navigation, children }: IAppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className={styles.shell}>
      <Header
        title={title}
        onMenuClick={() => setSidebarOpen((open) => !open)}
      />

      <div className={styles.body}>
        {sidebarOpen && <Sidebar sections={navigation} />}

        <main data-fg="scroll" className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
}
