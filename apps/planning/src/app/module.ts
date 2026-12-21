import { IModule } from '@execution-os/contracts';
import { handlers } from '../mocks/handlers';

export const planningModule: IModule = {
  definition: {
    name: 'planning',
    route: {
      basePath: '/planning',
      title: 'Planning',
    },
    appExpose: './App',
  },

  adapter: {
    getMockHandlers() {
      return handlers;
    },
  },
};

export default planningModule;
