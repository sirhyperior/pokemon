import { leagueTemplate } from "./scripts/league-template.mjs";
import { defineConfig } from "vite";

export default defineConfig({
  server: { watch: { ignored: ["**/.tools/**", "**/local/**"] } },
  plugins: [{
    name: "mosslight-development-entry",
    configureServer(server) {
      // Use live source in development even when the offline build is present.
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split("?")[0];
        if (!["/", "/index.html", "/top-student.html"].includes(path)) return next();
        try {
          const template = await leagueTemplate(path === "/top-student.html");
          const html = await server.transformIndexHtml("/index.html", template);
          response.setHeader("Content-Type", "text/html; charset=utf-8");
          response.end(html);
        } catch (error) {
          next(error);
        }
      });
    },
  }],
});
