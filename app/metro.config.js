// Expo + npm-workspaces monorepo Metro config.
// Deps hoist to the repo root node_modules, so Metro must watch the root and resolve
// modules from both app/node_modules and the root. Standard Expo monorepo setup.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

// 1. Watch the whole monorepo (so /shared changes hot-reload too).
config.watchFolders = [workspaceRoot];

// 2. Resolve from the app first, then the hoisted root node_modules.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

module.exports = config;
