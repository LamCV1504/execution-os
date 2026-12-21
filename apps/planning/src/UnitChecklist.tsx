import { useState } from 'react';
import { Alert, Button, Field, Input, Text } from '@execution-os/design-system';
import { focusApi } from './services/apis/focus.api';
import styles from './App.module.scss';

type Props = {
  unitId: string;
  selected?: string;
  select?: (id: string) => void;
  locked?: boolean;
};

export function UnitChecklist({ unitId, selected, select, locked }: Props) {
  const { currentData, isError, refetch } = focusApi.useChecklistQuery(unitId, {
    refetchOnMountOrArgChange: true,
  });
  const [write, { isLoading, isError: failed }] =
    focusApi.useWriteItemMutation();
  const [edit, setEdit] = useState('');
  const [title, setTitle] = useState('');
  const disabled = locked || isLoading;
  async function update(
    id?: string,
    body?: { title?: string; completed?: boolean },
  ) {
    const result = await write({ unitId, id, body });
    if (!result.data) return;
    if (!id) select?.(result.data.data.id);
    if (!body && selected === id) select?.('');
    if (body?.title || edit === id) {
      setTitle('');
      setEdit('');
    }
  }
  if (isError)
    return (
      <Alert variant="danger">
        Could not load checklist.{' '}
        <Button type="button" onClick={refetch}>
          Retry
        </Button>
      </Alert>
    );
  if (!currentData) return <Text role="status">Loading checklist…</Text>;
  return (
    <div className={styles.form}>
      <Text>
        {select
          ? 'Choose a step to focus on, or add one below.'
          : 'Check off finished steps. This does not complete the unit.'}
      </Text>
      {currentData.data.map((item) => (
        <div key={item.id} className={styles.actions}>
          <label className={styles.checkbox} htmlFor={item.id}>
            {select ? (
              <input
                id={item.id}
                type="radio"
                name="step"
                value={item.id}
                checked={selected === item.id}
                disabled={disabled}
                onChange={() => select(item.id)}
              />
            ) : (
              <input
                id={item.id}
                type="checkbox"
                disabled={disabled}
                checked={item.completed}
                onChange={() =>
                  void update(item.id, { completed: !item.completed })
                }
              />
            )}
            {item.title}
            {select && item.completed ? ' · Done' : ''}
          </label>
          {!select && (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={disabled}
                onClick={() => {
                  setEdit(item.id);
                  setTitle(item.title);
                }}
              >
                Rename
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={disabled}
                onClick={() => {
                  if (window.confirm('Remove this step?')) void update(item.id);
                }}
              >
                Remove
              </Button>
            </>
          )}
        </div>
      ))}
      <form
        className={styles.actions}
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim() && !disabled)
            void update(edit || undefined, { title: title.trim() });
        }}
      >
        <Field label={edit ? 'Rename step' : 'New checklist step'}>
          <Input
            required
            value={title}
            disabled={disabled}
            maxLength={200}
            placeholder="e.g. Review mistakes"
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Button
          disabled={!title.trim() || disabled}
          size="sm"
          variant="secondary"
        >
          {edit ? 'Save step' : 'Add step'}
        </Button>
        {edit && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setEdit('');
              setTitle('');
            }}
          >
            Cancel
          </Button>
        )}
      </form>
      {failed && (
        <Alert variant="danger">
          Could not update this step. Keep steps used in session history.
        </Alert>
      )}
    </div>
  );
}
