const fs = require('fs');
const dotenv = require('dotenv');
const content = fs.readFileSync('.env.local', 'utf8');
const envVars = dotenv.parse(content);
const saStr = envVars['FIREBASE_SERVICE_ACCOUNT'];

// Step 1: remove outer surrounding quotes that dotenv left behind
let val = saStr;
if (val.startsWith('"') && val.endsWith('"')) {
  val = val.slice(1, -1);
}

// Step 2: unescape \" -> " 
val = val.replace(/\\"/g, '"');

// Step 3: fix \\n (literal backslash-n) in private_key -> \\n for JSON string encoding
// Actually at this point the private_key has \\n which is valid JSON escape for \n
// The problem is at position 187 in the private_key line -- let's see what's there

console.log('Position 180-210:', JSON.stringify(val.substring(180, 210)));

// The \\n in the PEM key should stay as-is for JSON (they represent actual newlines in PEM)
// Let's try parsing as-is
try {
  const parsed = JSON.parse(val);
  console.log('\nSUCCESS! project_id:', parsed.project_id);
  const pk = parsed.private_key;
  console.log('private_key has real newlines:', pk.includes('\n'));
} catch(e) {
  console.log('Parse failed:', e.message);
  
  // The issue is \\n in the private_key -- JSON doesn't know \\n inside a string value
  // We need to convert \\n inside the private_key to actual \n chars BEFORE parsing
  // Strategy: replace \\n with a placeholder, parse, then restore
  // But we can't easily target just private_key... 
  // Alternative: the \\n should be just \n inside the JSON string for a PEM key
  // i.e., "-----BEGIN...\nMIIE..." needs to be stored as "-----BEGIN...\\nMIIE..." in JSON
  // So \\n in the value = literal \n in PEM = correct
  // But the issue is that after unescaping \", we have \\n which is fine for JSON...
  // Unless the original had \\\\n (4 backslashes) which becomes \\n after unescaping
  
  console.log('\nDetailed chars at position 185-195:');
  for(let i = 185; i < 195; i++) {
    console.log(i, val.charCodeAt(i), val[i]);
  }
}
