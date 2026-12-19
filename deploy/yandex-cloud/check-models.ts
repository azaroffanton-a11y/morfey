import { checkProxyAPIModels } from "../../src/lib/model-provider.server";
try {
  await checkProxyAPIModels();
  console.log("ProxyAPI: all five configured models are available to this key. No inference requested.");
} catch (error) {
  // Only our sanitized messages are safe to print; never dump provider responses.
  const { ProxyAPIError } = await import("../../src/lib/model-provider.server");
  console.error(error instanceof ProxyAPIError ? error.message : "ProxyAPI catalog check failed. Deployment stopped.");
  process.exitCode = 1;
}
