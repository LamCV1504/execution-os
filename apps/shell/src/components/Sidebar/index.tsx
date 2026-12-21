import { Link } from '@tanstack/react-router';

import styles from './Sidebar.module.scss';
import type { INavigationSection } from '@execution-os/contracts';
import { Icon, type IconName } from '@execution-os/design-system';

interface ISidebarProps {
  sections: INavigationSection<IconName>[];
}

export function Sidebar({ sections }: ISidebarProps) {
  return (
    <aside data-fg="sidebar" className={styles.sidebar}>
      {sections.map((section) => (
        <section key={section.id} className={styles.section}>
          {section.label && (
            <div className={styles.sectionLabel}>{section.label}</div>
          )}

          <nav>
            {section.items.map((item) => {
              return (
                <Link
                  data-fg="item"
                  key={item.id}
                  to={item.path}
                  activeProps={{
                    className: styles.active,
                  }}
                  className={styles.item}
                >
                  {item.icon && <Icon name={item.icon} size={18} />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </section>
      ))}
    </aside>
  );
}
