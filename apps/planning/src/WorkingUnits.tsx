import { UnitChecklist } from './UnitChecklist';
import { useState } from 'react';
import {
  type FocusSnapshot,
  type WorkingUnit,
  WorkingUnitStatus,
} from '@execution-os/contracts';
import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Field,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import { goalsApi } from './services/apis/goals/goals.api';
import styles from './App.module.scss';

function localTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
type Editor = { unit?: WorkingUnit; remove?: boolean };
export type UnitFocus = {
  start?: (unit: WorkingUnit) => void;
  activeId?: string | null;
  totals?: FocusSnapshot['unitTotals'];
};
type Props = {
  focus: UnitFocus;
  goalId: string;
  mid: string;
  tid: string;
  units: WorkingUnit[];
};
export function WorkingUnits({ focus, units, ...parent }: Props) {
  const [checklist, showChecklist] = useState<WorkingUnit>();
  const [editor, setEditor] = useState<Editor>();
  const [write, { isLoading }] = goalsApi.useWriteUnitMutation();
  const [error, setError] = useState(false);
  const current = editor?.unit;
  const active = units.filter((u) => u.status !== 'CANCELLED');
  function edit(next?: Editor) {
    setEditor(next);
    setError(false);
  }
  async function save(id?: string, body?: Parameters<typeof write>[0]['body']) {
    if (isLoading) return;
    setError(false);
    try {
      await write({ ...parent, id, body }).unwrap();
      edit();
    } catch {
      setError(true);
    }
  }
  const warning = (
    <Alert variant="danger">
      Could not save this working unit. Please retry.
    </Alert>
  );
  return (
    <div className={styles.tasks}>
      <div className={styles.cardHeader}>
        <Text size="sm">
          Working units ·{' '}
          {active.filter((u) => u.status === 'COMPLETED').length}/
          {active.length} done
        </Text>
        <Button
          size="sm"
          variant="secondary"
          disabled={isLoading}
          onClick={() => edit({})}
        >
          Add unit
        </Button>
      </div>
      {error && !editor && warning}
      {units.map((u) => (
        <div key={u.id} className={styles.task}>
          <strong>{u.title}</strong>
          {u.description && <Text>{u.description}</Text>}
          <Text size="sm" tone="secondary">
            {u.status.toLowerCase().replace('_', ' ')} · {u.estimatedSessions}{' '}
            {u.estimatedSessions === 1 ? 'session' : 'sessions'}
            {u.scheduledAt && ' · ' + new Date(u.scheduledAt).toLocaleString()}
          </Text>
          {focus.totals?.[u.id] && (
            <Text size="sm">
              {focus.totals[u.id].count} logged ·{' '}
              {Math.floor(focus.totals[u.id].elapsedMs / 60000)}m{' '}
              {Math.floor(focus.totals[u.id].elapsedMs / 1000) % 60}s
            </Text>
          )}
          <div className={styles.actions}>
            {focus.activeId === u.id ? (
              <Text>Current session</Text>
            ) : (
              u.status !== 'CANCELLED' &&
              u.status !== 'COMPLETED' && (
                <Button
                  size="sm"
                  disabled={isLoading || !focus.start}
                  onClick={() => focus.start?.(u)}
                >
                  Focus
                </Button>
              )
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => showChecklist(u)}
            >
              Checklist
            </Button>
            <Button
              size="sm"
              disabled={isLoading || focus.activeId === u.id}
              onClick={() =>
                save(u.id, {
                  status:
                    u.status === 'COMPLETED' || u.status === 'CANCELLED'
                      ? WorkingUnitStatus.TODO
                      : WorkingUnitStatus.COMPLETED,
                })
              }
            >
              {u.status === 'COMPLETED' || u.status === 'CANCELLED'
                ? 'Reopen'
                : 'Complete'}
            </Button>
            <Button
              size="sm"
              disabled={isLoading || focus.activeId === u.id}
              variant="secondary"
              onClick={() => edit({ unit: u })}
            >
              Edit unit
            </Button>
            <Button
              size="sm"
              disabled={
                isLoading || focus.activeId === u.id || !!focus.totals?.[u.id]
              }
              variant="danger"
              onClick={() => edit({ unit: u, remove: true })}
            >
              Delete unit
            </Button>
          </div>
        </div>
      ))}
      <Dialog
        open={!!checklist}
        onOpenChange={(open) => {
          if (!open) showChecklist(undefined);
        }}
      >
        {checklist && (
          <DialogContent>
            <DialogTitle>Checklist</DialogTitle>
            <DialogDescription>{checklist.title}</DialogDescription>
            <UnitChecklist unitId={checklist.id} />
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={!!editor}
        onOpenChange={(open) => {
          if (!open && !isLoading) edit();
        }}
      >
        {editor && (
          <DialogContent>
            <DialogTitle>
              {editor.remove ? 'Delete' : current ? 'Edit' : 'Add'} working unit
            </DialogTitle>
            <DialogDescription>
              {editor.remove
                ? 'Delete “' + current?.title + '”? This cannot be undone.'
                : 'Schedule in your local time or leave the date blank.'}
            </DialogDescription>
            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                if (editor.remove) return void save(current?.id);
                const data = new FormData(event.currentTarget);
                const time = data.get('scheduledAt');
                void save(current?.id, {
                  title: String(data.get('title')).trim(),
                  description: String(data.get('description')).trim(),
                  estimatedSessions: Number(data.get('estimate')),
                  dueDate: data.get('dueDate')
                    ? new Date(String(data.get('dueDate'))).toISOString()
                    : null,
                  scheduledAt: time
                    ? new Date(String(time)).toISOString()
                    : null,
                  status: data.get('status') as WorkingUnitStatus,
                });
              }}
            >
              {!editor.remove && (
                <>
                  <Field label="Title">
                    <Input
                      required
                      pattern=".*\S.*"
                      name="title"
                      maxLength={200}
                      defaultValue={current?.title}
                    />
                  </Field>
                  <Field label="Description">
                    <Input
                      name="description"
                      maxLength={4000}
                      defaultValue={current?.description ?? ''}
                    />
                  </Field>
                  <Field label="Deadline">
                    <Input
                      name="dueDate"
                      type="datetime-local"
                      defaultValue={localTime(current?.dueDate)}
                    />
                  </Field>
                  <Field label="Scheduled time">
                    <Input
                      name="scheduledAt"
                      type="datetime-local"
                      defaultValue={localTime(current?.scheduledAt)}
                    />
                  </Field>
                  <Field label="Estimated sessions">
                    <Input
                      name="estimate"
                      type="number"
                      min={1}
                      max={99999}
                      required
                      defaultValue={current?.estimatedSessions ?? 1}
                    />
                  </Field>
                  <Field label="Status">
                    <Select
                      name="status"
                      defaultValue={current?.status ?? WorkingUnitStatus.TODO}
                      options={Object.values(WorkingUnitStatus).map(
                        (value) => ({
                          value,
                          label: value.toLowerCase().replace('_', ' '),
                        }),
                      )}
                    />
                  </Field>
                </>
              )}
              {error && warning}
              <div className={styles.actions}>
                <Button
                  type="button"
                  disabled={isLoading}
                  variant="secondary"
                  onClick={() => edit()}
                >
                  Cancel
                </Button>
                <Button
                  disabled={isLoading}
                  variant={editor.remove ? 'danger' : 'primary'}
                >
                  {editor.remove ? 'Confirm deletion' : 'Save'}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
