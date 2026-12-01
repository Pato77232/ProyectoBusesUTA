const { prepareDemoFleet, summarize } = require('./demo-fleet/plan');
function main(args = process.argv.slice(2)) {
  try {
    if (args.length > 1 || (args.length === 1 && args[0] !== '--plan')) throw new Error();
    process.stdout.write(JSON.stringify(summarize(prepareDemoFleet()), null, 2) + '\n');
    return 0;
  } catch {
    process.stderr.write(
      'No se pudo preparar C-20. Usa --plan; este comando no carga datos ni acepta credenciales.\n',
    );
    return 1;
  }
}
if (require.main === module) process.exitCode = main();
module.exports = main;
