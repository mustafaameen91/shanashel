// Runs once per server start. Background jobs only run in the Node.js runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.DISABLE_JOBS !== "1") {
    const { startJobs } = await import("./lib/jobs");
    startJobs();
  }
}
