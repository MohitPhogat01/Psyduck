// The mobile/browser app talks to the hosted API. Server rendering is needed
// only for API exports; keep the everyday app preview a single-page app.
module.exports = ({ config }) => {
  if (process.env.PSYDUCK_API_BUILD !== "1") return config;
  return {
    ...config,
    web: { ...config.web, output: "static" },
    plugins: config.plugins.map((plugin) =>
      Array.isArray(plugin) && plugin[0] === "expo-router"
        ? ["expo-router", { ...plugin[1], apiRoutes: true }]
        : plugin,
    ),
  };
};
