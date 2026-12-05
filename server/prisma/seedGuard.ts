const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "postgres"]);

// The seed wipes every table. It must never run against a deployed database.
export const assertLocalDatabase = (
  url: string | undefined,
  env: NodeJS.ProcessEnv = process.env
): void => {
  if (!url) throw new Error("Refusing to seed: DATABASE_URL is not set.");

  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("Refusing to seed: DATABASE_URL is not a valid URL.");
  }

  if (LOCAL_HOSTS.has(host) || env.SEED_ALLOW_REMOTE === "1") return;
  throw new Error(
    `Refusing to seed ${host}: the seed deletes all data. ` +
      "Use a local database, or set SEED_ALLOW_REMOTE=1 for a fresh remote one."
  );
};
