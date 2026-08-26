import { generateManimPythonCode } from '../apps/web/lib/manim-generator';
import { loadEnv } from '@workspace/db';

loadEnv();

async function testGenerator() {
  console.log('--- Testing Manim Python Code Generator ---');
  const code = await generateManimPythonCode(
    'Show a 3D loss surface with a ball rolling down gradient descent steps to the minimum point',
    'Gradient descent iteratively calculates the steepest descent on the loss landscape, moving parameters toward the optimal weights.',
    6.0,
    '16:9'
  );

  console.log('\nGenerated Manim Code:');
  console.log('==============================================');
  console.log(code);
  console.log('==============================================');
  process.exit(0);
}

testGenerator().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
