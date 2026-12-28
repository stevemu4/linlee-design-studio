#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
node build.cjs
executable="$(plutil -extract CFBundleExecutable raw Mac/Info.plist)"
app="dist/$executable.app"
opts=(-O)
if [[ "${1:-}" = test ]]; then
  app="dist/$executable-Test.app"
  opts=(-D STUDIO_TEST qa/StudioUI.swift)
fi
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp dist/index.html "$app/Contents/Resources/index.html"
cp Mac/Info.plist "$app/Contents/"
if [[ "${1:-}" = test ]];then
 sed -i '' 's/studio.linlee.design.second/studio.linlee.design.qa22/' "$app/Contents/Info.plist"
fi
if [[ ! -f Mac/AppIcon.icns ]];then
  echo "请先按 README 生成应用图标"; exit 1
fi
cp Mac/AppIcon.icns "$app/Contents/Resources/"
swiftc -swift-version 5 -parse-as-library -target arm64-apple-macosx14.0 -module-cache-path "$PWD/dist/swiftcache" "${opts[@]}" Mac/Models.swift Mac/Direction.swift Mac/Studio.swift -o "$app/Contents/MacOS/$executable"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
