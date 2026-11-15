// ------------------------------------------------------------
// compile.js - turns SportSpaceBookings.sol into:
//   shared/SportSpaceBookings.abi.json   the ABI (how to talk to the contract)
//   shared/SportSpaceBookings.json       ABI + bytecode (needed to deploy it)
// Run with:  npm run compile:contract
// The backend and the frontend both import the ABI from the shared/ folder,
// so there is exactly one copy of it.
// ------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const solc = require('solc');

const CONTRACT_NAME = 'SportSpaceBookings';
const sourcePath = path.join(__dirname, CONTRACT_NAME + '.sol');
const outputFolder = path.join(__dirname, '..', 'shared');

const input = {
  language: 'Solidity',
  sources: { [CONTRACT_NAME + '.sol']: { content: fs.readFileSync(sourcePath, 'utf8') } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    // "paris" runs on Polygon PoS and on local test chains alike
    evmVersion: 'paris',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } }
  }
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

const errors = (output.errors || []).filter((e) => e.severity === 'error');
if (errors.length > 0) {
  errors.forEach((e) => console.error(e.formattedMessage));
  process.exit(1);
}

const compiled = output.contracts[CONTRACT_NAME + '.sol'][CONTRACT_NAME];
const abi = compiled.abi;
const bytecode = '0x' + compiled.evm.bytecode.object;

fs.mkdirSync(outputFolder, { recursive: true });
fs.writeFileSync(path.join(outputFolder, CONTRACT_NAME + '.abi.json'), JSON.stringify(abi, null, 2) + '\n');
fs.writeFileSync(
  path.join(outputFolder, CONTRACT_NAME + '.json'),
  JSON.stringify({ contractName: CONTRACT_NAME, compiler: solc.version(), abi, bytecode }, null, 2) + '\n'
);

console.log('Compiled ' + CONTRACT_NAME + ' with solc ' + solc.version());
console.log('ABI written to shared/' + CONTRACT_NAME + '.abi.json');
