const fs = require('fs');
const path = require('path');

const nativePath = path.join(__dirname, '..', 'node_modules', 'rollup', 'dist', 'native.js');
if (!fs.existsSync(nativePath)) process.exit(0);

let source = fs.readFileSync(nativePath, 'utf8');
const replacement =
  "const nativeModule = require('@rollup/wasm-node/dist/native.js');";

if (!source.includes(replacement)) {
  source = source.replace(
    /const nativeModule = requireWithFriendlyError\([\s\S]*?\n\);\n\nconst \{ parse, parseAsync/,
    `${replacement}\n\nconst { parse, parseAsync`
  );
  fs.writeFileSync(nativePath, source);
}
