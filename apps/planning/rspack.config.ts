import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ModuleFederationPlugin } from '@module-federation/enhanced/rspack';
import { defineConfig } from '@rspack/cli';
import { rspack } from '@rspack/core';

// __dirname is undefined when @rspack/cli loads this config as ESM (it
// does, because the file uses `import` statements). Derive it from the
// module URL so the config works regardless of how the loader interprets it.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = 8101;
const NAME = 'planning';

// Read mode from the rspack CLI arg (`--mode=development|production`) so the
// config works the same on Windows + POSIX without depending on a shell
// `NODE_ENV=...` prefix.
export default defineConfig((_env, argv) => {
  const isDev = argv.mode !== 'production';
  return {
    context: __dirname,
    entry: { main: './src/index.ts' },
    output: {
      path: path.resolve(__dirname, 'dist'),
      publicPath: 'auto',
      uniqueName: NAME,
      // The federation dev server writes declaration files during production builds.
      clean: { keep: /^\.dev-server([\\/]|\.zip|$)/ },
    },
    devServer: {
      port: PORT,
      proxy: [{ context: ['/api'], target: 'http://127.0.0.1:3000' }],
      historyApiFallback: true,
      hot: true,
      allowedHosts: 'all',
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    },
    resolve: { extensions: ['...', '.ts', '.tsx', '.jsx'] },
    module: {
      parser: {
        'css/module': {
          namedExports: false,
        },
      },
      rules: [
        {
          test: /\.(j|t)sx?$/,
          exclude: [/node_modules/],
          use: {
            loader: 'builtin:swc-loader',
            options: {
              jsc: {
                parser: { syntax: 'typescript', tsx: true },
                transform: {
                  react: {
                    runtime: 'automatic',
                    development: isDev,
                  },
                },
              },
              env: {
                targets:
                  'Chrome >= 87, Firefox >= 78, Edge >= 88, Safari >= 14',
              },
            },
          },
        },
        {
          test: /\.module\.scss$/,
          type: 'css/module',
          use: [
            {
              loader: 'sass-loader',
            },
          ],
        },
        {
          test: /\.scss$/,
          exclude: /\.module\.scss$/,
          type: 'css',
          use: [
            {
              loader: 'sass-loader',
            },
          ],
        },
      ],
    },
    plugins: [
      new rspack.DefinePlugin({
        __PERSONAL__: JSON.stringify(!isDev || process.env.API_MODE === 'real'),
      }),
      // excludeChunks is REQUIRED on a provider: without it the federation
      // remoteEntry chunk gets injected into the standalone HTML and breaks
      // direct serves.
      new rspack.HtmlRspackPlugin({
        template: './index.html',
        excludeChunks: [NAME],
      }),
      new ModuleFederationPlugin({
        // Production builds must not keep the development type watcher alive.
        ...(isDev ? {} : { dev: false as const }),
        name: NAME,
        filename: 'remoteEntry.js',
        exposes: {
          './App': './src/App.tsx',
          './module': './src/app/module.ts',
        },
        shared: {
          react: {
            singleton: true,
          },
          'react-dom': {
            singleton: true,
          },
          'react-redux': {
            singleton: true,
          },
        },
        experiments: {
          asyncStartup: true,
        },
      }),
    ],
  };
});
