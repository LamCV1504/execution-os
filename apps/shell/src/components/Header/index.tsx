import { Button, Icon } from '@execution-os/design-system';

import styles from './Header.module.scss';

interface IHeaderProps {
  title: string;
  onMenuClick?: () => void;
}

export function Header({ title, onMenuClick }: IHeaderProps) {
  return (
    <header data-fg="bar" className={styles.header}>
      <div className={styles.left}>
        {onMenuClick && (
          <Button
            variant="secondary"
            size="sm"
            aria-label="Toggle navigation"
            onClick={onMenuClick}
          >
            <Icon name="list" size={18} />
          </Button>
        )}

        <span className={styles.title}>{title}</span>
      </div>
    </header>
  );
}
