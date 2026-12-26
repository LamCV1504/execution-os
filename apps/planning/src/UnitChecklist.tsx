import {
  Checkbox,
  Radio,
  Form,
  FormActions,
} from '@execution-os/design-system';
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
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState('');
  const [title, setTitle] = useState('');
  const disabled = locked || isLoading;
  async function update(
    id?: string,
    body?: { title?: string; completed?: boolean },
  ) {
    const result = await write({ unitId, id, body });
    if (!result.data) return;
    if (!id) {
      select?.(result.data.data.id);
      setAdding(false);
    }
    if (!body && selected === id) select?.('');
    if (body?.title || edit === id) {
      setTitle('');
      setEdit('');
    }
  }
  return (
    <div className={select ? 'os-choice-list' : styles.form}>
      {select ? (
        <>
          <strong>Focus on</strong>
          <label className={styles.checkbox}>
            <Radio
              name="step"
              checked={!selected}
              disabled={disabled}
              onChange={() => select('')}
            />
            Entire working unit
          </label>
        </>
      ) : (
        <Text>Check off finished steps. This does not complete the unit.</Text>
      )}
      {isError ? (
        <Alert variant="danger">
          Could not load checklist.{' '}
          <Button type="button" onClick={refetch}>
            Retry
          </Button>
        </Alert>
      ) : (
        !currentData && <Text role="status">Loading checklist…</Text>
      )}
      {!select &&
        !!currentData?.data.length &&
        currentData.data.every((item) => item.completed) && (
          <Text>All steps done. Confirm completion separately when ready.</Text>
        )}
      {currentData?.data.map((item) => (
        <div key={item.id} className={styles.actions}>
          <label
            className={styles.checkbox}
            htmlFor={select ? 'focus-' + item.id : item.id}
          >
            {select ? (
              <Radio
                id={'focus-' + item.id}
                name="step"
                value={item.id}
                checked={selected === item.id}
                disabled={disabled}
                onChange={() => select(item.id)}
              />
            ) : (
              <Checkbox
                id={item.id}
                disabled={disabled}
                checked={item.completed}
                onCheckedChange={() =>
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
      {select && !adding ? (
        <button
          type="button"
          className="os-add-step"
          disabled={disabled}
          onClick={() => setAdding(true)}
        >
          ＋ Add checklist step
        </button>
      ) : (
        <Form
          className={styles.checklistForm}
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
          <FormActions>
            <Button disabled={disabled} variant="secondary">
              {edit ? 'Save step' : 'Add step'}
            </Button>
            {(edit || adding) && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setEdit('');
                  setAdding(false);
                  setTitle('');
                }}
              >
                Cancel
              </Button>
            )}
          </FormActions>
        </Form>
      )}
      {failed && (
        <Alert variant="danger">
          Could not update this step. Keep steps used in session history.
        </Alert>
      )}
    </div>
  );
}
