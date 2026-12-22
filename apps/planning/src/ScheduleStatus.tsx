import { scheduleResult, type FocusSession } from '@execution-os/contracts';
import { Button, Text, Field, Input } from '@execution-os/design-system';
import { useState } from 'react';
import { agendaApi, dayOf, type Slot } from './agenda';
export function ScheduleStatus({
  slot,
  history,
}: {
  slot: Slot;
  history: FocusSession[];
}) {
  const [save, result] = agendaApi.useConfirmSlotMutation();
  const [skip, change] = agendaApi.useSkipSlotMutation();
  const r = scheduleResult(slot, history, dayOf(Date.now()));
  return (
    <div>
      <Text>
        {r.state} · {r.count} sessions{' '}
        {r.count > 0 && (r.punctual ? '· On time' : '· Off schedule')}
      </Text>
      {!slot.active && !slot.confirmed && !r.count && (
        <Button
          variant="secondary"
          disabled={change.isLoading}
          onClick={() => void skip({ id: slot.id, skipped: !slot.skipped })}
        >
          {slot.skipped ? 'Restore slot' : 'Skip slot'}
        </Button>
      )}
      {change.isError && (
        <Text>Could not change slot. Refresh and try again.</Text>
      )}
      {!slot.active && (slot.confirmed || r.count > 0) && (
        <Button
          variant="secondary"
          disabled={result.isLoading}
          onClick={() => void save({ id: slot.id, confirmed: !slot.confirmed })}
        >
          {slot.confirmed ? 'Reopen slot' : 'Complete slot'}
        </Button>
      )}
      {result.isError && (
        <Text>Could not update slot. Refresh and try again.</Text>
      )}
    </div>
  );
}
export function Adherence({
  slots,
  history,
  start,
  end,
}: {
  slots: Slot[];
  history: FocusSession[];
  start: string;
  end: string;
}) {
  const [tolerance, setTolerance] = useState(30);
  const results = slots
    .filter(
      (s) =>
        (s.originalDay ?? s.day) >= start && (s.originalDay ?? s.day) <= end,
    )
    .map((s) => scheduleResult(s, history, dayOf(Date.now()), tolerance));
  if (!results.length) return <Text>No original slots in this period.</Text>;
  const rate = (n: number) =>
    n +
    '/' +
    results.length +
    ' (' +
    Math.round((100 * n) / results.length) +
    '%)';
  return (
    <div>
      <strong>
        Original schedule · {rate(results.filter((r) => r.done).length)}{' '}
        completed · {rate(results.filter((r) => r.done && r.punctual).length)}{' '}
        on time
      </strong>
      <Text>
        {results.filter((r) => r.state === 'Missed').length} missed ·{' '}
        {results.filter((r) => r.state === 'In progress').length} in progress
      </Text>
      <Field label="On-time tolerance (± minutes)">
        <Input
          type="number"
          min={0}
          max={1440}
          value={tolerance}
          onChange={(e) =>
            setTolerance(Math.max(0, Math.min(1440, Number(e.target.value))))
          }
        />
      </Field>
    </div>
  );
}
