import { getManimWorkerUrl } from '../apps/web/lib/manim-client';

async function inspect() {
  const url = getManimWorkerUrl();
  console.log(`Inspecting Manim Worker container at ${url}...`);

  // 1. Health check
  try {
    const healthRes = await fetch(`${url}/health`);
    const healthJson = await healthRes.json();
    console.log('\n--- Container Health Response ---');
    console.log(JSON.stringify(healthJson, null, 2));
  } catch (err: any) {
    console.error('Health check failed:', err.message);
    return;
  }

  // 2. Inspect recipe file content inside container
  const inspectionCode = `
from manim import *
import os

class GeneratedScene(Scene):
    def construct(self):
        print("=== CONTAINER FILESYSTEM INSPECTION ===")
        print("CWD:", os.getcwd())
        print("Files in /app:", os.listdir("/app") if os.path.exists("/app") else "No /app")
        
        recipe_path = "/app/recipes/function_graph.py"
        if os.path.exists(recipe_path):
            with open(recipe_path, "r") as f:
                content = f.read()
            print("=== CONTENT OF /app/recipes/function_graph.py ===")
            print(content)
        else:
            print("Recipe file NOT found at /app/recipes/function_graph.py")
            
        circle = Circle()
        self.add(circle)
        self.wait(0.5)
`;

  try {
    console.log('\n--- Querying Container Internal Recipe File ---');
    const res = await fetch(`${url}/render-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        python_code: inspectionCode,
        scene_class: 'GeneratedScene',
        duration_seconds: 1.0,
        aspect_ratio: '16:9',
        quality: 'l',
      }),
    });

    const data = await res.json();
    console.log('\n--- Manim Process STDOUT ---');
    console.log(data.stdout || '(no stdout)');
    if (data.stderr) {
      console.log('\n--- Manim Process STDERR ---');
      console.log(data.stderr);
    }
  } catch (err: any) {
    console.error('Inspection render-code failed:', err.message);
  }
}

inspect();
