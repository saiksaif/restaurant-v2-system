const fs = require("fs");
const path = require("path");
require("dotenv").config({ quiet: true });

const root = path.resolve(__dirname, "..");
const required = [
  "VITE_API_BASE_URL"
];

const optional = [
  "POS_FRONTEND_HOST",
  "POS_FRONTEND_PORT"
];

const errors = [];
for (const key of required) {
  if (!process.env[key] || String(process.env[key]).trim() === "") {
    errors.push(`Missing required env var: ${key}`);
  }
}

const nodeVersion = process.versions.node;
const major = Number(nodeVersion.split(".")[0]);
if (!Number.isFinite(major) || major < 22) {
  errors.push(`Node.js 22.x is required for production; current version is ${nodeVersion}`);
}

if (!/^https?:\/\//.test(process.env.VITE_API_BASE_URL || "")) {
  errors.push("VITE_API_BASE_URL must be an absolute HTTP(S) URL");
}

for (const file of ["ecosystem.config.cjs", ".node-version", ".nvmrc", ".env.example"]) {
  if (!fs.existsSync(path.join(root, file))) errors.push(`Missing required file: ${file}`);
}

if (errors.length) {
  console.error("Production environment check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Production environment check passed.");
console.log(`Node.js: ${nodeVersion}`);
console.log(`Configured env vars: ${[...required, ...optional].filter((key) => process.env[key]).join(", ")}`);
