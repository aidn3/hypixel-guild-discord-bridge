#!/usr/bin/env bash
set -euo pipefail

echo deleting old cache
rm -rf build/bundle

echo compiling and rolling up the source code
npx rollup --config rollup.config.js --validate --failAfterWarnings --logLevel debug

cd build/bundle
echo downloading dependencies
npm ci --omit=dev --ignore-scripts --verbose

echo creating virtual file system
zip -q -r vfs.zip ./* -x "./vfs.zip"

echo creating bundle artifact
zip -r ../bundle.zip . -x "./node_modules/*" -x "./vfs.zip"

echo building executable artifact
node --build-sea ../../sea-config.json

echo testing bundle artifact
cd ..

echo all done.
