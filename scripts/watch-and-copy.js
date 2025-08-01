#!/usr/bin/env node

const { spawn } = require("child_process");
const chokidar = require("chokidar");
const fs = require("fs-extra");
const path = require("path");

const CONSUMER_PROJECT_PATH = "/Users/gautambansal/Coding/Toddle/web-app";
const PACKAGE_NAME = "@gautam-bansal-toddle/transcript-poc";

if (!CONSUMER_PROJECT_PATH) {
  console.error(
    "❌ Please set CONSUMER_PROJECT_PATH environment variable to your consuming project path"
  );
  console.log(
    "Example: CONSUMER_PROJECT_PATH=/path/to/your/consuming/project npm run watch:dev"
  );
  process.exit(1);
}

const targetPath = path.join(
  CONSUMER_PROJECT_PATH,
  "node_modules",
  PACKAGE_NAME
);

if (!fs.existsSync(targetPath)) {
  console.error(`❌ Package ${PACKAGE_NAME} not found in ${targetPath}`);
  console.log("Make sure your consuming project has this package installed");
  process.exit(1);
}

console.log("🚀 Starting development watch mode...");
console.log(`📦 Package: ${PACKAGE_NAME}`);
console.log(`🎯 Target: ${targetPath}`);

// Function to copy dist folder
async function copyDist() {
  try {
    const distPath = path.join(__dirname, "..", "dist");
    const targetDistPath = path.join(targetPath, "dist");

    if (fs.existsSync(distPath)) {
      await fs.copy(distPath, targetDistPath);
      console.log(`✅ Copied dist to ${targetDistPath}`);
    } else {
      console.log("⚠️  Dist folder not found, building first...");
    }
  } catch (error) {
    console.error("❌ Error copying dist:", error.message);
  }
}

// Initial build and copy
console.log("🔨 Building initial version...");
const buildProcess = spawn("npm", ["run", "build"], {
  stdio: "inherit",
  shell: true,
  cwd: path.join(__dirname, ".."),
});

buildProcess.on("close", (code) => {
  if (code === 0) {
    console.log("✅ Initial build completed");
    copyDist();

    // Start watching src files
    console.log("👀 Watching src files for changes...");
    const srcWatcher = chokidar.watch("src/**/*", {
      ignored: /node_modules/,
      persistent: true,
      cwd: path.join(__dirname, ".."),
    });

    let buildTimeout;
    srcWatcher.on("change", (filePath) => {
      console.log(`📝 File changed: ${filePath}`);

      // Debounce builds
      if (buildTimeout) clearTimeout(buildTimeout);
      buildTimeout = setTimeout(() => {
        console.log("🔨 Rebuilding...");
        const rebuildProcess = spawn("npm", ["run", "build"], {
          stdio: "inherit",
          shell: true,
          cwd: path.join(__dirname, ".."),
        });

        rebuildProcess.on("close", (code) => {
          if (code === 0) {
            console.log("✅ Rebuild completed");
            copyDist();
          } else {
            console.error("❌ Build failed");
          }
        });
      }, 500); // 500ms debounce
    });

    // Also watch dist folder for any manual changes
    const distWatcher = chokidar.watch("dist/**/*", {
      ignored: /node_modules/,
      persistent: true,
      cwd: path.join(__dirname, ".."),
    });

    distWatcher.on("change", () => {
      console.log("📦 Dist folder changed, copying...");
      copyDist();
    });

    console.log("🎉 Watch mode active! Press Ctrl+C to stop.");
  } else {
    console.error("❌ Initial build failed");
    process.exit(1);
  }
});

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n👋 Stopping watch mode...");
  process.exit(0);
});
