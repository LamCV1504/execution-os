import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  FormActions,
} from '@execution-os/design-system';
import { prompts, type Prompt, type Decision } from '@execution-os/contracts';

const titles = {
  early: 'Complete goal',
  cancel: 'Cancel work',
  checklist: 'Complete unit',
  reopen: 'Reopen goal',
};
export function useWorkTransition() {
  const [pending, setPending] = useState<{
    prompt: Prompt;
    resolve: (choice?: Decision) => void;
  }>();
  function decide(choice?: Decision) {
    pending?.resolve(choice);
    setPending(undefined);
  }
  async function run<T>(write: (decision?: Decision) => Promise<T>) {
    try {
      return await write();
    } catch (error) {
      const prompt = (error as { data?: { prompt?: Prompt } })?.data?.prompt;
      if (!prompt || !Object.hasOwn(prompts, prompt)) throw error;
      const choice = await new Promise<Decision | undefined>((resolve) =>
        setPending({ prompt, resolve }),
      );
      if (choice) return write(choice);
    }
  }
  return {
    run,
    confirmation: pending && (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) decide();
        }}
      >
        <DialogContent>
          <DialogTitle>{titles[pending.prompt]}</DialogTitle>
          <DialogDescription>{prompts[pending.prompt]}</DialogDescription>
          <FormActions>
            <Button variant="secondary" onClick={() => decide()}>
              Back
            </Button>
            {pending.prompt === 'early' ? (
              <>
                <Button
                  variant="secondary"
                  onClick={() => decide('cancelRemaining')}
                >
                  Cancel remaining
                </Button>
                <Button onClick={() => decide('keep')}>Keep work</Button>
              </>
            ) : (
              <Button
                onClick={() =>
                  decide(pending.prompt === 'reopen' ? 'reopenGoal' : 'confirm')
                }
              >
                {pending.prompt === 'cancel'
                  ? 'Confirm cancellation'
                  : pending.prompt === 'checklist'
                    ? 'Complete anyway'
                    : 'Reopen goal'}
              </Button>
            )}
          </FormActions>
        </DialogContent>
      </Dialog>
    ),
  };
}
