import { AspectRatio, loadEnv, getEnv } from '@workspace/db';
import { manimClient, ManimRenderResponse } from './manim-client';
import { getOpenRouterApiKey, getOpenRouterModel } from './openrouter';

loadEnv();

const MANIM_SYSTEM_PROMPT = `You are a world-class mathematical animator and Python developer specializing in 3Blue1Brown-style visualizations using Manim Community Edition (manim >= 0.18).

Your task is to write clean, visually stunning, 100% syntactically valid Python Manim code for a single scene.

### MODERN MANIM COMMUNITY EDITION API RULES:
1. **Import & Class Structure**:
   - Always import: \`from manim import *\` and \`import numpy as np\`
   - For 2D scenes: \`class GeneratedScene(Scene):\`
   - For 3D scenes: \`class GeneratedScene(ThreeDScene):\`

2. **Background & Color Theme**:
   - Background: \`self.camera.background_color = "#09090b"\`
   - Color constants:
     - BLUE = "#3b82f6"
     - GREEN = "#10b981"
     - YELLOW = "#f59e0b"
     - PURPLE = "#8b5cf6"
     - PINK = "#ec4899"
     - TEXT_COLOR = "#f4f4f5"
     - MUTED = "#71717a"
   - Never use undefined dictionaries (e.g., \`COLORS["..."]\` is forbidden).

3. **2D Coordinate Systems & Plotting**:
   - Safe \`Axes\`:
     \`axes = Axes(x_range=[-4, 4, 1], y_range=[-2, 5, 1], x_length=7, y_length=4.5, axis_config={"color": MUTED, "stroke_width": 2})\`
   - Plotting: \`curve = axes.plot(lambda x: 0.5 * x**2, color=BLUE, stroke_width=4)\`
   - Coordinate mapping: \`dot = Dot(axes.c2p(2, 2), color=YELLOW)\`
   - Area under curve: \`area = axes.get_area(curve, x_range=[0, 2], color=BLUE, opacity=0.3)\`
   - Riemann rectangles: \`rects = axes.get_riemann_rectangles(curve, x_range=[0, 3], dx=0.5, color=GREEN)\`

4. **3D Surfaces & Coordinate Systems (IMPORTANT)**:
   - For 3D scenes, ALWAYS inherit from \`ThreeDScene\`: \`class GeneratedScene(ThreeDScene):\`
   - \`ThreeDAxes\`:
     \`axes = ThreeDAxes(x_range=[-3, 3, 1], y_range=[-3, 3, 1], z_range=[0, 6, 1], x_length=5, y_length=5, z_length=3, axis_config={"color": MUTED})\`
   - **DO NOT use \`ParametricSurface\` (it does not exist in modern ManimCE). Use \`Surface\`**:
     \`\`\`python
     surface = Surface(
         lambda u, v: axes.c2p(u, v, 0.3 * (u**2 + v**2)),
         u_range=[-2, 2],
         v_range=[-2, 2],
         resolution=(16, 16),
         fill_opacity=0.5,
         checkerboard_colors=[BLUE, PURPLE],
         stroke_color=MUTED,
         stroke_width=0.5,
     )
     \`\`\`
   - Camera in 3D: \`self.set_camera_orientation(phi=75 * DEGREES, theta=-45 * DEGREES)\`

5. **LaTeX & Typography**:
   - Use raw string \`MathTex(r"...", color=TEXT_COLOR, font_size=32)\`
   - Use \`Text("...", font_size=28, color=TEXT_COLOR)\`
   - Arrange: \`VGroup(title, subtitle).arrange(DOWN, buff=0.3).to_edge(UP, buff=0.5)\`

6. **Animations & Timing**:
   - Use \`Create\`, \`Write\`, \`Transform\`, \`ReplacementTransform\`, \`FadeIn\`, \`FadeOut\`, \`Indicate\`.
   - (Note: \`ShowCreation\` is deprecated, use \`Create\`).
   - The total sum of all \`run_time\` and \`self.wait(...)\` must approximate the target scene duration.

7. **Strict Negative Constraints (Avoid Common Pitfalls)**:
   - NEVER use \`ParametricSurface\` -> Use \`Surface\`
   - NEVER use \`faded_line_opacity\` or \`faded_line_ratio\` -> Use \`background_line_style={"stroke_opacity": 0.3}\`
   - NEVER access out-of-bounds list indices.
   - Output ONLY the raw executable Python code inside a \`\`\`python ... \`\`\` code block.`;

export async function generateManimPythonCode(
  visualDescription: string,
  narrationText: string,
  durationSeconds = 6.0,
  aspectRatio: AspectRatio = '16:9'
): Promise<string> {
  const apiKey = getOpenRouterApiKey();
  const model = getOpenRouterModel();

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured in .env');
  }

  const is3D = /3d|surface|landscape|loss surface|rotation|camera angle/i.test(visualDescription);

  const prompt = `Create a visually stunning, bug-free Manim Community Python animation for this scene:
- Visual Goal: "${visualDescription}"
- Narration Script: "${narrationText}"
- Target Duration: ${durationSeconds.toFixed(1)} seconds
- Aspect Ratio: ${aspectRatio} (${aspectRatio === '9:16' ? 'Portrait 1080x1920' : 'Landscape 1920x1080'})
- Scene Type: ${is3D ? '3D Scene (use ThreeDScene and Surface class, NOT ParametricSurface)' : '2D Scene (use Scene and Axes/NumberPlane)'}

Ensure strictly valid modern Manim Community Edition syntax.
Output ONLY the executable Python code inside \`\`\`python ... \`\`\`.`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'AI Video Generator - Manim Engine',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: MANIM_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.15,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error generating Manim code (${response.status}): ${errorText}`);
  }

  const json = await response.json();
  const content = json.choices?.[0]?.message?.content || '';
  return extractPythonCode(content);
}

export async function fixManimPythonCode(
  brokenCode: string,
  errorTraceback: string,
  visualDescription: string,
  durationSeconds = 6.0,
  aspectRatio: AspectRatio = '16:9'
): Promise<string> {
  const apiKey = getOpenRouterApiKey();
  const model = getOpenRouterModel();

  const fixPrompt = `The following Manim Community Python code failed during rendering:

\`\`\`python
${brokenCode}
\`\`\`

Error Traceback / stderr:
\`\`\`
${errorTraceback.slice(-1500)}
\`\`\`

Scene Goal: "${visualDescription}"
Duration: ${durationSeconds}s, Aspect Ratio: ${aspectRatio}

Critical Reminders:
1. If using 3D surfaces, use \`Surface\` (never \`ParametricSurface\`) and \`class GeneratedScene(ThreeDScene):\`.
2. Do not pass \`faded_line_opacity\` to coordinate systems.
3. Ensure all list indices exist and are within bounds.
4. Output ONLY the corrected Python code for \`class GeneratedScene(Scene):\` or \`class GeneratedScene(ThreeDScene):\` inside \`\`\`python ... \`\`\`.`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'AI Video Generator - Manim Self-Correction',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: MANIM_SYSTEM_PROMPT },
        { role: 'user', content: fixPrompt },
      ],
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    return brokenCode;
  }

  const json = await response.json();
  const content = json.choices?.[0]?.message?.content || '';
  return extractPythonCode(content) || brokenCode;
}

export function generateGuaranteedFallbackManimCode(
  visualDescription: string,
  durationSeconds = 6.0,
  aspectRatio: AspectRatio = '16:9'
): string {
  const safeTitle = visualDescription.replace(/["\\]/g, '').slice(0, 40);
  const isPortrait = aspectRatio === '9:16';

  return `from manim import *
import numpy as np

class GeneratedScene(Scene):
    def construct(self):
        self.camera.background_color = "#09090b"
        
        BLUE = "#3b82f6"
        EMERALD = "#10b981"
        AMBER = "#f59e0b"
        TEXT_COLOR = "#f4f4f5"
        MUTED = "#71717a"

        # Title
        title = Text("${safeTitle}", font_size=${isPortrait ? 28 : 34}, color=TEXT_COLOR)
        title.to_edge(UP, buff=0.6)
        
        # Coordinate System
        axes = Axes(
            x_range=[-3, 3, 1],
            y_range=[-1, 4, 1],
            x_length=${isPortrait ? 6.5 : 8.0},
            y_length=${isPortrait ? 4.5 : 4.5},
            axis_config={"color": MUTED, "stroke_width": 2},
            tips=False
        )
        axes.next_to(title, DOWN, buff=0.5)
        
        # Curves
        curve1 = axes.plot(lambda x: 0.4 * x**2 + 0.2, color=BLUE, stroke_width=4)
        curve2 = axes.plot(lambda x: np.sin(x) + 1.5, color=EMERALD, stroke_width=3)
        
        # Dots & Labels
        dot = Dot(axes.c2p(0, 0.2), color=AMBER, radius=0.12)
        dot_label = MathTex(r"\\text{Optimal}", color=AMBER, font_size=24).next_to(dot, UP, buff=0.2)
        
        # Animation sequence
        self.play(Write(title), run_time=0.8)
        self.play(Create(axes), run_time=0.8)
        self.play(Create(curve1), Create(curve2), run_time=1.2)
        self.play(FadeIn(dot, scale=1.5), Write(dot_label), run_time=0.8)
        self.wait(${Math.max(0.5, durationSeconds - 3.6).toFixed(1)})
`;
}

export async function renderManimWithSelfCorrection(
  initialCode: string,
  visualDescription: string,
  durationSeconds = 6.0,
  aspectRatio: AspectRatio = '16:9',
  maxRetries = 2
): Promise<ManimRenderResponse> {
  let currentCode = initialCode;

  // 1. Try initial code and LLM self-correction
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const sceneClass = extractSceneClassName(currentCode);
    console.log(`[Manim Generator] 🎬 Rendering animation '${sceneClass}' (Attempt ${attempt + 1}/${maxRetries + 1})...`);
    const renderRes = await manimClient.renderCode(currentCode, sceneClass, durationSeconds, aspectRatio, 'm');

    if (renderRes.success) {
      console.log(`[Manim Generator] ✅ Manim render succeeded on Attempt ${attempt + 1}.`);
      return renderRes;
    }

    console.warn(`[Manim Generator] ⚠️ Attempt ${attempt + 1} syntax/runtime issue: ${renderRes.stderr?.slice(0, 150) || renderRes.error}`);

    if (attempt < maxRetries) {
      console.log(`[Manim Generator] 🔄 Auto-repairing Manim code with LLM self-correction...`);
      currentCode = await fixManimPythonCode(
        currentCode,
        renderRes.stderr || renderRes.error || 'Unknown error',
        visualDescription,
        durationSeconds,
        aspectRatio
      );
    }
  }

  // 2. Guaranteed Safe Fallback Script
  console.warn(`[Manim Generator] 🛡️ Self-correction exhausted. Applying guaranteed safe mathematical scene...`);
  const safeFallbackCode = generateGuaranteedFallbackManimCode(visualDescription, durationSeconds, aspectRatio);
  const fallbackRes = await manimClient.renderCode(safeFallbackCode, 'GeneratedScene', durationSeconds, aspectRatio, 'm');

  if (fallbackRes.success) {
    console.log(`[Manim Generator] ✅ Safe fallback scene rendered successfully.`);
    return fallbackRes;
  }

  // 3. Built-in Recipe Fallback
  console.warn(`[Manim Generator] 🛡️ Applying internal function_graph recipe fallback...`);
  return manimClient.renderRecipe(
    'function_graph',
    {
      title: visualDescription.slice(0, 40),
      function: '0.5 * x**2',
      x_min: -3,
      x_max: 3,
      show_tangent: true,
    },
    durationSeconds,
    aspectRatio
  );
}

function extractPythonCode(raw: string): string {
  const match = raw.match(/```python\s*([\s\S]*?)\s*```/) || raw.match(/```\s*([\s\S]*?)\s*```/);
  if (match && match[1]) {
    return match[1].trim();
  }
  return raw.trim();
}

function extractSceneClassName(code: string): string {
  const match = code.match(/class\s+([A-Za-z0-9_]+)\s*\(\s*(?:Scene|ThreeDScene|MovingCameraScene|VectorScene|LinearTransformationScene|SpecialThreeDScene)\s*\)/);
  return (match && match[1]) ? match[1] : 'GeneratedScene';
}
