import {
  Checkbox,
  Radio,
  Form,
  FormActions,
} from '@execution-os/design-system';
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogClose,
  Field,
  Input,
  Alert,
  Text,
} from '@execution-os/design-system';
import { agendaApi, type Rule } from './agenda';
import styles from './App.module.scss';

export const metrics = ['Focus minutes', 'Full Pomodoros', 'Units completed'];
const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export function DailyTargets({
  rules,
  today,
  area,
}: {
  rules: Rule[];
  today: string;
  area: string;
}) {
  const [weekday, choose] = useState(new Date(today).getUTCDay());
  const [save, result] = agendaApi.useSaveTargetMutation();
  const rule = rules.find((r) => r.config.weekday === weekday)?.config;
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          choose(new Date(today).getUTCDay());
          result.reset();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">Daily targets</Button>
      </DialogTrigger>
      <DialogContent className={styles.targetDialog}>
        <DialogTitle>Daily targets · {area || 'All areas'}</DialogTitle>
        <DialogDescription>
          Set recurring goals for each weekday. Focus sessions update your
          progress automatically.
        </DialogDescription>
        <div className={styles.actions}>
          {[1, 2, 3, 4, 5, 6, 0].map((i) => (
            <Button
              key={i}
              aria-pressed={weekday === i}
              disabled={result.isLoading}
              variant={weekday === i ? 'primary' : 'secondary'}
              onClick={() => {
                choose(i);
                result.reset();
              }}
            >
              {weekdays[i]}
            </Button>
          ))}
        </div>
        <Form
          key={weekday + JSON.stringify(rule)}
          className={styles.form}
          onChange={() => result.reset()}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const values = metrics.map((m) => Number(form.get(m)));
            const requested = Number(form.get('primary'));
            const primary = values[requested]
              ? requested
              : Math.max(0, values.findIndex(Boolean));
            void save({
              area,
              weekday,
              values,
              primary,
              rest: form.has('rest'),
            });
          }}
        >
          <Text>
            Every {weekdays[weekday]} from today. Leave a target blank to
            disable it. Choose one enabled metric for your target streak.
          </Text>
          <label>
            <Checkbox name="rest" defaultChecked={rule?.rest} /> Rest day · keep
            both streaks without increasing them
          </label>
          <div className={styles.metrics}>
            {metrics.map((m, i) => (
              <div key={m}>
                <Field label={m}>
                  <Input
                    name={m}
                    type="number"
                    min={1}
                    max={1440}
                    defaultValue={rule?.values[i] || ''}
                  />
                </Field>
                <label>
                  <Radio
                    name="primary"
                    value={i}
                    defaultChecked={(rule?.primary ?? 0) === i}
                  />{' '}
                  Primary · {m}
                </label>
              </div>
            ))}
          </div>
          {result.isSuccess && <Text role="status">Daily targets saved</Text>}
          {result.isError && (
            <Alert variant="danger">Could not save daily targets.</Alert>
          )}
          <FormActions>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Done
              </Button>
            </DialogClose>
            <Button disabled={result.isLoading}>Save daily targets</Button>
          </FormActions>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
