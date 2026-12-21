import type { Meta, StoryObj } from '@storybook/react-vite';
import { Icon, type IconName } from './index';

const names: IconName[] = [
  'home',
  'target',
  'flag',
  'check',
  'list',
  'timer',
  'calendar',
  'bar-chart',
];
const meta = {
  title: 'Icon',
  component: Icon,
  args: { name: 'timer', size: 24 },
  argTypes: { name: { control: 'select', options: names } },
} satisfies Meta<typeof Icon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Gallery: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
      {names.map((name) => (
        <span
          key={name}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
          }}
        >
          <Icon {...args} name={name} /> {name}
        </span>
      ))}
    </div>
  ),
};
