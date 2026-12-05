/**
 * Published guides for moving off a package, written by the people who know: the
 * replacement's maintainers or the package's own. Curated by hand and checked by visiting
 * each link. Never generated: a wrong migration guide is worse than none.
 */

export interface MigrationGuide {
  title: string;
  url: string;
  /** Who wrote it, shown so readers can judge the source. */
  publisher: string;
}

const YOU_DONT_NEED_LODASH: MigrationGuide = {
  title: "You Don't Need Lodash/Underscore",
  url: "https://github.com/you-dont-need/You-Dont-Need-Lodash-Underscore",
  publisher: "you-dont-need",
};

const REQUEST_ALTERNATIVES: MigrationGuide = {
  title: "Alternative libraries to request",
  url: "https://github.com/request/request/issues/3143",
  publisher: "request maintainers",
};

export const MIGRATION_GUIDES: Readonly<Record<string, readonly MigrationGuide[]>> = {
  moment: [
    {
      title: "You Don't Need Moment.js",
      url: "https://github.com/you-dont-need/You-Dont-Need-Momentjs",
      publisher: "you-dont-need",
    },
  ],
  lodash: [YOU_DONT_NEED_LODASH],
  underscore: [YOU_DONT_NEED_LODASH],
  request: [REQUEST_ALTERNATIVES],
  "request-promise": [REQUEST_ALTERNATIVES],
  "request-promise-native": [REQUEST_ALTERNATIVES],
  jest: [
    {
      title: "Migrating from Jest",
      url: "https://vitest.dev/guide/migration/jest",
      publisher: "Vitest",
    },
  ],
  enzyme: [
    {
      title: "Migrate from Enzyme",
      url: "https://testing-library.com/docs/react-testing-library/migrate-from-enzyme/",
      publisher: "Testing Library",
    },
  ],
  redux: [
    {
      title: "Migrating to Modern Redux",
      url: "https://redux.js.org/usage/migrating-to-modern-redux",
      publisher: "Redux",
    },
  ],
  eslint: [
    {
      title: "Migrate from ESLint",
      url: "https://biomejs.dev/guides/migrate-eslint-prettier/#migrate-from-eslint",
      publisher: "Biome",
    },
  ],
  prettier: [
    {
      title: "Migrate from Prettier",
      url: "https://biomejs.dev/guides/migrate-eslint-prettier/#migrate-from-prettier",
      publisher: "Biome",
    },
  ],
  tslint: [
    {
      title: "tslint-to-eslint-config",
      url: "https://github.com/typescript-eslint/tslint-to-eslint-config",
      publisher: "typescript-eslint",
    },
  ],
  "react-scripts": [
    {
      title: "Sunsetting Create React App",
      url: "https://react.dev/blog/2025/02/14/sunsetting-create-react-app",
      publisher: "React",
    },
  ],
};

export function guidesFor(name: string): readonly MigrationGuide[] {
  return Object.hasOwn(MIGRATION_GUIDES, name) ? MIGRATION_GUIDES[name] : [];
}
