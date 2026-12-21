export interface IModuleRoute {
  basePath: string;
  title: string;
}

export interface IModuleDefinition {
  name: string;
  route: IModuleRoute;
  appExpose: string;
}

export interface IModule {
  definition: IModuleDefinition;
  adapter?: IModuleAdapter;
}

export interface IModuleAdapter {
  getMockHandlers(): unknown[];
}
