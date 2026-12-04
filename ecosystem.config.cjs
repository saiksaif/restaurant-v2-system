const root = __dirname;

module.exports = {
  apps: [
    {
      name: "pfc-pos-frontend",
      cwd: root,
      script: "scripts/serve-frontend.js",
      interpreter: "node",
      autorestart: true,
      max_memory_restart: "256M",
      env: {
        NODE_ENV: "production",
        POS_FRONTEND_HOST: "127.0.0.1",
        POS_FRONTEND_PORT: "4829",
        VITE_API_BASE_URL: "https://api.pakfrichicks.com",
        VITE_PROTO_MAPS_KEY: "0a366bcedd26967a"
      }
    }
  ]
};
