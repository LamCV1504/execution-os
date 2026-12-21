import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { App } from '../App';

const root = createRootRoute();
const overview = createRoute({
  getParentRoute: () => root,
  path: '/',
  component: App,
});

export const router = createRouter({ routeTree: root.addChildren([overview]) });
