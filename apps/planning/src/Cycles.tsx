import { Checkbox, Form, FormActions } from '@execution-os/design-system';
import { CycleResources } from './CycleResources';
import { reviewItems } from '@execution-os/contracts';
import { useState, type FormEvent } from 'react';
import { baseApi } from '@execution-os/api-client';
import {
  outstanding,
  type CycleCommand,
  type CycleSnapshot,
} from '@execution-os/contracts';
import {
  Alert,
  Button,
  Card,
  Field,
  Heading,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import styles from './App.module.scss';

const api = baseApi
  .enhanceEndpoints({ addTagTypes: ['Cycles', 'Plan', 'Focus'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      cycleSnapshot: builder.query<CycleSnapshot, void>({
        query: () => '/cycles',
        transformResponse: ({ data }: { data: CycleSnapshot }) => data,
        providesTags: ['Cycles', 'Plan', 'Focus'],
      }),
      cycleCommand: builder.mutation<unknown, CycleCommand>({
        query: (body) => ({ url: '/cycles', method: 'POST', body }),
        invalidatesTags: ['Cycles'],
      }),
    }),
  });

export const useCycleSnapshot = api.useCycleSnapshotQuery;
export function CurrentCycle() {
  const { data, isError } = api.useCycleSnapshotQuery(undefined, {
    pollingInterval: 30000,
    refetchOnMountOrArgChange: true,
  });
  const cycle = data?.cycles.find(
    (c) => c.status === 'ACTIVE' || c.status === 'PENDING_REVIEW',
  );
  const items = cycle?.items.filter((i) => i.status !== 'CANCELLED') ?? [];
  const done = items.filter((i) => i.status === 'COMPLETED').length;
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <Heading as="h2" size="md">
          Current cycle
        </Heading>
        {cycle ? (
          <>
            <strong>{cycle.title}</strong>
            <Text>
              {cycle.startDate} — {cycle.endDate} · {done} / {items.length}{' '}
              units completed
            </Text>
            {!!items.length && (
              <progress
                aria-label="Cycle execution"
                value={done}
                max={items.length}
              />
            )}
          </>
        ) : (
          <Text>
            {isError
              ? 'Cycle unavailable'
              : data
                ? 'No active cycle'
                : 'Loading…'}
          </Text>
        )}
        <a href="#/planning">
          {cycle?.status === 'PENDING_REVIEW'
            ? 'Review cycle'
            : 'Manage cycles'}
        </a>
      </div>
    </Card>
  );
}

export function Cycles() {
  const { data, isError, refetch } = api.useCycleSnapshotQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30000,
  });
  const [send, { isLoading }] = api.useCycleCommandMutation();
  const [error, setError] = useState('');
  const [reviewId, setReviewId] = useState('');
  const [carryOnly, filterCarry] = useState(false);
  async function save(command: CycleCommand, form?: HTMLFormElement) {
    setError('');
    try {
      await send(command).unwrap();
      form?.reset();
      setReviewId('');
    } catch (e) {
      setError(
        (e as { data?: { message?: string } }).data?.message ??
          'Could not save changes. Please retry.',
      );
    }
  }
  if (isError)
    return (
      <Alert variant="danger">
        Could not load cycles. <Button onClick={() => refetch()}>Retry</Button>
      </Alert>
    );
  if (!data) return <Text>Loading cycles…</Text>;
  const { today, units, cycles } = data;
  const current = cycles.find(
    (c) => c.status === 'ACTIVE' || c.status === 'PENDING_REVIEW',
  );
  const drafts = cycles.filter(
    (c) => c.status === 'DRAFT' && c.endDate >= today,
  );
  const available = units.filter(
    (u) =>
      outstanding(u) &&
      !cycles.some(
        (c) =>
          c.status !== 'CLOSED' && c.items.some((i) => i.unitId === u.unitId),
      ),
  );
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void save(
      {
        action: 'create',
        title: String(f.get('title')),
        startDate: String(f.get('start')),
        endDate: String(f.get('end')),
      },
      e.currentTarget,
    );
  }
  return (
    <section className={styles.form}>
      <Heading as="h2" size="lg">
        Cycles
      </Heading>
      <Card surface="frost">
        <Heading as="h3" size="md">
          Plan a cycle
        </Heading>
        <Form check={checkCycleDates} className={styles.form} onSubmit={create}>
          <Field label="Cycle name">
            <Input
              name="title"
              required
              maxLength={200}
              pattern=".*\S.*"
              placeholder="100 days · Foundation"
            />
          </Field>
          <div className={styles.grid}>
            <Field label="Start">
              <Input name="start" type="date" defaultValue={today} required />
            </Field>
            <Field label="End">
              <Input
                name="end"
                type="date"
                min={today}
                defaultValue={new Date(Date.parse(today) + 99 * 86400000)
                  .toISOString()
                  .slice(0, 10)}
                required
              />
            </Field>
          </div>
          <FormActions>
            {[30, 60, 90, 100].map((days) => (
              <Button
                type="button"
                variant="secondary"
                key={days}
                onClick={(e) => {
                  const form = e.currentTarget.closest('form');
                  const start =
                    form?.querySelector<HTMLInputElement>('input[name=start]');
                  const end =
                    form?.querySelector<HTMLInputElement>('input[name=end]');
                  if (start?.value && end) {
                    end.value = new Date(
                      Date.parse(start.value) + (days - 1) * 86400000,
                    )
                      .toISOString()
                      .slice(0, 10);
                    end.dispatchEvent(new Event('input', { bubbles: true }));
                  }
                }}
              >
                {days} days
              </Button>
            ))}

            <Button disabled={isLoading}>Create draft</Button>
          </FormActions>
        </Form>
      </Card>
      {error && <Alert variant="danger">{error}</Alert>}
      {cycles.some((c) => c.items.some((i) => i.carryCount > 0)) && (
        <label>
          <Checkbox
            checked={carryOnly}
            onCheckedChange={(v) => filterCarry(v === true)}
          />{' '}
          Show only carried units in lists
        </label>
      )}
      {cycles.map((c) => {
        const open = reviewItems(c);
        const closed = c.status === 'CLOSED';
        const reviewing = reviewId === c.id;
        return (
          <Card key={c.id} surface="frost">
            <div className={styles.cardHeader}>
              <Heading as="h3" size="md">
                {c.title}
              </Heading>
              <Text>{c.status.replace('_', ' ')}</Text>
            </div>
            <Text>
              {c.startDate} – {c.endDate} ·{' '}
              {c.items.filter((i) => i.status === 'COMPLETED').length} completed
              · {c.items.filter(outstanding).length} unfinished
            </Text>
            <CycleResources
              cycle={c}
              targets={data.targets ?? []}
              save={save}
              busy={isLoading}
              reviewing={reviewing}
            />
            {c.items
              .filter((i) => !carryOnly || reviewing || i.carryCount > 0)
              .map((i) => (
                <div key={i.unitId} className={styles.milestone}>
                  <div>
                    <strong>{i.title}</strong>
                    {closed && c.budget?.reviewReasons?.[i.unitId] && (
                      <Text>
                        Moved forward: {c.budget.reviewReasons[i.unitId]}
                      </Text>
                    )}
                    {i.carryCount > 0 && (
                      <Text>
                        Carry-over ×{i.carryCount} · {i.reason}
                      </Text>
                    )}
                  </div>
                  <Text>{i.status.replace('_', ' ')}</Text>
                </div>
              ))}
            {closed && <Text>Review: {c.review}</Text>}
            {!closed && !reviewing && (
              <div className={styles.form}>
                {c.status !== 'PENDING_REVIEW' &&
                  (available.length > 0 ? (
                    <Form
                      className={styles.actions}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void save({
                          action: 'assign',
                          id: c.id,
                          unitId: String(
                            new FormData(e.currentTarget).get('unit'),
                          ),
                        });
                      }}
                    >
                      <Field label="Unassigned working unit">
                        <Select
                          key={available[0].unitId}
                          defaultValue={available[0].unitId}
                          name="unit"
                          options={available.map((u) => ({
                            label: u.title,
                            value: u.unitId,
                          }))}
                        />
                      </Field>
                      <FormActions>
                        <Button variant="secondary" disabled={isLoading}>
                          Assign unit
                        </Button>
                      </FormActions>
                    </Form>
                  ) : (
                    <Text>
                      No unassigned units. Create working units in Goals.
                    </Text>
                  ))}
                {c.status === 'DRAFT' && (
                  <details>
                    <summary>Edit draft</summary>
                    <Form
                      check={checkCycleDates}
                      className={styles.form}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void save({
                          action: 'edit',
                          id: c.id,
                          title: String(f.get('title')),
                          startDate: String(f.get('start')),
                          endDate: String(f.get('end')),
                        });
                      }}
                    >
                      <Field label="Cycle name">
                        <Input
                          name="title"
                          required
                          maxLength={200}
                          defaultValue={c.title}
                        />
                      </Field>
                      <div className={styles.grid}>
                        <Field label="Start">
                          <Input
                            name="start"
                            type="date"
                            defaultValue={c.startDate}
                            required
                          />
                        </Field>
                        <Field label="End">
                          <Input
                            name="end"
                            type="date"
                            min={today}
                            defaultValue={c.endDate}
                            required
                          />
                        </Field>
                      </div>
                      <FormActions>
                        <Button disabled={isLoading}>Save draft</Button>
                      </FormActions>
                    </Form>
                  </details>
                )}
                {c.status === 'DRAFT' ? (
                  <div className={styles.actions}>
                    <Button
                      disabled={
                        isLoading ||
                        !!current ||
                        c.startDate > today ||
                        c.endDate < today
                      }
                      onClick={() => save({ action: 'activate', id: c.id })}
                    >
                      Activate
                    </Button>
                    {current && (
                      <Text>Review and close {current.title} first.</Text>
                    )}
                  </div>
                ) : (
                  <div>
                    <Button onClick={() => setReviewId(c.id)}>
                      Review cycle
                    </Button>
                  </div>
                )}
              </div>
            )}
            {reviewing && !closed && (
              <Form
                className={styles.form}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void save({
                    action: 'close',
                    id: c.id,
                    review: String(f.get('review')),
                    nextId: f.get('destination')?.toString(),
                    reasons: Object.fromEntries(
                      open.map((i) => [i.unitId, String(f.get(i.unitId))]),
                    ),
                  });
                }}
              >
                <Field label="Cycle review">
                  <Input
                    name="review"
                    required
                    maxLength={2000}
                    pattern=".*\S.*"
                  />
                </Field>
                {open.length > 0 &&
                  (drafts.length ? (
                    <Field label="Carry unfinished work to">
                      <Select
                        key={drafts[0].id}
                        name="destination"
                        defaultValue={drafts[0].id}
                        options={drafts.map((d) => ({
                          value: d.id,
                          label: d.title,
                        }))}
                      />
                    </Field>
                  ) : (
                    <Text>Unfinished work will move to a new draft.</Text>
                  ))}
                {open.map((i) => (
                  <Field
                    key={i.unitId}
                    label={'Carry-over reason · ' + i.title}
                  >
                    <Input
                      name={i.unitId}
                      required
                      maxLength={200}
                      pattern=".*\S.*"
                    />
                  </Field>
                ))}
                <FormActions>
                  {open.length > 1 && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={(e) => {
                        const form = e.currentTarget.form;
                        if (!form) return;
                        const reason = new FormData(form)
                          .get(open[0].unitId)
                          ?.toString()
                          .trim();
                        if (!reason) {
                          setError(
                            'Enter the first carry-over reason before copying.',
                          );
                          return;
                        }
                        setError('');
                        for (const item of open.slice(1)) {
                          const field = form.elements.namedItem(item.unitId);
                          if (
                            field instanceof HTMLInputElement &&
                            !field.value.trim()
                          ) {
                            field.value = reason;
                            field.dispatchEvent(
                              new Event('input', { bubbles: true }),
                            );
                          }
                        }
                      }}
                    >
                      Copy first reason to empty fields
                    </Button>
                  )}

                  <Button disabled={isLoading}>Review &amp; close</Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setReviewId('')}
                  >
                    Back
                  </Button>
                </FormActions>
              </Form>
            )}
          </Card>
        );
      })}
    </section>
  );
}

function checkCycleDates(input: HTMLInputElement, form: HTMLFormElement) {
  const start = form.elements.namedItem('start');
  if (
    input.name === 'end' &&
    input.value &&
    start instanceof HTMLInputElement &&
    input.value < start.value
  )
    return 'End date must be on or after the start date.';
}
