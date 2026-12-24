import { defineConfig } from "vite";

export default defineConfig({
  plugins: [{
    name: "mosslight-development-entry",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] === "/") request.url = `/game.html${request.url.slice(1)}`;
        next();
      });
    },
  }],
});
