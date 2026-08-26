"""
Recipe for LaTeX equation derivations and step-by-step transformations in Manim.
"""

def generate_equation_transform_code(params: dict, duration_seconds: float = 6.0, aspect_ratio: str = "16:9") -> str:
    title = params.get("title", "Mathematical Derivation")
    steps = params.get("equations", [
        r"E = mc^2",
        r"m = \frac{m_0}{\sqrt{1 - \frac{v^2}{c^2}}}",
        r"E = \frac{m_0 c^2}{\sqrt{1 - \frac{v^2}{c^2}}}"
    ])

    frame_setup = """
        config.frame_width = 8.0
        config.frame_height = 14.22
    """ if aspect_ratio == "9:16" else """
        config.frame_width = 14.22
        config.frame_height = 8.0
    """

    steps_code = ""
    per_step_time = max(1.0, (duration_seconds - 1.5) / max(1, len(steps)))

    for i, eq in enumerate(steps):
        raw_eq = eq.replace('\\', '\\\\')
        if i == 0:
            steps_code += f'''
        current_eq = MathTex(r"{raw_eq}", font_size=48).move_to(ORIGIN)
        self.play(Write(current_eq), run_time=1.0)
'''
        else:
            steps_code += f'''
        next_eq = MathTex(r"{raw_eq}", font_size=48).move_to(ORIGIN)
        self.play(TransformMatchingTex(current_eq, next_eq), run_time={per_step_time})
        current_eq = next_eq
'''

    return f'''from manim import *

class GeneratedScene(Scene):
    def construct(self):
{frame_setup}
        title = Text("{title}", font_size=36, weight=BOLD).to_edge(UP, buff=0.5)
        self.play(FadeIn(title), run_time=0.8)
{steps_code}
        self.wait(1.0)
'''
