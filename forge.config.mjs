import MakerZIP from '@electron-forge/maker-zip';
import VitePlugin from '@electron-forge/plugin-vite';
import PublisherGitHub from '@electron-forge/publisher-github';

export default {
  packagerConfig: {
    name: 'Pupillometry',
    executableName: 'pupillometry',
    appBundleId: 'com.github.frown00.Pupillometry',
    appCategoryType: 'public.app-category.education',
    asar: true,
    extraResource: ['./assets', './data'],
    icon: './assets/icon',
  },
  makers: [
    new MakerZIP({}, ['darwin', 'win32', 'linux']),
  ],
  publishers: [
    new PublisherGitHub({
      repository: {
        owner: 'Frown00',
        name: 'Pupillometry',
      },
      draft: true,
      generateReleaseNotes: true,
    }),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: 'src/main/main.ts',
          config: 'vite.main.config.mjs',
          target: 'main',
        },
        {
          entry: 'src/main/preload.js',
          config: 'vite.preload.config.mjs',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mjs',
        },
      ],
    }),
  ],
};
