import type { IModuleDefinition } from '@execution-os/contracts';
import { loadProviderModule, PROVIDERS } from '../../mf';

const moduleCache = new Map<string, IModuleDefinition>();

export async function resolveModule(name: string): Promise<IModuleDefinition> {
  const cached = moduleCache.get(name);

  if (cached) {
    return cached;
  }

  const provider = PROVIDERS.find((item) => item.alias === name);

  if (!provider) {
    throw new Error(`Unknown MFE module "${name}".`);
  }

  const exposedModule = await loadProviderModule<
    | IModuleDefinition
    | {
        default?: {
          definition?: IModuleDefinition;
        };
        definition?: IModuleDefinition;
      }
  >(
    provider.alias,
    './module',
  );

  const definition =
    'name' in exposedModule
      ? exposedModule
      : exposedModule.default?.definition ?? exposedModule.definition;

  if (!definition?.name || !definition.route || !definition.appExpose) {
    throw new Error(
      `Provider "${name}" exposed an invalid module definition.`,
    );
  }

  moduleCache.set(name, definition);

  return definition;
}
