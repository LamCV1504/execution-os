import '../src/styles/index.scss';

import type { Preview } from '@storybook/react-vite';

document.documentElement.dataset.uiStyle = 'glass';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Global theme',
      defaultValue: 'light',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: ['light', 'dark'],
        dynamicTitle: true,
      },
    },
  },

  decorators: [
    (Story, context) => {
      const theme = context.globals.theme ?? 'light';
      document.documentElement.dataset.theme = theme;
      return (
        <div data-theme={theme}>
          <Story />
        </div>
      );
    },
  ],
};

export default preview;
