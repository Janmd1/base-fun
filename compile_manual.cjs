const fs = require('fs');
const solc = require('solc');

const source = fs.readFileSync('contracts/TokenFactory.sol', 'utf8');
const input = {
  language: 'Solidity',
  sources: { 'TokenFactory.sol': { content: source } },
  settings: { outputSelection: { '*': { '*': ['*'] } } }
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

// Check for errors in the Solidity code
if (output.errors) {
    console.error(output.errors);
    process.exit(1);
}

// Find the contract name automatically
const fileOutput = output.contracts['TokenFactory.sol'];
const contractName = Object.keys(fileOutput)[0];
const contract = fileOutput[contractName];

console.log("Found contract:", contractName);

// Create the directory if it doesn't exist
const dir = 'artifacts/contracts/TokenFactory.sol';
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

// Save the file
fs.writeFileSync(`${dir}/TokenFactory.json`, JSON.stringify(contract));
console.log("Artifact created successfully!");