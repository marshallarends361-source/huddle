import { createRequire } from "node:module";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);
const apiHandlers = new Map([
  ["/api/config", require("./api/config.js")],
  ["/api/livekit-token", require("./api/livekit-token.js")],
  ["/api/owner", require("./api/owner.js")],
]);

export default defineConfig({
  server: {
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url || "/", "http://localhost").pathname;
        const handler = apiHandlers.get(path);
        if (!handler) {
          next();
          return;
        }

        if (request.method === "POST") {
          let rawBody = "";
          for await (const chunk of request) {
            rawBody += chunk;
            if (rawBody.length > 64_000) {
              response.statusCode = 413;
              response.end(JSON.stringify({ error: "The request is too large." }));
              return;
            }
          }
          try {
            request.body = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: "The request body must be valid JSON." }));
            return;
          }
        }

        const apiResponse = {
          status(code) {
            response.statusCode = code;
            return apiResponse;
          },
          setHeader(name, value) {
            response.setHeader(name, value);
          },
          json(body) {
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify(body));
          },
        };

        try {
          await handler(request, apiResponse);
        } catch (error) {
          console.error("Local API request failed:", error);
          if (!response.headersSent) response.statusCode = 500;
          if (!response.writableEnded) {
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ error: "The local API request failed." }));
          }
        }
      });
    },
  },
});
