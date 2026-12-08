import * as turso from "@celest-dev/pulumi-turso";
import * as pulumi from "@pulumi/pulumi";
import * as random from "@pulumi/random";
import * as vercel from "@pulumiverse/vercel";

// One stack (`prod`) owns everything: production and preview deployments, and their databases.
// The setup steps and config keys are in docs/architecture.md, "Infrastructure".

const PROJECT_NAME = "recommend-o";
const GITHUB_REPO = "sam-w/recommendo";
/** Vercel gives a new project `<name>.vercel.app` when that name is free. */
const PRODUCTION_ORIGIN = `https://${PROJECT_NAME}.vercel.app`;

const config = new pulumi.Config();
/** An existing Turso group; it sets the databases' region. The free plan allows only one. */
const tursoGroup = config.get("tursoGroup") ?? "default";

type Target = "production" | "preview";

/** A Turso database and a full-access token for it. */
function database(name: string, options: { protect: boolean }) {
  const db = new turso.Database(name, { name, group: tursoGroup }, options);
  const token = new turso.DatabaseToken(`${name}-token`, { database: db.name });
  return { url: pulumi.interpolate`libsql://${db.hostname}`, authToken: token.token };
}

// User data is protected from `pulumi destroy`; the caches can always be refetched.
const databases = {
  production: {
    data: database("recommendo-prod", { protect: true }),
    cache: database("recommendo-cache-prod", { protect: false }),
  },
  preview: {
    data: database("recommendo-dev", { protect: true }),
    cache: database("recommendo-cache-dev", { protect: false }),
  },
} satisfies Record<Target, unknown>;

const authSecret = (target: Target) =>
  new random.RandomPassword(`better-auth-secret-${target}`, { length: 48, special: false }).result;

const project = new vercel.Project("web", {
  name: PROJECT_NAME,
  framework: "sveltekit-1",
  nodeVersion: "24.x",
  rootDirectory: "packages/web",
  gitRepository: { type: "github", repo: GITHUB_REPO, productionBranch: "main" },
});

const shared = {
  TMDB_API_TOKEN: config.requireSecret("tmdbApiToken"),
  MOTN_API_KEY: config.requireSecret("motnApiKey"),
  GOOGLE_CLIENT_ID: config.require("googleClientId"),
  GOOGLE_CLIENT_SECRET: config.requireSecret("googleClientSecret"),
  // One key pair for both targets: subscriptions are tied to it, and each target has its own
  // database of them.
  VAPID_PUBLIC_KEY: config.require("vapidPublicKey"),
  VAPID_PRIVATE_KEY: config.requireSecret("vapidPrivateKey"),
  VAPID_SUBJECT: config.require("vapidSubject"),
};

function envFor(target: Target): Record<string, pulumi.Input<string>> {
  const { data, cache } = databases[target];
  return {
    ...shared,
    DATABASE_URL: data.url,
    DATABASE_AUTH_TOKEN: data.authToken,
    CACHE_DATABASE_URL: cache.url,
    CACHE_DATABASE_AUTH_TOKEN: cache.authToken,
    // TODO (milestone 6): previews have their own origins, so sign-in on them needs Better Auth's
    // oAuthProxy through production. Until then previews render but can't sign in.
    BETTER_AUTH_URL: PRODUCTION_ORIGIN,
    BETTER_AUTH_SECRET: authSecret(target),
  };
}

for (const target of ["production", "preview"] as const) {
  for (const [key, value] of Object.entries(envFor(target))) {
    new vercel.ProjectEnvironmentVariable(`${target}-${key}`, {
      projectId: project.id,
      key,
      value,
      targets: [target],
      sensitive: true,
    });
  }
}

// Vercel only uses the root package.json's `packageManager` (pnpm 12) through Corepack.
new vercel.ProjectEnvironmentVariable("corepack", {
  projectId: project.id,
  key: "ENABLE_EXPERIMENTAL_COREPACK",
  value: "1",
  targets: ["production", "preview"],
  sensitive: false,
});

export const productionUrl = PRODUCTION_ORIGIN;
export const googleRedirectUri = `${PRODUCTION_ORIGIN}/api/auth/callback/google`;
// For `pnpm --filter web db:migrate`; see docs/architecture.md, "Migrations".
export const devDatabaseUrl = databases.preview.data.url;
export const devDatabaseAuthToken = databases.preview.data.authToken;
export const prodDatabaseUrl = databases.production.data.url;
export const prodDatabaseAuthToken = databases.production.data.authToken;
