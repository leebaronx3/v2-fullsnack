import base from './playwright.config.ts';

// The same tests against the demo, where the API runs in the browser. There is no server at all here.
const ROOT = 3192;
const PAGES = 3193;
const FOLDER = '/v2-fullsnack/';

export default {
  ...base,
  // Two people in two browsers can't meet in the demo.
  grepInvert: /@server/,
  use: { ...base.use, baseURL: `http://localhost:${ROOT}` },
  projects: [
    { ...base.projects?.[0], testIgnore: 'pages.spec.ts' },
    { ...base.projects?.[1] },
    { name: 'pages', testMatch: 'pages.spec.ts', use: { baseURL: `http://localhost:${PAGES}${FOLDER}` } },
  ],
  // One after the other, because both builds use client/dist on the way.
  webServer: {
    command: `BASE_PATH=/ npm run build:demo -w client && rm -rf .demo && mkdir .demo && cp -r client/dist .demo/root && BASE_PATH=${FOLDER} npm run build:demo -w client && cp -r client/dist .demo/pages && (node e2e/pages-server.ts .demo/root / ${ROOT} & node e2e/pages-server.ts .demo/pages ${FOLDER} ${PAGES})`,
    port: PAGES,
    timeout: 120_000,
  },
};
