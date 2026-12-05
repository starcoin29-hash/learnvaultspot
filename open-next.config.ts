import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // For best results consider enabling R2 incremental caching later:
  // https://opennext.js.org/cloudflare/caching
});
